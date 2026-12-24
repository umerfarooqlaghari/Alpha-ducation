using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Services;

/// <summary>A lecture that this student may read. IsPaid: the course costs money, so it comes with the extras.</summary>
public sealed record Lesson(Guid CourseId, bool IsPaid, Guid LectureId, string Title, string Notes, bool IsHtml, string? StreamId);

/// <summary>Decides which lectures a student may open. Everything about a lecture goes through here.</summary>
public sealed class Lessons(ApplicationDbContext db)
{
    /// <summary>The courses that the student's classes give them, in the instructor's own copy.</summary>
    public IQueryable<Course> ClassCourses(string userId) =>
        db.Courses.Where(course => course.DeletedAtUtc == null
            && db.Classes.Any(c => c.Courses.Any(x => x.Id == course.Id) && c.Invites.Any(i => i.StudentId == userId)));

    /// <summary>The public copies of the courses that the student bought.</summary>
    public IQueryable<CourseRelease> Bought(string userId) =>
        db.CourseReleases.Where(r => db.Purchases.Any(p => p.CourseId == r.CourseId && p.UserId == userId && p.Status == PurchaseStatus.Paid));

    public async Task<Lesson?> FindAsync(string userId, Guid courseId, Guid lectureId)
    {
        var fromClass = await ClassCourses(userId)
            .Where(c => c.Id == courseId)
            .SelectMany(c => c.Lectures, (c, l) => new { c.PriceCents, Lecture = l })
            .Where(x => x.Lecture.Id == lectureId)
            .AsNoTracking()
            .FirstOrDefaultAsync();
        if (fromClass is not null)
        {
            return new Lesson(courseId, fromClass.PriceCents > 0, lectureId, fromClass.Lecture.Title, fromClass.Lecture.Notes, false, fromClass.Lecture.StreamId);
        }

        var open = await db.Courses
            .Where(c => c.Id == courseId && c.LibraryVersion != null)
            .SelectMany(c => c.Lectures)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == lectureId);
        if (open is not null)
        {
            return new Lesson(courseId, false, lectureId, open.Title, open.Notes, true, null);
        }

        var release = await Bought(userId).AsNoTracking().FirstOrDefaultAsync(r => r.CourseId == courseId)
            ?? await db.CourseReleases.AsNoTracking().FirstOrDefaultAsync(r => r.CourseId == courseId && r.PriceCents == 0 && r.Course.DeletedAtUtc == null);
        return release?.ReadLectures().Find(l => l.Id == lectureId) is { } lecture
            ? new Lesson(courseId, release.PriceCents > 0, lectureId, lecture.Title, lecture.Notes, false, lecture.StreamId)
            : null;
    }
}
