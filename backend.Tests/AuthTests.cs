using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class AuthTests : IAsyncLifetime
{
    // Each test gets its own new, empty database on this server, dropped afterwards.
    private static readonly string Server = Environment.GetEnvironmentVariable("TEST_POSTGRES")
        ?? "Host=localhost;Port=5432;Username=postgres;Password=postgres";

    private readonly string _database = $"alphaducation_test_{Guid.NewGuid():N}";

    public Task InitializeAsync() => ExecuteAsync($"CREATE DATABASE {_database}");

    public Task DisposeAsync() => ExecuteAsync($"DROP DATABASE {_database} WITH (FORCE)");

    [Fact]
    public async Task User_can_sign_up_then_log_in_on_an_empty_database()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars");
        var client = app.CreateClient();
        const string email = "student@example.com";
        const string password = "Passw0rd1";

        var register = await client.PostAsJsonAsync("/api/auth/register", new { email, password, fullName = "Test Student" });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);

        var wrongPassword = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "Wrong0rd1" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassword.StatusCode);

        var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var me = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.Equal(email, me.GetProperty("email").GetString());
    }

    // The frontend sorts these messages into form fields by the words asserted here (frontend/src/app/actions.ts).
    [Theory]
    [InlineData("", "new@example.com", "Passw0rd1", "FullName")]
    [InlineData("Test Student", "not-an-email", "Passw0rd1", "Email")]
    [InlineData("Test Student", "new@example.com", "weak", "Password")]
    [InlineData("Test Student", "taken@example.com", "Passw0rd1", "Email 'taken@example.com' is already taken")]
    public async Task Rejected_sign_up_says_what_is_wrong(string fullName, string email, string password, string expected)
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars");
        var client = app.CreateClient();
        await client.PostAsJsonAsync("/api/auth/register", new { email = "taken@example.com", password = "Passw0rd1", fullName = "First Student" });

        var response = await client.PostAsJsonAsync("/api/auth/register", new { email, password, fullName });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors");
        var messages = errors.ValueKind == JsonValueKind.Array
            ? errors.EnumerateArray()
            : errors.EnumerateObject().SelectMany(field => field.Value.EnumerateArray());
        Assert.Contains(messages, message => message.GetString()!.Contains(expected));
    }

    [Fact]
    public async Task Google_sign_in_creates_an_account_and_finds_it_again()
    {
        var google = new FakeGoogle();
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", google);
        var client = app.CreateClient();

        var first = await GoogleSignIn(client);
        google.Email = "renamed@example.com";
        var second = await GoogleSignIn(client);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(await UserId(first), await UserId(second));
    }

    [Fact]
    public async Task Google_sign_in_links_by_email_and_ends_the_unproven_password()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", new FakeGoogle());
        var client = app.CreateClient();
        var credentials = new { email = "student@example.com", password = "Passw0rd1", fullName = "Test Student" };
        var register = await client.PostAsJsonAsync("/api/auth/register", credentials);

        var google = await GoogleSignIn(client);

        Assert.Equal(await UserId(register), await UserId(google));
        var login = await client.PostAsJsonAsync("/api/auth/login", credentials);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    [Theory]
    [InlineData("nonce")]
    [InlineData("aud")]
    [InlineData("iss")]
    [InlineData("exp")]
    [InlineData("email_verified")]
    [InlineData("rejected code")]
    public async Task Google_sign_in_refuses_a_bad_answer(string problem)
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", new FakeGoogle { Problem = problem });

        var response = await GoogleSignIn(app.CreateClient());

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Google_sign_in_is_off_until_configured()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars");
        var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/auth/google")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GoogleSignIn(client)).StatusCode);
    }

    private static Task<HttpResponseMessage> GoogleSignIn(HttpClient client) =>
        client.PostAsJsonAsync("/api/auth/google", new { code = "code", redirectUri = "http://localhost/callback", nonce = "nonce" });

    private static async Task<string?> UserId(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("user").GetProperty("id").GetString();

    /// <summary>Stands in for Google's token endpoint.</summary>
    private sealed class FakeGoogle : HttpMessageHandler
    {
        public string Email { get; set; } = "student@example.com";
        public string? Problem { get; init; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (Problem == "rejected code")
            {
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = JsonContent.Create(new { error = "invalid_grant" }) });
            }

            var token = new JwtSecurityToken(
                issuer: Problem == "iss" ? "https://evil.example.com" : "https://accounts.google.com",
                audience: Problem == "aud" ? "another-app" : "test-client",
                claims:
                [
                    new Claim("sub", "google-user-1"),
                    new Claim("email", Email),
                    new Claim("email_verified", Problem == "email_verified" ? "false" : "true", ClaimValueTypes.Boolean),
                    new Claim("name", "Google Student"),
                    new Claim("nonce", Problem == "nonce" ? "another" : "nonce")
                ],
                expires: DateTime.UtcNow.AddMinutes(Problem == "exp" ? -5 : 5));
            var idToken = new JwtSecurityTokenHandler().WriteToken(token);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { id_token = idToken }) });
        }
    }

    [Theory]
    [InlineData("")]
    [InlineData("too-short")]
    public async Task App_refuses_to_start_without_a_usable_jwt_key(string key)
    {
        await using var app = CreateApp(key);

        var error = Assert.ThrowsAny<Exception>(() => app.CreateClient());

        Assert.Contains("Jwt__Key", error.Message);
    }

    private WebApplicationFactory<Program> CreateApp(string jwtKey, HttpMessageHandler? google = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseSetting("ConnectionStrings:DefaultConnection", $"{Server};Database={_database}");
            host.UseSetting("Jwt:Key", jwtKey);
            host.UseSetting("UpstashRedis:ConnectionString", "");
            host.UseSetting("OAuth:Google:ClientId", google is null ? "" : "test-client");
            host.UseSetting("OAuth:Google:ClientSecret", google is null ? "" : "test-secret");
            if (google is not null)
            {
                host.ConfigureTestServices(services => services
                    .AddHttpClient<IGoogleSignInService, GoogleSignInService>()
                    .ConfigurePrimaryHttpMessageHandler(() => google));
            }
        });

    private static async Task ExecuteAsync(string sql)
    {
        await using var connection = new NpgsqlConnection($"{Server};Database=postgres");
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
