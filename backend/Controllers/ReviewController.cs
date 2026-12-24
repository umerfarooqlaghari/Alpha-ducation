using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>Where Edlumio checks instructors' courses before the public can see them.</summary>
[ApiController]
[Authorize]
[ReviewersOnly]
[Route("api/[controller]")]
public sealed class ReviewController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly ICacheService _cache;
    private readonly ILogger<ReviewController> _logger;

    private readonly IVideoService _videos;

    public ReviewController(ApplicationDbContext db, ICacheService cache, IVideoService videos, ILogger<ReviewController> logger)
    {
        _videos = videos;
        _db = db;
        _cache = cache;
        _logger = logger;
    }

    /// <summary>`Version` says what was read, so that nobody approves something they haven't seen.</summary>
    public sealed record ApproveRequest([Required] string Version);
    public sealed record SendBackRequest([Required, MaxLength(1000)] string Note);

    private IQueryable<Course> Waiting => _db.Courses.Where(c => c.Review == ReviewStatus.InReview);

    /// <summary>Courses that wait for a review, longest first, and the ones that are public now.</summary>
    [HttpGet]
    public async Task<IActionResult> List() => Ok(new
    {
        Waiting = await Waiting
            .OrderBy(c => c.SubmittedAtUtc)
            .Select(c => new { c.Id, c.Title, InstructorName = c.Instructor.FullName, c.PriceCents, LectureCount = c.Lectures.Count, IsPublic = c.Release != null })
            .ToListAsync(),
        Public = await _db.CourseReleases
            .Where(r => r.Course.DeletedAtUtc == null)
            .OrderBy(r => r.Title)
            .Select(r => new { Id = r.CourseId, r.Title, InstructorName = r.Course.Instructor.FullName, r.PriceCents, r.LectureCount })
            .ToListAsync()
    });

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var course = await _db.Courses
            .Where(c => c.Id == id && c.LibraryVersion == null && c.DeletedAtUtc == null && (c.Review == ReviewStatus.InReview || c.Release != null))
            .Include(c => c.Lectures).Include(c => c.Release).Include(c => c.Instructor)
            .AsNoTracking()
            .FirstOrDefaultAsync();
        return course is null ? NotFound() : Ok(new
        {
            course.Id,
            course.Title,
            course.Description,
            course.Category,
            course.PriceCents,
            course.Review,
            IsPublic = course.Release is not null,
            InstructorName = course.Instructor.FullName,
            InstructorEmail = course.Instructor.Email,
            Buyers = await _db.Purchases.CountAsync(p => p.CourseId == id && p.Status == PurchaseStatus.Paid),
            Version = VersionOf(course),
            Lectures = LecturesOf(course)
        });
    }

    private static List<ReleasedLecture> LecturesOf(Course course) =>
        course.Lectures.OrderBy(l => l.Position).Select(l => new ReleasedLecture(l.Id, l.Title, l.Notes, l.VideoUrl, l.StreamId)).ToList();

    private static string VersionOf(Course course) =>
        Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            new { course.Title, course.Description, course.Category, course.PriceCents, Lectures = LecturesOf(course) })));

    [HttpGet("{id:guid}/lectures/{lectureId:guid}/player")]
    public async Task<IActionResult> Player(Guid id, Guid lectureId) =>
        await _db.Courses
            .Where(c => c.Id == id && (c.Review == ReviewStatus.InReview || c.Release != null))
            .SelectMany(c => c.Lectures)
            .Where(l => l.Id == lectureId)
            .Select(l => l.StreamId)
            .FirstOrDefaultAsync() is { } video
            ? Ok(new { url = await _videos.PlayerAsync(video) })
            : NotFound();

    /// <summary>Makes a copy of the course as it is now, which is what the public sees from then on.</summary>
    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, [FromBody] ApproveRequest request)
    {
        var course = await Waiting.Include(c => c.Lectures).Include(c => c.Release).FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }
        if (VersionOf(course) != request.Version)
        {
            return BadRequest(new { errors = new[] { "The instructor changed this course after you opened it. Read it again first." } });
        }

        var lectures = LecturesOf(course);
        var replaced = course.Release?.ReadLectures().Select(l => l.StreamId).ToList() ?? [];
        if (course.Release is null)
        {
            course.Release = new CourseRelease { CourseId = id };
            _db.CourseReleases.Add(course.Release);
        }
        else
        {
            await CatalogueController.ForgetAsync(_cache, course.Release);
        }
        course.Release.Title = course.Title;
        course.Release.Description = course.Description;
        course.Release.Category = course.Category!;
        course.Release.PriceCents = course.PriceCents;
        course.Release.LectureCount = lectures.Count;
        course.Release.Lectures = JsonSerializer.Serialize(lectures);
        course.Release.ApprovedAtUtc = DateTime.UtcNow;
        course.Review = ReviewStatus.Approved;
        await _db.SaveChangesAsync();
        _logger.LogInformation("{Reviewer} approved course {CourseId}", User.FindFirstValue(ClaimTypes.NameIdentifier), id);
        await CatalogueController.ForgetAsync(_cache, course.Release);
        await _videos.DeleteUnusedAsync(replaced);
        return NoContent();
    }

    /// <summary>Asks for changes. A copy that is already public stays public.</summary>
    [HttpPost("{id:guid}/send-back")]
    public async Task<IActionResult> SendBack(Guid id, [FromBody] SendBackRequest request) =>
        await Waiting.Where(c => c.Id == id).ExecuteUpdateAsync(set => set
            .SetProperty(c => c.Review, ReviewStatus.SentBack)
            .SetProperty(c => c.ReviewNote, request.Note.Trim())) == 0 ? NotFound() : NoContent();

    /// <summary>Takes a public course down. The instructor keeps their own copy and sees why.</summary>
    [HttpPost("{id:guid}/take-down")]
    public async Task<IActionResult> TakeDown(Guid id, [FromBody] SendBackRequest request)
    {
        var release = await _db.CourseReleases.Include(r => r.Course).FirstOrDefaultAsync(r => r.CourseId == id);
        if (release is null)
        {
            return NotFound();
        }

        release.Course.Review = ReviewStatus.SentBack;
        release.Course.ReviewNote = request.Note.Trim();
        _db.CourseReleases.Remove(release);
        await _db.SaveChangesAsync();
        _logger.LogInformation("{Reviewer} took down course {CourseId}", User.FindFirstValue(ClaimTypes.NameIdentifier), id);
        await CatalogueController.ForgetAsync(_cache, release);
        await _videos.DeleteUnusedAsync(release.ReadLectures().Select(l => l.StreamId));
        return NoContent();
    }
}
