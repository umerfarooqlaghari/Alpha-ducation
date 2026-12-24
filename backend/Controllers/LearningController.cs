using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>What a student sees: invites, their classes, and the courses those classes give them.</summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class LearningController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public LearningController(ApplicationDbContext db)
    {
        _db = db;
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    private IQueryable<Classroom> MyClasses => _db.Classes.Where(c => c.Invites.Any(i => i.StudentId == UserId));

    [HttpGet("classes")]
    public async Task<IActionResult> Classes() =>
        Ok(await MyClasses
            .OrderBy(c => c.Name)
            .Select(c => new
            {
                c.Id,
                c.Name,
                InstructorName = c.Instructor.FullName,
                Courses = c.Courses.OrderBy(course => course.Title)
                    .Select(course => new { course.Id, course.Title, course.Description, LectureCount = course.Lectures.Count })
                    .ToList()
            })
            .ToListAsync());

    [HttpGet("courses/{id:guid}")]
    public async Task<IActionResult> Course(Guid id)
    {
        var course = await MyClasses
            .SelectMany(c => c.Courses)
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.Description,
                InstructorName = c.Instructor.FullName,
                Lectures = c.Lectures.OrderBy(l => l.Position).Select(l => new { l.Id, l.Title, l.Notes, l.VideoUrl }).ToList()
            })
            .FirstOrDefaultAsync();
        return course is null ? NotFound() : Ok(course);
    }

    [AllowAnonymous]
    [HttpGet("invites/{token}")]
    public async Task<IActionResult> Invite(string token)
    {
        var invite = await _db.ClassInvites
            .Where(i => i.Token == token)
            .Select(i => new { ClassName = i.Classroom.Name, InstructorName = i.Classroom.Instructor.FullName })
            .FirstOrDefaultAsync();
        return invite is null ? NotFound() : Ok(invite);
    }

    [HttpPost("invites/{token}/accept")]
    public async Task<IActionResult> Accept(string token)
    {
        var invite = await _db.ClassInvites.AsNoTracking().Include(i => i.Classroom).FirstOrDefaultAsync(i => i.Token == token);
        if (invite is null)
        {
            return NotFound();
        }
        // An instructor trying the link would otherwise use up the student's place.
        if (invite.Classroom.InstructorId == UserId)
        {
            return Conflict(new { message = "This is your own class. The link is for your student." });
        }
        if (await _db.ClassInvites.AnyAsync(i => i.ClassroomId == invite.ClassroomId && i.StudentId == UserId))
        {
            return NoContent();
        }

        // One statement, so that two people using the link at once can't both get the place.
        var joined = await _db.ClassInvites
            .Where(i => i.Id == invite.Id && i.StudentId == null)
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.StudentId, UserId));
        return joined == 1
            ? NoContent()
            : Conflict(new { message = "Someone has already used this link. Ask your instructor for a new invite." });
    }
}
