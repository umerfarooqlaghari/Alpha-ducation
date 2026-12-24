using System.ComponentModel.DataAnnotations.Schema;

namespace AlphaDucation.Api.Models;

/// <summary>A quiz that AI made for one student, from one lecture.</summary>
public class Quiz
{
    public Guid Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public Guid LectureId { get; set; }

    /// <summary>A list of <see cref="QuizQuestion"/> as JSON.</summary>
    [Column(TypeName = "jsonb")]
    public string Questions { get; set; } = "[]";

    /// <summary>How many answers were right. Null until the student answered.</summary>
    public int? Score { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>Answer: which option is right, counted from 0.</summary>
public sealed record QuizQuestion(string Question, string[] Options, int Answer, string Explanation);
