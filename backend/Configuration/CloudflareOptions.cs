namespace AlphaDucation.Api.Configuration;

public sealed class CloudflareOptions
{
    public const string SectionName = "Cloudflare";

    public string AccountId { get; set; } = string.Empty;
    public string ApiToken { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://api.cloudflare.com/client/v4";

    public CloudflareD1Options D1 { get; set; } = new();
    public CloudflareR2Options R2 { get; set; } = new();
    public CloudflareQueueOptions Queue { get; set; } = new();

    public bool IsD1Configured =>
        !string.IsNullOrWhiteSpace(AccountId) &&
        !string.IsNullOrWhiteSpace(ApiToken) &&
        !string.IsNullOrWhiteSpace(D1.DatabaseId);

    public bool IsR2Configured =>
        !string.IsNullOrWhiteSpace(AccountId) &&
        !string.IsNullOrWhiteSpace(R2.AccessKeyId) &&
        !string.IsNullOrWhiteSpace(R2.SecretAccessKey) &&
        !string.IsNullOrWhiteSpace(R2.BucketName);

    public bool IsQueueConfigured =>
        !string.IsNullOrWhiteSpace(Queue.ProducerWorkerUrl) ||
        (!string.IsNullOrWhiteSpace(AccountId) &&
         !string.IsNullOrWhiteSpace(ApiToken) &&
         !string.IsNullOrWhiteSpace(Queue.QueueId));

    public string R2Endpoint =>
        string.IsNullOrWhiteSpace(AccountId)
            ? string.Empty
            : $"https://{AccountId}.r2.cloudflarestorage.com";
}

public sealed class CloudflareD1Options
{
    public string DatabaseId { get; set; } = string.Empty;
}

public sealed class CloudflareR2Options
{
    public string AccessKeyId { get; set; } = string.Empty;
    public string SecretAccessKey { get; set; } = string.Empty;
    public string BucketName { get; set; } = string.Empty;
    public string PublicUrl { get; set; } = string.Empty;
}

public sealed class CloudflareQueueOptions
{
    public string QueueId { get; set; } = string.Empty;

    /// <summary>
    /// Optional Cloudflare Worker HTTP producer endpoint for low-latency publishing.
    /// </summary>
    public string ProducerWorkerUrl { get; set; } = string.Empty;
    public string ProducerSecret { get; set; } = string.Empty;
}
