using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;

namespace AlphaDucation.Api.Models;

/// <summary>One person's place in a class. They are in the class once <see cref="StudentId"/> is set.</summary>
public class ClassInvite
{
    public Guid Id { get; set; }

    public Guid ClassroomId { get; set; }
    public Classroom Classroom { get; set; } = null!;

    /// <summary>Where the invite was sent. The student may join with an account that has another email.</summary>
    [MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    /// <summary>The secret in the invite link. It works for the first account that uses it.</summary>
    [MaxLength(64)]
    public string Token { get; set; } = RandomNumberGenerator.GetHexString(48, lowercase: true);

    public bool Emailed { get; set; }

    public string? StudentId { get; set; }
    public ApplicationUser? Student { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
