using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using AlphaDucation.Api.Configuration;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Services;

public interface IInviteEmailService
{
    bool IsConfigured { get; }

    /// <summary>Emails each person their own link, in one request of at most 100. Returns false when nothing was sent.</summary>
    Task<bool> SendAsync(string className, string instructorName, IEnumerable<(string Email, string Link)> invites);
}

/// <summary>Sends invites through Resend.</summary>
public sealed class InviteEmailService : IInviteEmailService
{
    private readonly HttpClient _httpClient;
    private readonly ResendOptions _options;
    private readonly ILogger<InviteEmailService> _logger;

    public InviteEmailService(HttpClient httpClient, IOptions<ResendOptions> options, ILogger<InviteEmailService> logger)
    {
        _httpClient = httpClient;
        _httpClient.Timeout = TimeSpan.FromSeconds(10);
        _options = options.Value;
        _logger = logger;
    }

    public bool IsConfigured => _options.IsConfigured;

    /// <summary>Anyone can be an instructor, so a name with a link or a line break in it could turn our email into a scam.</summary>
    public static string SafeName(string name, string otherwise) =>
        Regex.IsMatch(name, @"[\p{C}\p{Zl}\p{Zp}/@]|www\.|\w\.\p{L}{2,}") ? otherwise : name;

    public async Task<bool> SendAsync(string className, string instructorName, IEnumerable<(string Email, string Link)> invites)
    {
        (className, instructorName) = (SafeName(className, "a class"), SafeName(instructorName, "An instructor"));
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails/batch");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);
        // Plain text, and a fixed subject, because the instructor writes the names.
        request.Content = JsonContent.Create(invites.Select(invite => new
        {
            from = _options.From,
            to = invite.Email,
            subject = "You're invited to a class on Edlumio",
            text = $"""
                {instructorName} invited you to the class "{className}" on Edlumio.

                Join the class: {invite.Link}

                The link is only for you. If you don't know {instructorName}, ignore this email.
                """
        }));

        try
        {
            using var response = await _httpClient.SendAsync(request);
            if (response.IsSuccessStatusCode)
            {
                return true;
            }
            _logger.LogWarning("Resend refused the invites: {Status} {Body}", (int)response.StatusCode, await response.Content.ReadAsStringAsync());
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        {
            _logger.LogWarning(error, "Resend could not be reached.");
        }
        return false;
    }
}
