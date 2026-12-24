using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

/// <summary>One try at buying a course. The buyer has the course while a purchase is <see cref="PurchaseStatus.Paid"/>.</summary>
public class Purchase
{
    public Guid Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    [MaxLength(16)]
    public string Status { get; set; } = PurchaseStatus.Pending;

    /// <summary>What the buyer pays, in US cents.</summary>
    public int PriceCents { get; set; }

    /// <summary>What Stripe keeps, in US cents. Null until Stripe has worked it out.</summary>
    public int? FeeCents { get; set; }

    public int RefundedCents { get; set; }

    [MaxLength(255)]
    public string? CheckoutSessionId { get; set; }

    [MaxLength(255)]
    public string? PaymentIntentId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAtUtc { get; set; }

    /// <summary>The instructor's part of what is left after the card fee and refunds. Null until the fee is known.</summary>
    public int? InstructorCents =>
        FeeCents is not { } fee ? null
        : Status != PurchaseStatus.Paid ? 0
        : Math.Max(0, (PriceCents - RefundedCents - fee) * InstructorTerms.SharePercent / 100);
}

public static class PurchaseStatus
{
    public const string Pending = "Pending";
    public const string Paid = "Paid";
    /// <summary>The money went back to the buyer, so the course is closed to them.</summary>
    public const string Refunded = "Refunded";
}
