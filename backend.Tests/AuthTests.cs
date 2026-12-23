using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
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

    [Theory]
    [InlineData("")]
    [InlineData("too-short")]
    public async Task App_refuses_to_start_without_a_usable_jwt_key(string key)
    {
        await using var app = CreateApp(key);

        var error = Assert.ThrowsAny<Exception>(() => app.CreateClient());

        Assert.Contains("Jwt__Key", error.Message);
    }

    private WebApplicationFactory<Program> CreateApp(string jwtKey) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseSetting("ConnectionStrings:DefaultConnection", $"{Server};Database={_database}");
            host.UseSetting("Jwt:Key", jwtKey);
            host.UseSetting("UpstashRedis:ConnectionString", "");
        });

    private static async Task ExecuteAsync(string sql)
    {
        await using var connection = new NpgsqlConnection($"{Server};Database=postgres");
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
