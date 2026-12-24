using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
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

    protected WebApplicationFactory<Program> CreateApp(Action<IWebHostBuilder>? configure = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseSetting("ConnectionStrings:DefaultConnection", $"{Server};Database={_database}");
            host.UseSetting("Jwt:Key", "test-only-key-that-is-at-least-32-chars");
            host.UseSetting("UpstashRedis:ConnectionString", "");
            configure?.Invoke(host);
        });

    protected static async Task UseToken(HttpClient client, HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    private static async Task ExecuteAsync(string sql)
    {
        await using var connection = new NpgsqlConnection($"{Server};Database=postgres");
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
