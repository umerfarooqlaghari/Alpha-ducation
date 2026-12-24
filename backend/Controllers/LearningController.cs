using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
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

    private readonly Lessons _lessons;
    private readonly IVideoService _videos;

    public LearningController(ApplicationDbContext db, Lessons lessons, IVideoService videos)
    {
        _db = db;
        _lessons = lessons;
        _videos = videos;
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
                Courses = c.Courses.Where(course => course.DeletedAtUtc == null).OrderBy(course => course.Title)
                    .Select(course => new { course.Id, course.Title, course.Description, LectureCount = course.Lectures.Count })
                    .ToList()
            })
            .ToListAsync());

    [HttpGet("courses/{id:guid}")]
    public async Task<IActionResult> Course(Guid id)
    {
        var course = await _lessons.ClassCourses(UserId)
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.Description,
                c.PriceCents,
                InstructorName = c.Instructor.FullName,
                Lectures = c.Lectures.OrderBy(l => l.Position).Select(l => new { l.Id, l.Title, l.Notes, l.VideoUrl, IsHosted = l.StreamId != null }).ToList()
            })
            .FirstOrDefaultAsync();
        if (course is not null)
        {
            return Ok(course);
        }

        var bought = await _lessons.Bought(UserId).Include(r => r.Course.Instructor).AsNoTracking().FirstOrDefaultAsync(r => r.CourseId == id);
        return bought is null ? NotFound() : Ok(new
        {
            Id = id,
            bought.Title,
            bought.Description,
            bought.PriceCents,
            InstructorName = bought.Course.Instructor.FullName,
            Lectures = bought.ReadLectures().Select(l => new { l.Id, l.Title, l.Notes, l.VideoUrl, IsHosted = l.StreamId != null })
        });
    }

    [HttpGet("bought")]
    public async Task<IActionResult> Bought() =>
        Ok(await _lessons.Bought(UserId)
            .OrderBy(r => r.Title)
            .Select(r => new { Id = r.CourseId, r.Title, r.Description, r.LectureCount, InstructorName = r.Course.Instructor.FullName })
            .ToListAsync());

    /// <summary>A player for this student. The address stops working after some hours, so sharing it helps nobody for long.</summary>
    [HttpGet("courses/{id:guid}/lectures/{lectureId:guid}/player")]
    public async Task<IActionResult> Player(Guid id, Guid lectureId) =>
        await _lessons.FindAsync(UserId, id, lectureId) is { StreamId: { } video }
            ? Ok(new { url = await _videos.PlayerAsync(video) })
            : NotFound();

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
