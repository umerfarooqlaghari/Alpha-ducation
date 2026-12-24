using System.IdentityModel.Tokens.Jwt;
using System.Text.Json;
using AlphaDucation.Api.Configuration;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Services;

public sealed record GoogleProfile(string Subject, string Email, string Name);

public interface IGoogleSignInService
{
    /// <summary>The public client ID, or null when Google sign-in is not configured.</summary>
    string? ClientId { get; }

    /// <summary>Exchanges a sign-in code for the person's profile. Returns null when Google or the checks reject it.</summary>
    Task<GoogleProfile?> GetProfileAsync(string code, string redirectUri, string nonce, CancellationToken cancellationToken = default);
}

public sealed class GoogleSignInService : IGoogleSignInService
{
    private readonly HttpClient _httpClient;
    private readonly GoogleOptions _options;
    private readonly ILogger<GoogleSignInService> _logger;

    public GoogleSignInService(HttpClient httpClient, IOptions<GoogleOptions> options, ILogger<GoogleSignInService> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public string? ClientId => _options.IsConfigured ? _options.ClientId : null;

    public async Task<GoogleProfile?> GetProfileAsync(string code, string redirectUri, string nonce, CancellationToken cancellationToken = default)
    {
        using var response = await _httpClient.PostAsync("https://oauth2.googleapis.com/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["code"] = code,
            ["client_id"] = _options.ClientId,
            ["client_secret"] = _options.ClientSecret,
            ["redirect_uri"] = redirectUri,
            ["grant_type"] = "authorization_code"
        }), cancellationToken);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogWarning("Google rejected a sign-in code: {Error}", body.TryGetProperty("error", out var error) ? error.ToString() : response.StatusCode);
            return null;
        }

        // The signature needs no check because the token comes straight from Google over HTTPS:
        // https://developers.google.com/identity/openid-connect/openid-connect#obtainuserinfo
        var token = new JwtSecurityTokenHandler().ReadJwtToken(body.GetProperty("id_token").GetString());
        string? Claim(string type) => token.Claims.FirstOrDefault(claim => claim.Type == type)?.Value;

        var email = Claim("email");
        if (!token.Audiences.Contains(_options.ClientId)
            || token.Issuer is not ("https://accounts.google.com" or "accounts.google.com")
            || token.ValidTo < DateTime.UtcNow
            || Claim("nonce") != nonce
            || !string.Equals(Claim("email_verified"), "true", StringComparison.OrdinalIgnoreCase)
            || string.IsNullOrEmpty(email))
        {
            _logger.LogWarning("A Google ID token failed its checks.");
            return null;
        }

        return new GoogleProfile(token.Subject, email, Claim("name") ?? email.Split('@')[0]);
    }
}
