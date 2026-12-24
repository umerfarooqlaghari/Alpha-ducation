using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace AlphaDucation.Api.Services;

/// <summary>
/// Sells courses through Stripe's own checkout page. What a buyer owns only ever follows from what Stripe itself
/// answers, never from an address in the browser or the content of a message.
/// </summary>
public sealed class PurchaseService(ApplicationDbContext db, IStripeService stripe, IConfiguration configuration, ILogger<PurchaseService> logger)
{
    private const string Expand = "expand[]=payment_intent.latest_charge.balance_transaction";

    /// <summary>The address of Stripe's page for this course, or null when Stripe doesn't answer. Empty when the buyer just paid.</summary>
    public async Task<string?> StartAsync(ApplicationUser user, CourseRelease release)
    {
        // Going back and pressing "Buy" again leads to the same page, so that nobody pays twice.
        var recent = DateTime.UtcNow.AddMinutes(-25);
        var open = await db.Purchases
            .Where(p => p.UserId == user.Id && p.CourseId == release.CourseId && p.Status == PurchaseStatus.Pending && p.PriceCents == release.PriceCents && p.CreatedAtUtc > recent)
            .OrderByDescending(p => p.CreatedAtUtc)
            .FirstOrDefaultAsync();
        if (open?.CheckoutSessionId is { } sessionId && await stripe.GetAsync($"checkout/sessions/{sessionId}") is { } session)
        {
            switch (session.GetProperty("status").GetString())
            {
                case "open":
                    return session.GetProperty("url").GetString();
                case "complete" when (await SettleAsync(sessionId))?.Status == PurchaseStatus.Paid:
                    return "";
            }
        }

        var purchase = new Purchase { Id = Guid.NewGuid(), UserId = user.Id, CourseId = release.CourseId, PriceCents = release.PriceCents };
        var site = configuration["StudentSiteUrl"];
        var created = await stripe.PostAsync("checkout/sessions", new Dictionary<string, string>
        {
            ["mode"] = "payment",
            ["client_reference_id"] = purchase.Id.ToString(),
            ["customer_email"] = user.Email!,
            ["line_items[0][quantity]"] = "1",
            ["line_items[0][price_data][currency]"] = "usd",
            ["line_items[0][price_data][unit_amount]"] = release.PriceCents.ToString(),
            ["line_items[0][price_data][product_data][name]"] = release.Title,
            ["payment_intent_data[capture_method]"] = "automatic",
            ["payment_intent_data[metadata][purchase]"] = purchase.Id.ToString(),
            ["expires_at"] = DateTimeOffset.UtcNow.AddMinutes(31).ToUnixTimeSeconds().ToString(),
            ["success_url"] = $"{site}/bought?session={{CHECKOUT_SESSION_ID}}",
            ["cancel_url"] = $"{site}/courses/{release.CourseId}"
        }, purchase.Id.ToString());
        if (created is null)
        {
            return null;
        }

        purchase.CheckoutSessionId = created.Value.GetProperty("id").GetString();
        db.Purchases.Add(purchase);
        await db.SaveChangesAsync();
        return created.Value.GetProperty("url").GetString();
    }

    /// <summary>Asks Stripe whether the session is paid, and opens the course if it is. Safe to run any number of times.</summary>
    public async Task<Purchase?> SettleAsync(string sessionId)
    {
        var purchase = await db.Purchases.AsNoTracking().FirstOrDefaultAsync(p => p.CheckoutSessionId == sessionId);
        if (purchase is null || purchase.Status != PurchaseStatus.Pending)
        {
            return purchase;
        }
        if (await stripe.GetAsync($"checkout/sessions/{sessionId}?{Expand}") is not { } session || session.GetProperty("payment_status").GetString() != "paid")
        {
            return purchase;
        }
        if (session.GetProperty("amount_total").GetInt32() != purchase.PriceCents || session.GetProperty("currency").GetString() != "usd")
        {
            logger.LogError("Purchase {Purchase} was paid with another amount than its price", purchase.Id);
            return purchase;
        }

        var payment = session.GetProperty("payment_intent");
        var paymentId = payment.GetProperty("id").GetString()!;
        try
        {
            await db.Purchases.Where(p => p.Id == purchase.Id && p.Status == PurchaseStatus.Pending).ExecuteUpdateAsync(set => set
                .SetProperty(p => p.Status, PurchaseStatus.Paid)
                .SetProperty(p => p.PaidAtUtc, DateTime.UtcNow)
                .SetProperty(p => p.PaymentIntentId, paymentId)
                .SetProperty(p => p.FeeCents, FeeOf(payment)));
            logger.LogInformation("Purchase {Purchase} is paid", purchase.Id);
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            // They paid in two windows. The second payment goes back.
            logger.LogWarning("Purchase {Purchase} is a second payment for the same course", purchase.Id);
            if (await stripe.PostAsync("refunds", new() { ["payment_intent"] = paymentId }, $"second-{purchase.Id}") is not null)
            {
                await db.Purchases.Where(p => p.Id == purchase.Id).ExecuteUpdateAsync(set => set
                    .SetProperty(p => p.Status, PurchaseStatus.Refunded)
                    .SetProperty(p => p.PaymentIntentId, paymentId)
                    .SetProperty(p => p.RefundedCents, purchase.PriceCents));
            }
        }
        return await db.Purchases.AsNoTracking().FirstAsync(p => p.Id == purchase.Id);
    }

    /// <summary>Follows refunds, and buyers who had their bank take the money back.</summary>
    public async Task FollowPaymentAsync(string paymentId, string eventType)
    {
        var purchase = await db.Purchases.FirstOrDefaultAsync(p => p.PaymentIntentId == paymentId);
        if (purchase is null || await stripe.GetAsync($"payment_intents/{paymentId}?expand[]=latest_charge.balance_transaction") is not { } payment)
        {
            return;
        }

        var charge = payment.GetProperty("latest_charge");
        purchase.RefundedCents = charge.GetProperty("amount_refunded").GetInt32();
        purchase.FeeCents = FeeOf(payment) ?? purchase.FeeCents;
        if (charge.GetProperty("refunded").GetBoolean() || eventType == "charge.dispute.funds_withdrawn")
        {
            purchase.Status = PurchaseStatus.Refunded;
        }
        else if (eventType == "charge.dispute.funds_reinstated")
        {
            purchase.Status = PurchaseStatus.Paid;
        }
        await db.SaveChangesAsync();
    }

    /// <summary>Stripe's fee in US cents. Stripe may count it in the currency of our bank account.</summary>
    private static int? FeeOf(JsonElement payment)
    {
        if (payment.GetProperty("latest_charge") is not { ValueKind: JsonValueKind.Object } charge
            || charge.GetProperty("balance_transaction") is not { ValueKind: JsonValueKind.Object } balance)
        {
            return null;
        }
        var fee = balance.GetProperty("fee").GetDecimal();
        var rate = balance.TryGetProperty("exchange_rate", out var value) && value.ValueKind == JsonValueKind.Number ? value.GetDecimal() : 1;
        return (int)Math.Ceiling(fee / rate);
    }
}
