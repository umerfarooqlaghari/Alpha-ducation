using System.Net.Http.Headers;
using System.Net.Http.Json;
using AlphaDucation.Api.Configuration;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Services;

public interface ICloudflareQueueService
{
    bool IsConfigured { get; }
    Task PublishAsync<T>(T message, CancellationToken cancellationToken = default);
}

public sealed class CloudflareQueueService : ICloudflareQueueService
{
    private readonly HttpClient _httpClient;
    private readonly CloudflareOptions _options;

    public CloudflareQueueService(HttpClient httpClient, IOptions<CloudflareOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public bool IsConfigured => _options.IsQueueConfigured;

    public async Task PublishAsync<T>(T message, CancellationToken cancellationToken = default)
    {
        if (!_options.IsQueueConfigured)
        {
            throw new InvalidOperationException(
                "Cloudflare Queue is not configured. Set Cloudflare__Queue__ProducerWorkerUrl or Cloudflare__AccountId, Cloudflare__ApiToken, and Cloudflare__Queue__QueueId.");
        }

        if (!string.IsNullOrWhiteSpace(_options.Queue.ProducerWorkerUrl))
        {
            using var workerRequest = new HttpRequestMessage(HttpMethod.Post, _options.Queue.ProducerWorkerUrl);
            if (!string.IsNullOrWhiteSpace(_options.Queue.ProducerSecret))
            {
                workerRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.Queue.ProducerSecret);
            }

            workerRequest.Content = JsonContent.Create(message);
            using var workerResponse = await _httpClient.SendAsync(workerRequest, cancellationToken);
            workerResponse.EnsureSuccessStatusCode();
            return;
        }

        var url = $"{_options.BaseUrl.TrimEnd('/')}/accounts/{_options.AccountId}/queues/{_options.Queue.QueueId}/messages";
        using var apiRequest = new HttpRequestMessage(HttpMethod.Post, url);
        apiRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiToken);
        apiRequest.Content = JsonContent.Create(new
        {
            body = message,
            content_type = "json"
        });

        using var apiResponse = await _httpClient.SendAsync(apiRequest, cancellationToken);
        apiResponse.EnsureSuccessStatusCode();
    }
}
