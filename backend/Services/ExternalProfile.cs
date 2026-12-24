using System.IdentityModel.Tokens.Jwt;
using System.Text.Json;

namespace AlphaDucation.Api.Services;

/// <summary>Who Google or Apple says the person is. The email is verified.</summary>
public sealed record ExternalProfile(string Subject, string Email, string? Name)
{
    /// <summary>
    /// Reads the ID token in a token endpoint's answer. Returns null when a check fails. The signature needs no
    /// check because the token comes straight from the provider over HTTPS (OpenID Connect Core, 3.1.3.7).
    /// </summary>
    public static ExternalProfile? FromTokenResponse(JsonElement body, string[] issuers, string clientId, string nonce)
    {
        var token = new JwtSecurityTokenHandler().ReadJwtToken(body.GetProperty("id_token").GetString());
        string? Claim(string type) => token.Claims.FirstOrDefault(claim => claim.Type == type)?.Value;

        var email = Claim("email");
        return token.Audiences.Contains(clientId)
            && issuers.Contains(token.Issuer)
            && token.ValidTo >= DateTime.UtcNow
            && Claim("nonce") == nonce
            && string.Equals(Claim("email_verified"), "true", StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrEmpty(email)
                ? new ExternalProfile(token.Subject, email, Claim("name"))
                : null;
    }
}
