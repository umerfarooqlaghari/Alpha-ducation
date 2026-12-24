using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using AlphaDucation.Api.Configuration;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace AlphaDucation.Api.Services;

public interface IAppleSignInService
{
    /// <summary>The public client ID, or null when Apple sign-in is not configured.</summary>
    string? ClientId { get; }

    /// <summary>Exchanges a sign-in code for the person's profile. Returns null when Apple or the checks reject it.</summary>
    Task<ExternalProfile?> GetProfileAsync(string code, string redirectUri, string nonce, CancellationToken cancellationToken = default);
}

public sealed class AppleSignInService : IAppleSignInService
{
    private const string Issuer = "https://appleid.apple.com";

    private readonly HttpClient _httpClient;
    private readonly AppleOptions _options;
    private readonly ILogger<AppleSignInService> _logger;

    public AppleSignInService(HttpClient httpClient, IOptions<AppleOptions> options, ILogger<AppleSignInService> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public string? ClientId => _options.IsConfigured ? _options.ClientId : null;

    public async Task<ExternalProfile?> GetProfileAsync(string code, string redirectUri, string nonce, CancellationToken cancellationToken = default)
    {
        using var response = await _httpClient.PostAsync($"{Issuer}/auth/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["code"] = code,
            ["client_id"] = _options.ClientId,
            ["client_secret"] = CreateClientSecret(),
            ["redirect_uri"] = redirectUri,
            ["grant_type"] = "authorization_code"
        }), cancellationToken);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogWarning("Apple rejected a sign-in code: {Error}", body.TryGetProperty("error", out var error) ? error.ToString() : response.StatusCode);
            return null;
        }

        var profile = ExternalProfile.FromTokenResponse(body, [Issuer], _options.ClientId, nonce);
        if (profile is null)
        {
            _logger.LogWarning("An Apple ID token failed its checks.");
        }
        return profile;
    }

    /// <summary>Apple has no fixed client secret: each request carries a short-lived token signed with the .p8 key.</summary>
    private string CreateClientSecret()
    {
        // Line breaks often get lost or escaped when a key is pasted into a secret, so keep only the base64.
        var key = Regex.Replace(_options.PrivateKey, @"-----[^-]+-----|\\n|\s", "");
        using var ecdsa = ECDsa.Create();
        ecdsa.ImportPkcs8PrivateKey(Convert.FromBase64String(key), out _);

        var credentials = new SigningCredentials(new ECDsaSecurityKey(ecdsa) { KeyId = _options.KeyId }, SecurityAlgorithms.EcdsaSha256)
        {
            // The default cache would keep using this key object after it is disposed.
            CryptoProviderFactory = new CryptoProviderFactory { CacheSignatureProviders = false }
        };
        var now = DateTime.UtcNow;
        return new JwtSecurityTokenHandler().CreateEncodedJwt(
            _options.TeamId, Issuer, new ClaimsIdentity([new Claim("sub", _options.ClientId)]), now, now.AddMinutes(5), now, credentials);
    }
}
