using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>An instructor's own classes. Someone else's class answers 404, as if it did not exist.</summary>
[ApiController]
[Authorize(Roles = InstructorProfile.Role)]
[Route("api/[controller]")]
public sealed class ClassesController : ControllerBase
{
    /// <summary>Anyone can become an instructor, so this limits how much email one account can send to strangers.</summary>
    private const int EmailsPerDay = 100;

    // Far above what anyone needs, so that one account can't fill the database.
    private const int MostClasses = 100;
    private const int MostInvites = 500;

    private readonly ApplicationDbContext _db;
    private readonly IEmailService _email;
    private readonly string _studentSite;

    public ClassesController(ApplicationDbContext db, IEmailService email, IConfiguration configuration)
    {
        _db = db;
        _email = email;
        _studentSite = configuration["StudentSiteUrl"]!;
    }

    public sealed record CreateRequest([Required, MaxLength(150)] string Name);
    public sealed record UpdateRequest([Required, MaxLength(150)] string Name, [Required] Guid[] CourseIds);
    public sealed record InviteRequest([Required, MinLength(1), MaxLength(50)] string[] Emails);

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    private IQueryable<Classroom> MyClasses => _db.Classes.Where(c => c.InstructorId == UserId);

    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await MyClasses
            .OrderByDescending(c => c.CreatedAtUtc)
            .Select(c => new
            {
                c.Id,
                c.Name,
                CourseCount = c.Courses.Count,
                StudentCount = c.Invites.Count(i => i.StudentId != null)
            })
            .ToListAsync());

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var classroom = await MyClasses
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Name,
                CourseIds = c.Courses.Select(course => course.Id).ToList(),
                Invites = c.Invites
                    .OrderBy(i => i.CreatedAtUtc).ThenBy(i => i.Email)
                    .Select(i => new
                    {
                        i.Id,
                        i.Email,
                        i.Emailed,
                        StudentName = i.Student == null ? null : i.Student.FullName,
                        Link = $"{_studentSite}/join/{i.Token}"
                    })
                    .ToList()
            })
            .AsSplitQuery()
            .FirstOrDefaultAsync();
        return classroom is null ? NotFound() : Ok(classroom);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateRequest request)
    {
        if (await MyClasses.CountAsync() >= MostClasses)
        {
            return BadRequest(new { errors = new[] { $"You can have {MostClasses} classes at most." } });
        }

        var classroom = new Classroom { InstructorId = UserId, Name = request.Name.Trim() };
        _db.Classes.Add(classroom);
        await _db.SaveChangesAsync();
        return Ok(new { classroom.Id });
    }

    /// <summary>Saves the name and the full list of courses. Courses that aren't the instructor's are left out.</summary>
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateRequest request)
    {
        var classroom = await MyClasses.Include(c => c.Courses).FirstOrDefaultAsync(c => c.Id == id);
        if (classroom is null)
        {
            return NotFound();
        }

        classroom.Name = request.Name.Trim();
        classroom.Courses = await _db.Courses
            .Where(c => c.InstructorId == UserId && request.CourseIds.Contains(c.Id))
            .ToListAsync();
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id) =>
        await MyClasses.Where(c => c.Id == id).ExecuteDeleteAsync() == 0 ? NotFound() : NoContent();

    /// <summary>Adds an invite for each new email, then emails everyone who hasn't joined or been emailed yet.</summary>
    [HttpPost("{id:guid}/invites")]
    public async Task<IActionResult> Invite(Guid id, [FromBody] InviteRequest request)
    {
        var emails = request.Emails.Select(e => e.Trim().ToLowerInvariant()).Distinct().ToList();
        var invalid = emails.Where(e => e.Length > 256 || e.Any(char.IsWhiteSpace) || !new EmailAddressAttribute().IsValid(e)).ToList();
        if (invalid.Count > 0)
        {
            return BadRequest(new { errors = new[] { $"Not an email address: {string.Join(", ", invalid)}" } });
        }

        var classroom = await MyClasses.Include(c => c.Instructor).FirstOrDefaultAsync(c => c.Id == id);
        if (classroom is null)
        {
            return NotFound();
        }

        var invites = await _db.ClassInvites.Where(i => i.ClassroomId == id && emails.Contains(i.Email)).ToListAsync();
        var added = emails.Except(invites.Select(i => i.Email)).Select(email => new ClassInvite { ClassroomId = id, Email = email }).ToList();
        if (added.Count > 0 && await _db.ClassInvites.CountAsync(i => i.ClassroomId == id) + added.Count > MostInvites)
        {
            return BadRequest(new { errors = new[] { $"A class can have {MostInvites} students at most." } });
        }
        _db.ClassInvites.AddRange(added);
        invites.AddRange(added);
        // Saved before sending, so that no one gets a link that doesn't work.
        await _db.SaveChangesAsync();

        // Someone who used another person's address can't send email in that name. They can still share the links.
        if (classroom.Instructor.EmailConfirmed)
        {
            await EmailAsync(classroom, invites.Where(i => !i.Emailed && i.StudentId is null).ToList());
        }
        return NoContent();
    }

    private async Task EmailAsync(Classroom classroom, List<ClassInvite> invites)
    {
        var profile = (await _db.InstructorProfiles.FindAsync(UserId))!;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (profile.EmailsSentOn != today)
        {
            (profile.EmailsSentOn, profile.EmailsSent) = (today, 0);
        }

        invites = invites.Take(EmailsPerDay - profile.EmailsSent).ToList();
        if (invites.Count == 0)
        {
            return;
        }

        // Plain text, and a fixed subject, because the instructor writes the names.
        var className = EmailService.SafeName(classroom.Name, "a class");
        var instructor = EmailService.SafeName(classroom.Instructor.FullName, "An instructor");
        var sent = await _email.SendAsync([.. invites.Select(invite => new Email(invite.Email, "You're invited to a class on Edlumio", $"""
            {instructor} invited you to the class "{className}" on Edlumio.

            Join the class: {_studentSite}/join/{invite.Token}

            The link is only for you. If you don't know {instructor}, ignore this email.
            """))]);

        profile.EmailsSent += sent.Count;
        invites.Where(i => sent.Contains(i.Email)).ToList().ForEach(i => i.Emailed = true);
        await _db.SaveChangesAsync();
    }

    /// <summary>Takes a student out of the class, or cancels an invite nobody has used.</summary>
    [HttpDelete("{id:guid}/invites/{inviteId:guid}")]
    public async Task<IActionResult> RemoveInvite(Guid id, Guid inviteId) =>
        await MyClasses.Where(c => c.Id == id).SelectMany(c => c.Invites).Where(i => i.Id == inviteId).ExecuteDeleteAsync() == 0
            ? NotFound()
            : NoContent();
}
