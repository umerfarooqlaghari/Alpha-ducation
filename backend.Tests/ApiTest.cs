using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace AlphaDucation.Api.Tests;

/// <summary>Gives each test its own new, empty database on the test server, dropped afterwards.</summary>
public abstract class ApiTest : IAsyncLifetime
{
    private static readonly string Server = Environment.GetEnvironmentVariable("TEST_POSTGRES")
        ?? "Host=localhost;Port=5432;Username=postgres;Password=postgres";

    private readonly string _database = $"alphaducation_test_{Guid.NewGuid():N}";

    public Task InitializeAsync() => ExecuteAsync($"CREATE DATABASE {_database}");

    public Task DisposeAsync() => ExecuteAsync($"DROP DATABASE {_database} WITH (FORCE)");

    protected string ConnectionString => $"{Server};Database={_database}";

    protected WebApplicationFactory<Program> CreateApp(Action<IWebHostBuilder>? configure = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseSetting("ConnectionStrings:DefaultConnection", $"{Server};Database={_database}");
            host.UseSetting("Jwt:Key", "test-only-key-that-is-at-least-32-chars");
            host.UseSetting("UpstashRedis:ConnectionString", "");
            host.UseSetting("LibraryFolder", "");
            configure?.Invoke(host);
        });

    protected static async Task UseToken(HttpClient client, HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    protected static async Task<HttpClient> Instructor(WebApplicationFactory<Program> app, string email)
    {
        var client = app.CreateClient();
        await Register(client, email);
        await ConfirmEmail(app, email);
        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Teacher", bio = "Bio", acceptedTerms = InstructorTerms.Version }));
        return client;
    }

    /// <summary>What signing in with Google does, or the link in our email.</summary>
    protected static async Task ConfirmEmail(WebApplicationFactory<Program> app, string email)
    {
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users
            .Where(u => u.Email == email)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.EmailConfirmed, true));
    }

    protected static async Task Register(HttpClient client, string email) =>
        await UseToken(client, await client.PostAsJsonAsync("/api/auth/register", new { email, password = "Passw0rd1", fullName = "Test Person" }));

    protected static async Task<string?> Id(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();

    protected static async Task Succeeds(Task<HttpResponseMessage> request) =>
        Assert.Equal(HttpStatusCode.NoContent, (await request).StatusCode);

    private static async Task ExecuteAsync(string sql)
    {
        await using var connection = new NpgsqlConnection($"{Server};Database=postgres");
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
