using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>An instructor's own courses. Someone else's course answers 404, as if it did not exist.</summary>
[ApiController]
[Authorize(Roles = InstructorProfile.Role)]
[Route("api/[controller]")]
public sealed class CoursesController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public CoursesController(ApplicationDbContext db)
    {
        _db = db;
    }

    public sealed record CourseRequest([Required, MaxLength(150)] string Title, [Required, MaxLength(2000)] string Description);

    /// <summary>The video must be an https link, because students open it.</summary>
    public sealed record LectureRequest(
        [Required, MaxLength(150)] string Title,
        [MaxLength(20000)] string? Notes,
        [MaxLength(500), RegularExpression(@"https://\S+")] string? VideoUrl);

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    private IQueryable<Course> MyCourses => _db.Courses.Where(c => c.InstructorId == UserId);

    private IQueryable<Lecture> MyLectures(Guid courseId) => MyCourses.Where(c => c.Id == courseId).SelectMany(c => c.Lectures);

    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await MyCourses
            .OrderByDescending(c => c.CreatedAtUtc)
            .Select(c => new { c.Id, c.Title, c.Description, LectureCount = c.Lectures.Count })
            .ToListAsync());

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var course = await MyCourses
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.Description,
                Lectures = c.Lectures.OrderBy(l => l.Position).Select(l => new { l.Id, l.Title, l.Notes, l.VideoUrl }).ToList()
            })
            .FirstOrDefaultAsync();
        return course is null ? NotFound() : Ok(course);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CourseRequest request)
    {
        var course = new Course { InstructorId = UserId, Title = request.Title.Trim(), Description = request.Description.Trim() };
        _db.Courses.Add(course);
        await _db.SaveChangesAsync();
        return Ok(new { course.Id });
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] CourseRequest request)
    {
        var course = await MyCourses.FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }

        course.Title = request.Title.Trim();
        course.Description = request.Description.Trim();
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id) =>
        await MyCourses.Where(c => c.Id == id).ExecuteDeleteAsync() == 0 ? NotFound() : NoContent();

    [HttpPost("{id:guid}/lectures")]
    public async Task<IActionResult> AddLecture(Guid id, [FromBody] LectureRequest request)
    {
        if (!await MyCourses.AnyAsync(c => c.Id == id))
        {
            return NotFound();
        }

        var lecture = new Lecture
        {
            CourseId = id,
            Position = (await MyLectures(id).MaxAsync(l => (int?)l.Position) ?? 0) + 1
        };
        Fill(lecture, request);
        _db.Lectures.Add(lecture);
        await _db.SaveChangesAsync();
        return Ok(new { lecture.Id });
    }

    [HttpPut("{id:guid}/lectures/{lectureId:guid}")]
    public async Task<IActionResult> UpdateLecture(Guid id, Guid lectureId, [FromBody] LectureRequest request)
    {
        var lecture = await MyLectures(id).FirstOrDefaultAsync(l => l.Id == lectureId);
        if (lecture is null)
        {
            return NotFound();
        }

        Fill(lecture, request);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Swaps the lecture with the one before it. The first lecture stays where it is.</summary>
    [HttpPost("{id:guid}/lectures/{lectureId:guid}/move-up")]
    public async Task<IActionResult> MoveLectureUp(Guid id, Guid lectureId)
    {
        var lectures = await MyLectures(id).OrderBy(l => l.Position).ToListAsync();
        var index = lectures.FindIndex(l => l.Id == lectureId);
        if (index < 0)
        {
            return NotFound();
        }

        if (index > 0)
        {
            var (previous, lecture) = (lectures[index - 1], lectures[index]);
            (previous.Position, lecture.Position) = (lecture.Position, previous.Position);
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    [HttpDelete("{id:guid}/lectures/{lectureId:guid}")]
    public async Task<IActionResult> DeleteLecture(Guid id, Guid lectureId)
    {
        var lecture = await MyLectures(id).FirstOrDefaultAsync(l => l.Id == lectureId);
        if (lecture is null)
        {
            return NotFound();
        }

        _db.Lectures.Remove(lecture);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static void Fill(Lecture lecture, LectureRequest request)
    {
        lecture.Title = request.Title.Trim();
        lecture.Notes = request.Notes?.Trim() ?? string.Empty;
        lecture.VideoUrl = string.IsNullOrEmpty(request.VideoUrl) ? null : request.VideoUrl;
    }
}
