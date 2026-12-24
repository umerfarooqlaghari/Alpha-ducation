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
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IGoogleSignInService google,
        IAppleSignInService apple,
        IConfiguration configuration,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
        _google = google;
        _apple = apple;
        _configuration = configuration;
        _logger = logger;
    }

    public sealed record RegisterRequest(
        [Required, MaxLength(256)] string Email,
        [Required, MaxLength(128)] string Password,
        [Required, MaxLength(200)] string FullName);
    public sealed record LoginRequest([Required, MaxLength(256)] string Email, [Required, MaxLength(128)] string Password);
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

        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);

        return Ok(new
        {
            token,
            user = new { user.Id, user.Email, user.FullName, roles }
        });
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

        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);

        return Ok(new
        {
            token,
            user = new { user.Id, user.Email, user.FullName, roles }
        });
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

        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);

        return Ok(new
        {
            token,
            user = new { user.Id, user.Email, user.FullName, roles }
        });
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
        return Ok(new { user.Id, user.Email, user.FullName, roles, isReviewer = Reviewers.Includes(user, _configuration) });
    }
}
