using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace AlphaDucation.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class InstructorController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ITokenService _tokenService;

    public InstructorController(ApplicationDbContext db, UserManager<ApplicationUser> userManager, ITokenService tokenService)
    {
        _db = db;
        _userManager = userManager;
        _tokenService = tokenService;
    }

    public sealed record ProfileRequest([Required, MaxLength(120)] string Headline, [Required, MaxLength(2000)] string Bio, string? AcceptedTerms);

    [Authorize(Roles = InstructorProfile.Role)]
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile()
    {
        var profile = await _db.InstructorProfiles.FindAsync(User.FindFirstValue(ClaimTypes.NameIdentifier));
        return profile is null ? NotFound() : Ok(new { profile.Headline, profile.Bio, AcceptedTerms = profile.TermsVersion == InstructorTerms.Version });
    }

    /// <summary>Saves the profile. The first save makes the person an instructor, so the answer carries a token with that role.</summary>
    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile([FromBody] ProfileRequest request)
    {
        var user = await _userManager.FindByIdAsync(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (user is null)
        {
            return Unauthorized();
        }

        var profile = await _db.InstructorProfiles.FindAsync(user.Id);
        if (profile is null)
        {
            profile = new InstructorProfile { UserId = user.Id };
            _db.InstructorProfiles.Add(profile);
        }
        var isInstructor = await _userManager.IsInRoleAsync(user, InstructorProfile.Role);
        if (!profile.AcceptTerms(request.AcceptedTerms) && !isInstructor)
        {
            return BadRequest(new { errors = new[] { "Accept the instructor terms to start teaching." } });
        }

        profile.Headline = request.Headline.Trim();
        profile.Bio = request.Bio.Trim();

        if (isInstructor)
        {
            await _db.SaveChangesAsync();
        }
        else
        {
            // Saves the profile and the role together, because the user manager shares this database context.
            var result = await _userManager.AddToRoleAsync(user, InstructorProfile.Role);
            if (!result.Succeeded)
            {
                return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
            }
        }

        return Ok(new { token = _tokenService.CreateToken(user, await _userManager.GetRolesAsync(user)) });
    }
}
