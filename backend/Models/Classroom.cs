using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

/// <summary>A class: a group of invited students who are given one or more of the instructor's courses.</summary>
public class Classroom
{
    public Guid Id { get; set; }

    public string InstructorId { get; set; } = string.Empty;
    public ApplicationUser Instructor { get; set; } = null!;

    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public List<Course> Courses { get; set; } = [];
    public List<ClassInvite> Invites { get; set; } = [];
}
