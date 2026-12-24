using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Controllers;

/// <summary>Buying a course, and what instructors earn from it.</summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class PaymentsController(
    ApplicationDbContext db, PurchaseService purchases, IStripeService stripe, Lessons lessons, UserManager<ApplicationUser> users) : ControllerBase
{
    public sealed record ReturnRequest([Required, MaxLength(255)] string Session);

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [AllowAnonymous]
    [HttpGet("courses/{id:guid}")]
    public async Task<IActionResult> Offer(Guid id) => Ok(new
    {
        // Someone in a class with this course has it already.
        Owned = User.Identity?.IsAuthenticated == true
            && (await lessons.Bought(UserId).AnyAsync(r => r.CourseId == id) || await lessons.ClassCourses(UserId).AnyAsync(c => c.Id == id)),
        CanBuy = stripe.IsConfigured
    });

    /// <summary>Answers with the address of Stripe's payment page. Card details never come to us.</summary>
    [HttpPost("courses/{id:guid}/checkout")]
    public async Task<IActionResult> Checkout(Guid id)
    {
        var release = await db.CourseReleases.Include(r => r.Course).AsNoTracking()
            .FirstOrDefaultAsync(r => r.CourseId == id && r.PriceCents > 0 && r.Course.DeletedAtUtc == null);
        if (release is null || !stripe.IsConfigured)
        {
            return NotFound();
        }
        if (release.Course.InstructorId == UserId)
        {
            return Refuse("This is your own course, so you can't buy it.");
        }
        if (await lessons.Bought(UserId).AnyAsync(r => r.CourseId == id))
        {
            return Ok(new { url = "" });
        }

        var url = await purchases.StartAsync((await users.GetUserAsync(User))!, release);
        return url is null ? Refuse("The payment page can't be opened right now. Try again in a minute.") : Ok(new { url });
    }

    /// <summary>For when the buyer comes back from Stripe, which can be before Stripe's own message arrives.</summary>
    [HttpPost("return")]
    public async Task<IActionResult> Return([FromBody] ReturnRequest request)
    {
        var purchase = await db.Purchases.AsNoTracking().FirstOrDefaultAsync(p => p.CheckoutSessionId == request.Session && p.UserId == UserId);
        if (purchase is null)
        {
            return NotFound();
        }
        purchase = (await purchases.SettleAsync(request.Session))!;
        return Ok(new { purchase.CourseId, Owned = await lessons.Bought(UserId).AnyAsync(r => r.CourseId == purchase.CourseId) });
    }

    /// <summary>Stripe's messages. Each one only says what to look up, and the answer comes from Stripe itself.</summary>
    [AllowAnonymous]
    [HttpPost("webhook")]
    public async Task<IActionResult> Webhook()
    {
        using var reader = new StreamReader(Request.Body);
        var body = await reader.ReadToEndAsync();
        if (!stripe.IsFromStripe(body, Request.Headers["Stripe-Signature"]))
        {
            return BadRequest();
        }

        using var message = JsonDocument.Parse(body);
        var type = message.RootElement.GetProperty("type").GetString()!;
        var about = message.RootElement.GetProperty("data").GetProperty("object");
        switch (type)
        {
            case "checkout.session.completed" or "checkout.session.async_payment_succeeded":
                await purchases.SettleAsync(about.GetProperty("id").GetString()!);
                break;
            case "charge.refunded" or "charge.updated" or "charge.dispute.funds_withdrawn" or "charge.dispute.funds_reinstated"
                when about.GetProperty("payment_intent").GetString() is { } payment:
                await purchases.FollowPaymentAsync(payment, type);
                break;
        }
        return Ok();
    }

    /// <summary>An instructor's sales, newest first. Buyers stay nameless.</summary>
    [Authorize(Roles = InstructorProfile.Role)]
    [HttpGet("sales")]
    public async Task<IActionResult> Sales()
    {
        var sales = await db.Purchases
            .Where(p => p.Course.InstructorId == UserId && p.Status != PurchaseStatus.Pending)
            .Include(p => p.Course)
            .OrderByDescending(p => p.PaidAtUtc)
            .AsNoTracking()
            .ToListAsync();
        return Ok(new
        {
            TotalCents = sales.Sum(p => p.InstructorCents ?? 0),
            // shortcut: the newest 200, add pages when someone sells more
            Sales = sales.Take(200).Select(p => new { p.Id, CourseTitle = p.Course.Title, p.PriceCents, p.FeeCents, p.InstructorCents, IsRefunded = p.Status == PurchaseStatus.Refunded, p.PaidAtUtc })
        });
    }

    private BadRequestObjectResult Refuse(string message) => BadRequest(new { errors = new[] { message } });
}
