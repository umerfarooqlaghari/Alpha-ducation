using System.ComponentModel.DataAnnotations;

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

    // shortcut: a link to a video hosted elsewhere, add the storage key of an uploaded video when uploads are built
    [MaxLength(500)]
    public string? VideoUrl { get; set; }
}
