using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace AlphaDucation.Api.Services;

public interface IStripeService
{
    /// <summary>False until the keys are set. Then nothing is for sale.</summary>
    bool IsConfigured { get; }

    /// <summary>Returns null when Stripe can't be reached or refuses. With the same key, the same request counts once.</summary>
    Task<JsonElement?> PostAsync(string path, Dictionary<string, string> fields, string idempotencyKey);
    Task<JsonElement?> GetAsync(string path);

    /// <summary>Checks the signature that Stripe puts on its messages.</summary>
    bool IsFromStripe(string body, string? signature);
}

public sealed class StripeService : IStripeService
{
    /// <summary>Fixed, so that a new version of Stripe's API doesn't change the answers under us.</summary>
    private const string ApiVersion = "2024-06-20";

    private readonly HttpClient _httpClient;
    private readonly string? _secretKey;
    private readonly string? _webhookSecret;
    private readonly ILogger<StripeService> _logger;

    public StripeService(HttpClient httpClient, IConfiguration configuration, ILogger<StripeService> logger)
    {
        _httpClient = httpClient;
        _httpClient.BaseAddress = new Uri("https://api.stripe.com/v1/");
        _httpClient.Timeout = TimeSpan.FromSeconds(20);
        _secretKey = configuration["Stripe:SecretKey"]?.Trim();
        _webhookSecret = configuration["Stripe:WebhookSecret"]?.Trim();
        _logger = logger;
    }

    // Both are needed. Without the webhook, a refund would never close the course.
    public bool IsConfigured => !string.IsNullOrEmpty(_secretKey) && !string.IsNullOrEmpty(_webhookSecret);

    public Task<JsonElement?> PostAsync(string path, Dictionary<string, string> fields, string idempotencyKey)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = new FormUrlEncodedContent(fields) };
        request.Headers.Add("Idempotency-Key", idempotencyKey);
        return SendAsync(request);
    }

    public Task<JsonElement?> GetAsync(string path) => SendAsync(new HttpRequestMessage(HttpMethod.Get, path));

    private async Task<JsonElement?> SendAsync(HttpRequestMessage request)
    {
        using (request)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _secretKey);
            request.Headers.Add("Stripe-Version", ApiVersion);
            try
            {
                using var response = await _httpClient.SendAsync(request);
                var answer = await response.Content.ReadFromJsonAsync<JsonElement>();
                if (response.StatusCode == HttpStatusCode.OK)
                {
                    return answer;
                }
                _logger.LogError("Stripe refused {Path}: {Status} {Error}", request.RequestUri, (int)response.StatusCode, answer.ToString());
            }
            catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
            {
                _logger.LogError(error, "Stripe can't be reached");
            }
            return null;
        }
    }

    public bool IsFromStripe(string body, string? signature)
    {
        if (string.IsNullOrEmpty(_webhookSecret) || string.IsNullOrEmpty(signature))
        {
            return false;
        }
        var parts = signature.Split(',').Select(part => part.Split('=', 2)).Where(part => part.Length == 2).ToList();
        var time = parts.Find(part => part[0] == "t")?[1];
        // An old message could be one that somebody recorded and sends again.
        if (!long.TryParse(time, out var seconds) || Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - seconds) > 300)
        {
            return false;
        }
        var expected = Encoding.ASCII.GetBytes(Sign(_webhookSecret, time, body));
        return parts.Any(part => part[0] == "v1" && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(part[1]), expected));
    }

    public static string Sign(string secret, string time, string body) =>
        Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{time}.{body}")));
}
