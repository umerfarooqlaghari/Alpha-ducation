using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace AlphaDucation.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ITokenService _tokenService;
    private readonly IGoogleSignInService _google;
    private readonly IAppleSignInService _apple;
    private readonly IConfiguration _configuration;
    private readonly IEmailService _email;
    private readonly ICacheService _cache;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IGoogleSignInService google,
        IAppleSignInService apple,
        IConfiguration configuration,
        IEmailService email,
        ICacheService cache,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
        _google = google;
        _apple = apple;
        _configuration = configuration;
        _email = email;
        _cache = cache;
        _logger = logger;
    }

    public sealed record RegisterRequest(
        [Required, MaxLength(256)] string Email,
        [Required, MaxLength(128)] string Password,
        [Required, MaxLength(200)] string FullName,
        bool Teaching = false);
    public sealed record LoginRequest([Required, MaxLength(256)] string Email, [Required, MaxLength(128)] string Password);
    /// <summary>Teaching: they came from the instructor site, so the link in the email leads there.</summary>
    public sealed record SendConfirmationRequest(bool Teaching);
    public sealed record ConfirmRequest([Required] string Token);
    public sealed record ForgotRequest([Required, MaxLength(256)] string Email, bool Teaching);
    public sealed record ResetRequest([Required] string Token, [Required, MaxLength(128)] string Password);
    public sealed record GoogleRequest([Required] string Code, [Required] string RedirectUri, [Required] string Nonce);

    /// <summary>Apple gives the name to the browser, and only the first time someone signs in.</summary>
    public sealed record AppleRequest([Required] string Code, [Required] string RedirectUri, [Required] string Nonce, string? Name);

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = request.FullName.Trim()
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
        }

        await SendConfirmationAsync(user, request.Teaching);
        return await LoggedInAsync(user);
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null)
        {
            return Unauthorized(new { message = "Invalid credentials." });
        }

        var result = await _signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (!result.Succeeded)
        {
            _logger.LogWarning("Failed login for {UserId}, locked: {Locked}", user.Id, result.IsLockedOut);
            return Unauthorized(new { message = "Invalid credentials." });
        }

        return await LoggedInAsync(user);
    }

    private async Task<IActionResult> LoggedInAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);

        return Ok(new
        {
            token,
            user = new { user.Id, user.Email, user.FullName, roles }
        });
    }

    [Authorize]
    [HttpPost("send-confirmation")]
    public async Task<IActionResult> SendConfirmation([FromBody] SendConfirmationRequest request)
    {
        var user = (await _userManager.GetUserAsync(User))!;
        return user.EmailConfirmed || await SendConfirmationAsync(user, request.Teaching)
            ? NoContent()
            : StatusCode(StatusCodes.Status503ServiceUnavailable);
    }

    /// <summary>
    /// Only for whoever is logged in to that same account. Otherwise someone could sign up with another person's
    /// address and have that person confirm it for them, with one click on our email.
    /// </summary>
    [Authorize]
    [HttpPost("confirm")]
    public async Task<IActionResult> Confirm([FromBody] ConfirmRequest request)
    {
        var user = (await _userManager.GetUserAsync(User))!;
        var link = _tokenService.ReadEmailToken(request.Token, EmailPurpose.Confirm);
        if (link?.FindFirstValue(ClaimTypes.NameIdentifier) != user.Id || !_tokenService.IsCurrent(link, user))
        {
            return BadRequest(new { errors = new[] { "This link doesn't work for the account you're logged in to, or it's too old." } });
        }

        user.EmailConfirmed = true;
        await _userManager.UpdateAsync(user);
        return NoContent();
    }

    /// <summary>Answers the same whether or not the address has an account.</summary>
    [HttpPost("forgot")]
    public async Task<IActionResult> Forgot([FromBody] ForgotRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user is not null)
        {
            await SendLinkAsync(user, EmailPurpose.Reset, TimeSpan.FromHours(1), request.Teaching, "reset", link =>
                new Email(user.Email!, "Choose a new password for Edlumio", $"""
                    Someone asked for a new password for your Edlumio account.

                    Choose it here: {link}

                    The link works once, for one hour. If it wasn't you, ignore this email and nothing changes.
                    """));
        }
        return NoContent();
    }

    /// <summary>Sets the password and logs in. Every earlier login of the account ends.</summary>
    [HttpPost("reset")]
    public async Task<IActionResult> Reset([FromBody] ResetRequest request)
    {
        var link = _tokenService.ReadEmailToken(request.Token, EmailPurpose.Reset);
        var user = link is null ? null : await _userManager.FindByIdAsync(link.FindFirstValue(ClaimTypes.NameIdentifier) ?? "");
        if (user is null || !_tokenService.IsCurrent(link!, user))
        {
            return BadRequest(new { errors = new[] { "This link has been used already, or it's too old. Ask for a new one." } });
        }

        // The link was in their inbox, so this proves the address too.
        user.EmailConfirmed = true;
        user.LockoutEnd = null;
        user.AccessFailedCount = 0;
        var result = await _userManager.ResetPasswordAsync(user, await _userManager.GeneratePasswordResetTokenAsync(user), request.Password);
        if (!result.Succeeded)
        {
            return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
        }

        _logger.LogInformation("{UserId} chose a new password", user.Id);
        return await LoggedInAsync(user);
    }

    private Task<bool> SendConfirmationAsync(ApplicationUser user, bool teaching) =>
        SendLinkAsync(user, EmailPurpose.Confirm, TimeSpan.FromDays(3), teaching, "confirm", link =>
            new Email(user.Email!, "Confirm your email for Edlumio", $"""
                Welcome to Edlumio. Confirm that this is your email address:

                {link}

                Open the link in the browser where you're logged in. It works for 3 days.
                If you didn't make an account, ignore this email.
                """));

    /// <summary>False when the email couldn't be sent.</summary>
    private async Task<bool> SendLinkAsync(ApplicationUser user, string purpose, TimeSpan lifetime, bool teaching, string page, Func<string, Email> write)
    {
        // One a minute, so that nobody can fill someone's inbox.
        var key = $"email:{purpose}:{user.Id}";
        if (await _cache.GetAsync<bool>(key))
        {
            return true;
        }
        await _cache.SetAsync(key, true, TimeSpan.FromMinutes(1));

        var site = _configuration[teaching ? "InstructorSiteUrl" : "StudentSiteUrl"];
        var sent = await _email.SendAsync(write($"{site}/{page}?token={_tokenService.CreateEmailToken(user, purpose, lifetime)}"));
        if (sent.Count == 0)
        {
            await _cache.RemoveAsync(key);
        }
        return sent.Count > 0;
    }

    [HttpGet("google")]
    public IActionResult GoogleSettings() =>
        _google.ClientId is { } clientId ? Ok(new { clientId }) : NotFound();

    [HttpPost("google")]
    public async Task<IActionResult> Google([FromBody] GoogleRequest request, CancellationToken cancellationToken)
    {
        if (_google.ClientId is null)
        {
            return NotFound();
        }

        var profile = await _google.GetProfileAsync(request.Code, request.RedirectUri, request.Nonce, cancellationToken);
        if (profile is null)
        {
            return Unauthorized(new { message = "Google sign-in failed." });
        }

        return await SignInExternalAsync("Google", profile);
    }

    [HttpGet("apple")]
    public IActionResult AppleSettings() =>
        _apple.ClientId is { } clientId ? Ok(new { clientId }) : NotFound();

    [HttpPost("apple")]
    public async Task<IActionResult> Apple([FromBody] AppleRequest request, CancellationToken cancellationToken)
    {
        if (_apple.ClientId is null)
        {
            return NotFound();
        }

        var profile = await _apple.GetProfileAsync(request.Code, request.RedirectUri, request.Nonce, cancellationToken);
        if (profile is null)
        {
            return Unauthorized(new { message = "Apple sign-in failed." });
        }

        return await SignInExternalAsync("Apple", profile with { Name = request.Name });
    }

    private async Task<IActionResult> SignInExternalAsync(string provider, ExternalProfile profile)
    {
        var user = await _userManager.FindByLoginAsync(provider, profile.Subject);
        if (user is null)
        {
            user = await _userManager.FindByEmailAsync(profile.Email);
            IdentityResult result;
            if (user is null)
            {
                user = new ApplicationUser
                {
                    UserName = profile.Email,
                    Email = profile.Email,
                    EmailConfirmed = true,
                    FullName = !string.IsNullOrWhiteSpace(profile.Name) ? profile.Name.Trim()
                        // A hidden Apple address starts with random characters, which make no sense as a name.
                        : profile.Email.EndsWith("@privaterelay.appleid.com", StringComparison.OrdinalIgnoreCase) ? "Student"
                        : profile.Email.Split('@')[0]
                };
                result = await _userManager.CreateAsync(user);
            }
            else if (!user.EmailConfirmed)
            {
                // Nobody proved they own this email at sign-up, so the password may be a stranger's. The provider has
                // now proved who owns it, so that password must stop working before the account is linked.
                user.EmailConfirmed = true;
                result = await _userManager.RemovePasswordAsync(user);
            }
            else
            {
                result = IdentityResult.Success;
            }

            if (result.Succeeded)
            {
                result = await _userManager.AddLoginAsync(user, new UserLoginInfo(provider, profile.Subject, provider));
            }
            if (!result.Succeeded)
            {
                return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
            }
        }

        return await LoggedInAsync(user);
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId))
        {
            return Unauthorized();
        }

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
        {
            return NotFound();
        }

        var roles = await _userManager.GetRolesAsync(user);
        return Ok(new { user.Id, user.Email, user.FullName, roles, user.EmailConfirmed, isReviewer = Reviewers.Includes(user, _configuration) });
    }
}
