using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AlphaDucation.Api.Models;

public class Lecture
{
    public Guid Id { get; set; }

    public Guid CourseId { get; set; }

    /// <summary>Order within the course. Deleting a lecture leaves a gap.</summary>
    public int Position { get; set; }

    [MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    /// <summary>Plain text. Lectures of library courses hold HTML instead, which our own build script made safe.</summary>
    public string Notes { get; set; } = string.Empty;

    /// <summary>A link to a video on another site.</summary>
    [MaxLength(500)]
    public string? VideoUrl { get; set; }

    /// <summary>The video on Cloudflare Stream, used in place of <see cref="VideoUrl"/>. Only our own code sets it.</summary>
    [MaxLength(64)]
    public string? StreamId { get; set; }

    /// <summary>A video whose upload hasn't finished.</summary>
    [MaxLength(64)]
    public string? PendingStreamId { get; set; }

    // The rest helps the instructor to make the lecture. Students never see it.

    /// <summary>What the lecture should teach, from the course designer.</summary>
    [MaxLength(500)]
    public string Goal { get; set; } = string.Empty;

    /// <summary>What the instructor says in the video.</summary>
    public string Script { get; set; } = string.Empty;

    /// <summary>A list of <see cref="Slide"/> as JSON, shown while recording.</summary>
    [Column(TypeName = "jsonb")]
    public string Slides { get; set; } = "[]";
}

public sealed record Slide([Required, MaxLength(150)] string Title, [Required, MaxLength(8)] string[] Points);
