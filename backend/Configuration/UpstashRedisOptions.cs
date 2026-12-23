namespace AlphaDucation.Api.Configuration;

public sealed class UpstashRedisOptions
{
    public const string SectionName = "UpstashRedis";

    /// <summary>
    /// StackExchange.Redis connection string (e.g., "host:6379,password=...,ssl=True,abortConnect=False").
    /// </summary>
    public string ConnectionString { get; set; } = string.Empty;

    /// <summary>
    /// Optional Upstash Redis REST API endpoint and bearer token.
    /// </summary>
    public string RestUrl { get; set; } = string.Empty;
    public string RestToken { get; set; } = string.Empty;

    public string InstanceName { get; set; } = "AlphaDucation:";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ConnectionString);
}
