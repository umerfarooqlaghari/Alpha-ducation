namespace AlphaDucation.Api.Configuration;

public sealed class CloudflareQueueOptions
{
    public const string SectionName = "CloudflareQueue";

    public string AccountId { get; set; } = string.Empty;
    public string QueueId { get; set; } = string.Empty;
    public string ApiToken { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://api.cloudflare.com/client/v4";

    /// <summary>
    /// Optional Cloudflare Worker HTTP producer endpoint for low-latency publishing.
    /// </summary>
    public string ProducerWorkerUrl { get; set; } = string.Empty;
    public string ProducerSecret { get; set; } = string.Empty;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(ProducerWorkerUrl) ||
        (!string.IsNullOrWhiteSpace(AccountId) &&
         !string.IsNullOrWhiteSpace(QueueId) &&
         !string.IsNullOrWhiteSpace(ApiToken));
}
