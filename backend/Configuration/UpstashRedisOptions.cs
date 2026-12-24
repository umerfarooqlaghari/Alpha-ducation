using StackExchange.Redis;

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

    /// <summary>
    /// Also accepts the "rediss://default:password@host:6379" address that Upstash shows.
    /// A cache must not hold up a page, so calls give up quickly when Redis can't be reached.
    /// </summary>
    public ConfigurationOptions ToConfiguration()
    {
        ConfigurationOptions options;
        if (Uri.TryCreate(ConnectionString.Trim(), UriKind.Absolute, out var uri) && uri.Scheme is "redis" or "rediss")
        {
            options = new ConfigurationOptions
            {
                EndPoints = { { uri.Host, uri.Port > 0 ? uri.Port : 6379 } },
                Password = Uri.UnescapeDataString(uri.UserInfo[(uri.UserInfo.IndexOf(':') + 1)..]),
                // Upstash only answers encrypted connections, whatever the address says.
                Ssl = uri.Scheme == "rediss" || uri.Host.EndsWith(".upstash.io", StringComparison.OrdinalIgnoreCase)
            };
        }
        else
        {
            options = ConfigurationOptions.Parse(ConnectionString);
        }

        options.AbortOnConnectFail = false;
        options.ConnectTimeout = 2000;
        options.AsyncTimeout = 1000;
        options.BacklogPolicy = BacklogPolicy.FailFast;
        return options;
    }
}
