using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>A student's own sticky notes.</summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class NotesController(ApplicationDbContext db, Lessons lessons) : ControllerBase
{
    // Far above what anyone needs, so that one account can't fill the database.
    private const int MostNotes = 5000;
    private const int MostPerLecture = 100;

    public sealed record NoteRequest([Required, MaxLength(2000)] string Text, string? Colour, [Range(0, 86_400)] int? VideoSeconds);

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    private IQueryable<StickyNote> Mine => db.StickyNotes.Where(n => n.UserId == UserId);

    /// <summary>Every note, by course and lecture. IsOpen: anyone can read the course, so its page is the public one.</summary>
    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await Mine
            .OrderBy(n => n.Course.Title).ThenBy(n => n.CourseId).ThenBy(n => n.LectureTitle).ThenBy(n => n.VideoSeconds).ThenBy(n => n.CreatedAtUtc)
            .Select(n => new
            {
                n.Id, n.Text, n.Colour, n.VideoSeconds, n.CourseId, n.LectureId, n.LectureTitle,
                CourseTitle = n.Course.Release != null ? n.Course.Release.Title : n.Course.Title,
                IsOpen = n.Course.LibraryVersion != null || (n.Course.Release != null && n.Course.Release.PriceCents == 0)
            })
            .ToListAsync());

    [HttpGet("courses/{courseId:guid}/lectures/{lectureId:guid}")]
    public async Task<IActionResult> ForLecture(Guid courseId, Guid lectureId) =>
        Ok(await Mine
            .Where(n => n.CourseId == courseId && n.LectureId == lectureId)
            .OrderBy(n => n.CreatedAtUtc)
            .Select(n => new { n.Id, n.Text, n.Colour, n.VideoSeconds })
            .ToListAsync());

    [HttpPost("courses/{courseId:guid}/lectures/{lectureId:guid}")]
    public async Task<IActionResult> Add(Guid courseId, Guid lectureId, [FromBody] NoteRequest request)
    {
        var lesson = await lessons.FindAsync(UserId, courseId, lectureId);
        if (lesson is null)
        {
            return NotFound();
        }
        if (await Mine.CountAsync() >= MostNotes || await Mine.CountAsync(n => n.LectureId == lectureId) >= MostPerLecture)
        {
            return BadRequest(new { errors = new[] { $"A lecture can have {MostPerLecture} notes at most." } });
        }

        var note = new StickyNote { UserId = UserId, CourseId = courseId, LectureId = lectureId, LectureTitle = lesson.Title, VideoSeconds = request.VideoSeconds };
        Fill(note, request);
        db.StickyNotes.Add(note);
        await db.SaveChangesAsync();
        return Ok(new { note.Id });
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] NoteRequest request)
    {
        var note = await Mine.FirstOrDefaultAsync(n => n.Id == id);
        if (note is null)
        {
            return NotFound();
        }
        Fill(note, request);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id) =>
        await Mine.Where(n => n.Id == id).ExecuteDeleteAsync() == 0 ? NotFound() : NoContent();

    private static void Fill(StickyNote note, NoteRequest request)
    {
        note.Text = request.Text.Trim();
        note.Colour = StickyNote.Colours.Contains(request.Colour) ? request.Colour! : note.Colour;
    }
}
