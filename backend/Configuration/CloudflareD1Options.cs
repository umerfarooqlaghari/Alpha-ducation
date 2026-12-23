namespace AlphaDucation.Api.Configuration;

public sealed class CloudflareD1Options
{
    public const string SectionName = "CloudflareD1";

    public string AccountId { get; set; } = string.Empty;
    public string DatabaseId { get; set; } = string.Empty;
    public string ApiToken { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://api.cloudflare.com/client/v4";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(AccountId) &&
        !string.IsNullOrWhiteSpace(DatabaseId) &&
        !string.IsNullOrWhiteSpace(ApiToken);
}
