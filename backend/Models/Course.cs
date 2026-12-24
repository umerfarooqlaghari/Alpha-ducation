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

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public List<Lecture> Lectures { get; set; } = [];
}
