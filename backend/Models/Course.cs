using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

public class Course
{
    public Guid Id { get; set; }

    public string InstructorId { get; set; } = string.Empty;
    public ApplicationUser Instructor { get; set; } = null!;

    [MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(40)]
    public string? Category { get; set; }

    /// <summary>In US cents. 0 is free.</summary>
    public int PriceCents { get; set; }

    /// <summary>One of <see cref="ReviewStatus"/>. Library courses don't use it.</summary>
    [MaxLength(16)]
    public string Review { get; set; } = ReviewStatus.Draft;

    /// <summary>What the reviewer asked to have changed.</summary>
    [MaxLength(1000)]
    public string? ReviewNote { get; set; }

    public DateTime? SubmittedAtUtc { get; set; }

    /// <summary>What the public sees. Null until the first approval.</summary>
    public CourseRelease? Release { get; set; }

    // The fields below are only filled for the open courses in the library, which anyone can read.

    /// <summary>Who wrote the course, shown in place of the instructor's name.</summary>
    [MaxLength(150)]
    public string? Provider { get; set; }

    /// <summary>The credit the course's licence asks for.</summary>
    [MaxLength(500)]
    public string? Credit { get; set; }

    [MaxLength(500)]
    public string? SourceUrl { get; set; }

    /// <summary>Which version of the library's file this is. Set only on library courses.</summary>
    [MaxLength(16)]
    public string? LibraryVersion { get; set; }

    /// <summary>The instructor deleted it, but someone bought it, so it stays for them. Nobody else sees it.</summary>
    public DateTime? DeletedAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public List<Lecture> Lectures { get; set; } = [];
}

public static class ReviewStatus
{
    /// <summary>The instructor is working on it. It may have changes that aren't public yet.</summary>
    public const string Draft = "Draft";
    /// <summary>Waiting for a reviewer. It can't change until then.</summary>
    public const string InReview = "InReview";
    public const string SentBack = "SentBack";
    /// <summary>The public copy is the same as this one.</summary>
    public const string Approved = "Approved";
}
