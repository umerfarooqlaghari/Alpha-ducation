namespace AlphaDucation.Api.Configuration;

public sealed class AppleOptions
{
    public const string SectionName = "OAuth:Apple";

    public string TeamId { get; set; } = string.Empty;

    /// <summary>The Services ID, not the App ID.</summary>
    public string ClientId { get; set; } = string.Empty;
    public string KeyId { get; set; } = string.Empty;

    /// <summary>The contents of the .p8 file.</summary>
    public string PrivateKey { get; set; } = string.Empty;

    public bool IsConfigured => !new[] { TeamId, ClientId, KeyId, PrivateKey }.Any(string.IsNullOrWhiteSpace);
}
