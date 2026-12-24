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

    // The fields below are only filled for the open courses in the library, which anyone can read.

    [MaxLength(40)]
    public string? Category { get; set; }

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

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public List<Lecture> Lectures { get; set; } = [];
}
