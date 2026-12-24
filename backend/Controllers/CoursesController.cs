using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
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
    private readonly ICacheService _cache;

    private readonly IVideoService _videos;

    public CoursesController(ApplicationDbContext db, ICacheService cache, IVideoService videos)
    {
        _db = db;
        _cache = cache;
        _videos = videos;
    }

    /// <summary>The categories that students can filter by.</summary>
    public static readonly string[] Categories = ["Design", "Development", "Data science", "Business", "Finance", "Marketing"];

    // Far above what anyone needs, so that one account can't fill the database.
    public const int MostCourses = 100;
    private const int MostLectures = 200;

    /// <summary>For each instructor. With 30 minutes for each at most, this bounds what the videos can cost.</summary>
    private const int MostVideos = 100;

    public const int LowestPriceCents = 500;
    public const int HighestPriceCents = 50_000;

    public sealed record CourseRequest(
        [Required, MaxLength(150)] string Title,
        [Required, MaxLength(2000)] string Description,
        string? Category,
        int? PriceCents);

    public sealed record SubmitRequest(string? AcceptedTerms);

    /// <summary>The video must be an https link, because students open it.</summary>
    public sealed record LectureRequest(
        [Required, MaxLength(150)] string Title,
        [MaxLength(20000)] string? Notes,
        [MaxLength(500), RegularExpression(@"https://\S+")] string? VideoUrl);

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    private IQueryable<Course> MyCourses => _db.Courses.Where(c => c.InstructorId == UserId && c.DeletedAtUtc == null);

    private IQueryable<Lecture> MyLectures(Guid courseId) => MyCourses.Where(c => c.Id == courseId).SelectMany(c => c.Lectures);

    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await MyCourses
            .OrderByDescending(c => c.CreatedAtUtc)
            .Select(c => new { c.Id, c.Title, c.Description, LectureCount = c.Lectures.Count, c.PriceCents, c.Review, IsPublic = c.Release != null })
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
                c.Category,
                c.PriceCents,
                c.Review,
                c.ReviewNote,
                IsPublic = c.Release != null,
                Lectures = c.Lectures.OrderBy(l => l.Position).Select(l => new { l.Id, l.Title, l.Notes, l.VideoUrl, l.StreamId, l.Goal, l.Script, l.Slides }).ToList()
            })
            .AsSplitQuery()
            .FirstOrDefaultAsync();
        return course is null ? NotFound() : Ok(new
        {
            course.Id,
            course.Title,
            course.Description,
            course.Category,
            course.PriceCents,
            course.Review,
            course.ReviewNote,
            course.IsPublic,
            Lectures = course.Lectures.Select(l => new
            {
                l.Id, l.Title, l.Notes, l.VideoUrl, IsHosted = l.StreamId is not null, l.Goal, l.Script,
                Slides = JsonSerializer.Deserialize<List<Slide>>(l.Slides)
            })
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CourseRequest request)
    {
        if (FindProblem(request) is { } problem)
        {
            return Refuse(problem);
        }

        if (await MyCourses.CountAsync() >= MostCourses)
        {
            return Refuse($"You can have {MostCourses} courses at most.");
        }

        var course = new Course { InstructorId = UserId };
        Fill(course, request);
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

        if (FindProblem(request) is { } problem)
        {
            return Refuse(problem);
        }
        if (!StartChange(course))
        {
            return Refuse(InReview);
        }
        Fill(course, request);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var course = await MyCourses.Include(c => c.Release).Include(c => c.Lectures).AsSplitQuery().FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }

        var release = course.Release;
        var videos = course.Lectures.SelectMany(l => new[] { l.StreamId, l.PendingStreamId }).Concat(release?.ReadLectures().Select(l => l.StreamId) ?? []).ToList();
        if (await _db.Purchases.AnyAsync(p => p.CourseId == id))
        {
            // The terms promise buyers that they keep the course.
            course.DeletedAtUtc = DateTime.UtcNow;
            course.Review = ReviewStatus.Draft;
        }
        else
        {
            _db.Courses.Remove(course);
        }
        await _db.SaveChangesAsync();
        if (course.DeletedAtUtc is null)
        {
            await _videos.DeleteUnusedAsync(videos);
        }
        if (release is not null)
        {
            await CatalogueController.ForgetAsync(_cache, release);
        }
        return NoContent();
    }

    /// <summary>Asks for a review. The course then can't change until a reviewer answers, or the instructor takes it back.</summary>
    [HttpPost("{id:guid}/submit")]
    public async Task<IActionResult> Submit(Guid id, [FromBody] SubmitRequest request)
    {
        var course = await MyCourses.Include(c => c.Lectures).FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }
        if (course.Review is ReviewStatus.InReview or ReviewStatus.Approved)
        {
            return NoContent();
        }

        if (!await _db.Users.AnyAsync(u => u.Id == UserId && u.EmailConfirmed))
        {
            return Refuse("Confirm your email address first. Use “Email me the link” at the top of the page.");
        }

        var profile = (await _db.InstructorProfiles.FindAsync(UserId))!;
        if (!profile.AcceptTerms(request.AcceptedTerms))
        {
            return Refuse("Accept the instructor terms first.");
        }
        if (course.Category is null)
        {
            return Refuse("Pick a category in the course details first.");
        }
        if (course.Lectures.Count == 0 || course.Lectures.Any(l => l.Notes == "" && l.VideoUrl is null && l.StreamId is null))
        {
            return Refuse("Every lecture needs a video or notes, and the course needs at least one lecture.");
        }

        if (course.PriceCents == 0 && course.Lectures.Any(l => l.StreamId is not null))
        {
            return Refuse("Videos that Edlumio hosts are for paid courses. Set a price, or use links to YouTube or Vimeo.");
        }

        course.Review = ReviewStatus.InReview;
        course.ReviewNote = null;
        course.SubmittedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Takes a course back from review, so that it can change again.</summary>
    [HttpPost("{id:guid}/withdraw")]
    public async Task<IActionResult> Withdraw(Guid id)
    {
        await MyCourses
            .Where(c => c.Id == id && c.Review == ReviewStatus.InReview)
            .ExecuteUpdateAsync(set => set.SetProperty(c => c.Review, ReviewStatus.Draft));
        return await MyCourses.AnyAsync(c => c.Id == id) ? NoContent() : NotFound();
    }

    [HttpPost("{id:guid}/lectures")]
    public async Task<IActionResult> AddLecture(Guid id, [FromBody] LectureRequest request)
    {
        var course = await MyCourses.FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }
        if (!StartChange(course))
        {
            return Refuse(InReview);
        }

        if (await MyLectures(id).CountAsync() >= MostLectures)
        {
            return Refuse($"A course can have {MostLectures} lectures at most.");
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

        if (!StartChange(await MyCourses.FirstAsync(c => c.Id == id)))
        {
            return Refuse(InReview);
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
            if (!StartChange(await MyCourses.FirstAsync(c => c.Id == id)))
            {
                return Refuse(InReview);
            }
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

        if (!StartChange(await MyCourses.FirstAsync(c => c.Id == id)))
        {
            return Refuse(InReview);
        }
        _db.Lectures.Remove(lecture);
        await _db.SaveChangesAsync();
        await _videos.DeleteUnusedAsync([lecture.StreamId, lecture.PendingStreamId]);
        return NoContent();
    }

    /// <summary>Gives the browser an address that takes one video for this lecture.</summary>
    [HttpPost("{id:guid}/lectures/{lectureId:guid}/video")]
    public async Task<IActionResult> StartVideo(Guid id, Guid lectureId)
    {
        var course = await MyCourses.FirstOrDefaultAsync(c => c.Id == id);
        var lecture = await MyLectures(id).FirstOrDefaultAsync(l => l.Id == lectureId);
        if (course is null || lecture is null)
        {
            return NotFound();
        }
        if (course.Review == ReviewStatus.InReview)
        {
            return Refuse(InReview);
        }
        if (course.PriceCents == 0)
        {
            return Refuse("Edlumio hosts videos for paid courses. For a free course, use a link to YouTube or Vimeo.");
        }
        if (await MyCourses.SelectMany(c => c.Lectures).CountAsync(l => l.Id != lectureId && (l.StreamId != null || l.PendingStreamId != null)) >= MostVideos)
        {
            return Refuse($"You can have {MostVideos} videos at most. Write to us if you need more.");
        }

        var upload = await _videos.CreateUploadAsync(UserId);
        if (upload is null)
        {
            return Refuse("Video hosting isn't turned on yet. Use a link to YouTube or Vimeo for now.");
        }
        var unfinished = lecture.PendingStreamId;
        lecture.PendingStreamId = upload.Id;
        await _db.SaveChangesAsync();
        await _videos.DeleteUnusedAsync([unfinished]);
        return Ok(new { upload.UploadUrl });
    }

    /// <summary>Puts the uploaded video in the lecture, once Stream says that it has it.</summary>
    [HttpPost("{id:guid}/lectures/{lectureId:guid}/video/done")]
    public async Task<IActionResult> FinishVideo(Guid id, Guid lectureId)
    {
        var course = await MyCourses.FirstOrDefaultAsync(c => c.Id == id);
        var lecture = await MyLectures(id).FirstOrDefaultAsync(l => l.Id == lectureId);
        if (course is null || lecture?.PendingStreamId is not { } uploaded)
        {
            return NotFound();
        }
        if (await _videos.StatusAsync(uploaded) is not { } status || status.State is "pendingupload" or "error")
        {
            return Refuse("The video didn't arrive. Try the upload again.");
        }
        if (!StartChange(course))
        {
            return Refuse(InReview);
        }

        var replaced = lecture.StreamId;
        (lecture.StreamId, lecture.PendingStreamId, lecture.VideoUrl) = (uploaded, null, null);
        await _db.SaveChangesAsync();
        await _videos.DeleteUnusedAsync([replaced]);
        return NoContent();
    }

    [HttpDelete("{id:guid}/lectures/{lectureId:guid}/video")]
    public async Task<IActionResult> RemoveVideo(Guid id, Guid lectureId)
    {
        var course = await MyCourses.FirstOrDefaultAsync(c => c.Id == id);
        var lecture = await MyLectures(id).FirstOrDefaultAsync(l => l.Id == lectureId);
        if (course is null || lecture is null)
        {
            return NotFound();
        }
        if (!StartChange(course))
        {
            return Refuse(InReview);
        }

        var removed = lecture.StreamId;
        lecture.StreamId = null;
        await _db.SaveChangesAsync();
        await _videos.DeleteUnusedAsync([removed]);
        return NoContent();
    }

    /// <summary>A player for the instructor. Without an address, the video isn't ready yet.</summary>
    [HttpGet("{id:guid}/lectures/{lectureId:guid}/player")]
    public async Task<IActionResult> Player(Guid id, Guid lectureId)
    {
        var lecture = await MyLectures(id).AsNoTracking().FirstOrDefaultAsync(l => l.Id == lectureId);
        if (lecture?.StreamId is not { } video)
        {
            return NotFound();
        }
        // Asking for the state also starts the captions.
        var status = await _videos.StatusAsync(video);
        return Ok(new { url = status?.State == "ready" ? await _videos.PlayerAsync(video) : null, failed = status?.State == "error" });
    }

    private const string InReview = "This course is in review. Take it back from review to change it.";

    private BadRequestObjectResult Refuse(string message) => BadRequest(new { errors = new[] { message } });

    private static string? FindProblem(CourseRequest request) =>
        request.Category is not null && !Categories.Contains(request.Category) ? "Pick a category from the list."
        : request.PriceCents is null or 0 or (>= LowestPriceCents and <= HighestPriceCents) ? null
        : "The price must be between $5 and $500, or 0 for a free course.";

    /// <summary>False while the course is in review. An approved course goes back to draft, and the public keeps the approved copy.</summary>
    private static bool StartChange(Course course)
    {
        if (course.Review == ReviewStatus.InReview)
        {
            return false;
        }
        if (course.Review == ReviewStatus.Approved)
        {
            course.Review = ReviewStatus.Draft;
        }
        return true;
    }

    private static void Fill(Course course, CourseRequest request)
    {
        course.Title = request.Title.Trim();
        course.Description = request.Description.Trim();
        course.Category = request.Category ?? course.Category;
        course.PriceCents = request.PriceCents ?? course.PriceCents;
    }

    private static void Fill(Lecture lecture, LectureRequest request)
    {
        lecture.Title = request.Title.Trim();
        lecture.Notes = request.Notes?.Trim() ?? string.Empty;
        // An uploaded video is used in place of a link.
        lecture.VideoUrl = lecture.StreamId is not null || string.IsNullOrEmpty(request.VideoUrl) ? null : request.VideoUrl;
    }
}
