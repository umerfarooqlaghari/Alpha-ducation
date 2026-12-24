using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace AlphaDucation.Api.Tests;

/// <summary>Stands in for the Worker that sends email.</summary>
public sealed class FakeEmail : HttpMessageHandler
{
    public bool Fails { get; set; }
    public List<Email> Sent { get; } = [];

    public void Use(IWebHostBuilder host)
    {
        host.UseSetting("EmailUrl", "http://email.internal/");
        host.ConfigureTestServices(services => services.AddHttpClient<IEmailService, EmailService>().ConfigurePrimaryHttpMessageHandler(() => this));
    }

    /// <summary>The token in the last link to that page.</summary>
    public string Token(string page) =>
        Regex.Match(Sent.Last(e => e.Text.Contains($"/{page}?token=")).Text, @"\?token=(\S+)").Groups[1].Value;

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (Fails)
        {
            return new HttpResponseMessage(HttpStatusCode.InternalServerError);
        }

        var emails = (await request.Content!.ReadFromJsonAsync<List<Email>>(cancellationToken))!;
        Sent.AddRange(emails);
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { sent = emails.Select(e => e.To) }) };
    }
}
