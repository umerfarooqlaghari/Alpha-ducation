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

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_options.ExpiryMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
