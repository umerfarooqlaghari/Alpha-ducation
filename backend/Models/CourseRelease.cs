using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AlphaDucation.Api.Models;

/// <summary>
/// The approved copy of an instructor's course, which is what the public sees. The instructor's own copy can
/// change meanwhile, and replaces this one only after another review.
/// </summary>
public class CourseRelease
{
    [Key]
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    [MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(40)]
    public string Category { get; set; } = string.Empty;

    /// <summary>In US cents. 0 is free.</summary>
    public int PriceCents { get; set; }

    public int LectureCount { get; set; }

    /// <summary>A list of <see cref="ReleasedLecture"/> as JSON, in the order they are taught.</summary>
    [Column(TypeName = "jsonb")]
    public string Lectures { get; set; } = "[]";

    public List<ReleasedLecture> ReadLectures() => JsonSerializer.Deserialize<List<ReleasedLecture>>(Lectures)!;

    public DateTime ApprovedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed record ReleasedLecture(Guid Id, string Title, string Notes, string? VideoUrl, string? StreamId = null)
{
    [JsonIgnore]
    public bool HasVideo => VideoUrl is not null || StreamId is not null;
}
