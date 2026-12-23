using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Configuration;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Services;

public interface ICloudflareD1Service
{
    bool IsConfigured { get; }
    Task<JsonDocument> QueryAsync(string sql, object[]? parameters = null, CancellationToken cancellationToken = default);
}

public sealed class CloudflareD1Service : ICloudflareD1Service
{
    private readonly HttpClient _httpClient;
    private readonly CloudflareD1Options _options;

    public CloudflareD1Service(HttpClient httpClient, IOptions<CloudflareD1Options> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public bool IsConfigured => _options.IsConfigured;

    public async Task<JsonDocument> QueryAsync(
        string sql,
        object[]? parameters = null,
        CancellationToken cancellationToken = default)
    {
        if (!_options.IsConfigured)
        {
            throw new InvalidOperationException(
                "Cloudflare D1 is not configured. Set CloudflareD1__AccountId, CloudflareD1__DatabaseId, and CloudflareD1__ApiToken.");
        }

        var url = $"{_options.BaseUrl.TrimEnd('/')}/accounts/{_options.AccountId}/d1/database/{_options.DatabaseId}/query";
        using var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiToken);
        request.Content = JsonContent.Create(new
        {
            sql,
            @params = parameters ?? Array.Empty<object>()
        });

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        return await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
    }
}
