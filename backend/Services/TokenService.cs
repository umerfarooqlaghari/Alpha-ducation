using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using AlphaDucation.Api.Configuration;
using AlphaDucation.Api.Models;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace AlphaDucation.Api.Services;

public interface ITokenService
{
    string CreateToken(ApplicationUser user, IEnumerable<string> roles);

    /// <summary>False once the account's password was changed or removed after the token was made.</summary>
    bool IsCurrent(ClaimsPrincipal token, ApplicationUser user);

    /// <summary>For a link in an email. It proves that someone can read the user's inbox, and nothing else.</summary>
    string CreateEmailToken(ApplicationUser user, string purpose, TimeSpan lifetime);

    /// <summary>What the token says, or null when it's for something else, expired or not ours. Check IsCurrent too.</summary>
    ClaimsPrincipal? ReadEmailToken(string token, string purpose);
}

public static class EmailPurpose
{
    public const string Confirm = "confirm-email";
    public const string Reset = "reset-password";
}

public sealed class TokenService : ITokenService
{
    private const string StampClaim = "stamp";

    private readonly JwtOptions _options;

    public TokenService(IOptions<JwtOptions> options)
    {
        _options = options.Value;
    }

    // Identity changes the stamp itself when a password changes. Hashed, because the holder of a token can read it.
    private static string StampOf(ApplicationUser user) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(user.SecurityStamp ?? "")))[..32];

    public bool IsCurrent(ClaimsPrincipal token, ApplicationUser user) => token.FindFirstValue(StampClaim) == StampOf(user);

    public string CreateToken(ApplicationUser user, IEnumerable<string> roles)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.FullName),
            new(StampClaim, StampOf(user))
        };

        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));

        return Write(_options.Audience, claims, TimeSpan.FromMinutes(_options.ExpiryMinutes));
    }

    // The purpose is the audience, so neither kind of link works as a login or as the other kind. The stamp makes a
    // reset link work once, because the reset itself changes it.
    public string CreateEmailToken(ApplicationUser user, string purpose, TimeSpan lifetime) =>
        Write(purpose, [new(ClaimTypes.NameIdentifier, user.Id), new(StampClaim, StampOf(user))], lifetime);

    public ClaimsPrincipal? ReadEmailToken(string token, string purpose)
    {
        try
        {
            return new JwtSecurityTokenHandler().ValidateToken(token, new TokenValidationParameters
            {
                ValidIssuer = _options.Issuer,
                ValidAudience = purpose,
                IssuerSigningKey = SigningKey,
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                ClockSkew = TimeSpan.Zero
            }, out _);
        }
        catch (Exception error) when (error is SecurityTokenException or ArgumentException)
        {
            return null;
        }
    }

    private SymmetricSecurityKey SigningKey => new(Encoding.UTF8.GetBytes(_options.Key));

    private string Write(string audience, IEnumerable<Claim> claims, TimeSpan lifetime) =>
        new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.Add(lifetime),
            signingCredentials: new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256)));
}
