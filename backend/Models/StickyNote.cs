using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

/// <summary>A student's own note on a lecture. Only they can see it.</summary>
public class StickyNote
{
    public static readonly string[] Colours = ["yellow", "orange", "pink", "green"];

    public Guid Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    /// <summary>Not a foreign key, because an update of a library course writes its lectures again.</summary>
    public Guid LectureId { get; set; }

    [MaxLength(150)]
    public string LectureTitle { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Text { get; set; } = string.Empty;

    [MaxLength(10)]
    public string Colour { get; set; } = Colours[0];

    /// <summary>The moment in the video that the note is about.</summary>
    public int? VideoSeconds { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
