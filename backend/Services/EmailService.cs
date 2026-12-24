using System.Text.RegularExpressions;

namespace AlphaDucation.Api.Services;

public sealed record Email(string To, string Subject, string Text);

public interface IEmailService
{
    /// <summary>Returns the addresses whose email was accepted. The rest can be tried again.</summary>
    Task<IReadOnlyCollection<string>> SendAsync(params IReadOnlyCollection<Email> emails);
}

/// <summary>Sends through Cloudflare Email Service. The API's Worker does it, in backend/src/email.ts, so there is no key here.</summary>
public sealed class EmailService : IEmailService
{
    private readonly HttpClient _httpClient;
    private readonly string? _url;
    private readonly bool _isDevelopment;
    private readonly ILogger<EmailService> _logger;

    public EmailService(HttpClient httpClient, IConfiguration configuration, IHostEnvironment environment, ILogger<EmailService> logger)
    {
        _httpClient = httpClient;
        _httpClient.Timeout = TimeSpan.FromSeconds(30);
        _url = configuration["EmailUrl"];
        _isDevelopment = environment.IsDevelopment();
        _logger = logger;
    }

    private sealed record Answer(List<string> Sent);

    /// <summary>Anyone can be an instructor, so a name with a link or a line break in it could turn our email into a scam.</summary>
    public static string SafeName(string name, string otherwise) =>
        Regex.IsMatch(name, @"[\p{C}\p{Zl}\p{Zp}/@]|www\.|\w\.\p{L}{2,}") ? otherwise : name;

    public async Task<IReadOnlyCollection<string>> SendAsync(params IReadOnlyCollection<Email> emails)
    {
        if (string.IsNullOrEmpty(_url))
        {
            // Nothing sends email on a developer's computer, so the links are shown here.
            foreach (var email in _isDevelopment ? emails : [])
            {
                _logger.LogInformation("Email to {To}: {Text}", email.To, email.Text);
            }
            return [];
        }

        try
        {
            using var response = await _httpClient.PostAsJsonAsync(_url, emails);
            response.EnsureSuccessStatusCode();
            return (await response.Content.ReadFromJsonAsync<Answer>())!.Sent;
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        {
            _logger.LogWarning(error, "Emails can't be sent.");
            return [];
        }
    }
}
