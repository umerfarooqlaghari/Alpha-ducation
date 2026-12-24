using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>
/// The library's open courses and the instructors' approved ones, for anyone, with or without an account. Nothing here depends on who asks, so it can all be
/// cached. That is also why a paid course never gives its lectures' content here.
/// </summary>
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

    public sealed record CourseSummary(Guid Id, string Title, string Description, string? Category, string? Provider, int LectureCount, int PriceCents);
    public sealed record LectureSummary(Guid Id, string Title, bool HasNotes, bool HasVideo);
    public sealed record CourseDetail(Guid Id, string Title, string Description, string? Category, string? Provider, string? Credit, string? SourceUrl, int PriceCents, List<LectureSummary> Lectures);

    /// <summary>PlainText: an instructor wrote the notes, so they must never be shown as HTML. Locked: the course has to be bought first.</summary>
    public sealed record LectureDetail(Guid Id, string Title, string Notes, string? VideoUrl, bool PlainText, bool Locked);

    /// <summary>Makes the next visitor get a released course from the database again.</summary>
    public static async Task ForgetAsync(ICacheService cache, CourseRelease release)
    {
        await cache.RemoveAsync(ListKey);
        await cache.RemoveAsync(CourseKey(release.CourseId));
        foreach (var lecture in Read(release.Lectures))
        {
            await cache.RemoveAsync(LectureKey(release.CourseId, lecture.Id));
        }
    }

    private static List<ReleasedLecture> Read(string lectures) => JsonSerializer.Deserialize<List<ReleasedLecture>>(lectures)!;

    private IQueryable<Course> OpenCourses => _db.Courses.Where(c => c.LibraryVersion != null);

    private Task<CourseRelease?> Release(Guid id) =>
        _db.CourseReleases.AsNoTracking().Include(r => r.Course.Instructor).FirstOrDefaultAsync(r => r.CourseId == id);

    [HttpGet]
    public Task<IActionResult> List() => Cached(ListKey, async () =>
    {
        var courses = await OpenCourses
            .Select(c => new CourseSummary(c.Id, c.Title, c.Description, c.Category, c.Provider, c.Lectures.Count, 0))
            .ToListAsync();
        courses.AddRange(await _db.CourseReleases
            .Select(r => new CourseSummary(r.CourseId, r.Title, r.Description, r.Category, r.Course.Instructor.FullName, r.LectureCount, r.PriceCents))
            .ToListAsync());
        courses.Sort((a, b) => string.Compare(a.Title, b.Title, StringComparison.OrdinalIgnoreCase));
        // Right after the first start there is nothing yet, and that must not be remembered.
        return courses.Count > 0 ? courses : null;
    }, whenMissing: () => Ok(Array.Empty<CourseSummary>()));

    /// <summary>The course without its lectures' text, which can be megabytes.</summary>
    [HttpGet("{id:guid}")]
    public Task<IActionResult> GetCourse(Guid id) => Cached(CourseKey(id), async () =>
        await OpenCourses
            .Where(c => c.Id == id)
            .Select(c => new CourseDetail(
                c.Id, c.Title, c.Description, c.Category, c.Provider, c.Credit, c.SourceUrl, 0,
                c.Lectures.OrderBy(l => l.Position).Select(l => new LectureSummary(l.Id, l.Title, l.Notes != "", l.VideoUrl != null)).ToList()))
            .FirstOrDefaultAsync()
        ?? (await Release(id) is { } r
            ? new CourseDetail(
                id, r.Title, r.Description, r.Category, r.Course.Instructor.FullName, null, null, r.PriceCents,
                Read(r.Lectures).Select(l => new LectureSummary(l.Id, l.Title, l.Notes != "", l.VideoUrl != null)).ToList())
            : null));

    [HttpGet("{id:guid}/lectures/{lectureId:guid}")]
    public Task<IActionResult> GetLecture(Guid id, Guid lectureId) => Cached(LectureKey(id, lectureId), async () =>
        await OpenCourses
            .Where(c => c.Id == id)
            .SelectMany(c => c.Lectures)
            .Where(l => l.Id == lectureId)
            .Select(l => new LectureDetail(l.Id, l.Title, l.Notes, l.VideoUrl, false, false))
            .FirstOrDefaultAsync()
        ?? (await Release(id) is { } r && Read(r.Lectures).Find(l => l.Id == lectureId) is { } lecture
            ? r.PriceCents > 0
                ? new LectureDetail(lecture.Id, lecture.Title, "", null, PlainText: true, Locked: true)
                : new LectureDetail(lecture.Id, lecture.Title, lecture.Notes, lecture.VideoUrl, PlainText: true, Locked: false)
            : null));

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
