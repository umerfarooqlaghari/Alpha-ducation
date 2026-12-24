using AlphaDucation.Api.Data;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>The open courses that anyone can read, with or without an account. Nothing here depends on who asks, so it can all be cached.</summary>
[ApiController]
[AllowAnonymous]
[Route("api/[controller]")]
public sealed class CatalogueController : ControllerBase
{
    public const string ListKey = "catalogue";
    public static string CourseKey(Guid id) => $"catalogue:{id}";
    public static string LectureKey(Guid id, Guid lectureId) => $"catalogue:{id}:{lectureId}";

    private static readonly TimeSpan CacheTime = TimeSpan.FromHours(1);

    private readonly ApplicationDbContext _db;
    private readonly ICacheService _cache;

    public CatalogueController(ApplicationDbContext db, ICacheService cache)
    {
        _db = db;
        _cache = cache;
    }

    public sealed record CourseSummary(Guid Id, string Title, string Description, string? Category, string? Provider, int LectureCount);
    public sealed record LectureSummary(Guid Id, string Title, bool HasNotes, bool HasVideo);
    public sealed record CourseDetail(Guid Id, string Title, string Description, string? Category, string? Provider, string? Credit, string? SourceUrl, List<LectureSummary> Lectures);
    public sealed record LectureDetail(Guid Id, string Title, string Notes, string? VideoUrl);

    private IQueryable<Models.Course> OpenCourses => _db.Courses.Where(c => c.LibraryVersion != null);

    [HttpGet]
    public Task<IActionResult> List() => Cached(ListKey, async () =>
    {
        var courses = await OpenCourses
            .OrderBy(c => c.Title)
            .Select(c => new CourseSummary(c.Id, c.Title, c.Description, c.Category, c.Provider, c.Lectures.Count))
            .ToListAsync();
        // Right after the first start there is nothing yet, and that must not be remembered.
        return courses.Count > 0 ? courses : null;
    }, whenMissing: () => Ok(Array.Empty<CourseSummary>()));

    /// <summary>The course without its lectures' text, which can be megabytes.</summary>
    [HttpGet("{id:guid}")]
    public Task<IActionResult> Course(Guid id) => Cached(CourseKey(id), () =>
        OpenCourses
            .Where(c => c.Id == id)
            .Select(c => new CourseDetail(
                c.Id, c.Title, c.Description, c.Category, c.Provider, c.Credit, c.SourceUrl,
                c.Lectures.OrderBy(l => l.Position).Select(l => new LectureSummary(l.Id, l.Title, l.Notes != "", l.VideoUrl != null)).ToList()))
            .FirstOrDefaultAsync());

    [HttpGet("{id:guid}/lectures/{lectureId:guid}")]
    public Task<IActionResult> Lecture(Guid id, Guid lectureId) => Cached(LectureKey(id, lectureId), () =>
        OpenCourses
            .Where(c => c.Id == id)
            .SelectMany(c => c.Lectures)
            .Where(l => l.Id == lectureId)
            .Select(l => new LectureDetail(l.Id, l.Title, l.Notes, l.VideoUrl))
            .FirstOrDefaultAsync());

    private async Task<IActionResult> Cached<T>(string key, Func<Task<T?>> load, Func<IActionResult>? whenMissing = null) where T : class
    {
        var value = await _cache.GetAsync<T>(key);
        if (value is null)
        {
            value = await load();
            if (value is null)
            {
                return whenMissing?.Invoke() ?? NotFound();
            }
            await _cache.SetAsync(key, value, CacheTime);
        }

        // Tells the Worker in front of the API that it may keep this answer.
        Response.Headers.CacheControl = "public, max-age=60";
        return Ok(value);
    }
}
