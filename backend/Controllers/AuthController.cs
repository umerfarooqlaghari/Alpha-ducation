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

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IGoogleSignInService google)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
        _google = google;
    }

    public sealed record RegisterRequest([Required] string Email, [Required] string Password, [Required] string FullName);
    public sealed record LoginRequest([Required] string Email, [Required] string Password);
    public sealed record GoogleRequest([Required] string Code, [Required] string RedirectUri, [Required] string Nonce);

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = request.FullName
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

        const string provider = "Google";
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
                    FullName = profile.Name
                };
                result = await _userManager.CreateAsync(user);
            }
            else if (!user.EmailConfirmed)
            {
                // Nobody proved they own this email at sign-up, so the password may be a stranger's. Google has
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
        return Ok(new { user.Id, user.Email, user.FullName, roles });
    }
}
