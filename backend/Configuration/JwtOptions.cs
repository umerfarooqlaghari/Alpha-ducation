namespace AlphaDucation.Api.Configuration;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = "AlphaDucation.Api";
    public string Audience { get; set; } = "AlphaDucation.Clients";
    public int ExpiryMinutes { get; set; } = 60;
}
