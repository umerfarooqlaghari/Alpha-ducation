using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

/// <summary>What students see about someone who teaches. Having one goes with the Instructor role.</summary>
public class InstructorProfile
{
    /// <summary>The role name used in [Authorize(Roles = ...)] and in the login token.</summary>
    public const string Role = "Instructor";

    [Key]
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    [MaxLength(120)]
    public string Headline { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Bio { get; set; } = string.Empty;

    /// <summary>Counts invite emails for the daily limit. The count belongs to the day in <see cref="EmailsSentOn"/>.</summary>
    public int EmailsSent { get; set; }
    public DateOnly? EmailsSentOn { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
