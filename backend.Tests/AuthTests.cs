using AlphaDucation.Api.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class AuthTests : ApiTest
{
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

        var stranger = app.CreateClient();
        await UseToken(stranger, await stranger.PostAsJsonAsync("/api/auth/login", credentials));
        Assert.Equal(HttpStatusCode.OK, (await stranger.GetAsync("/api/auth/me")).StatusCode);

        var google = await GoogleSignIn(client);

        // Logins from before the owner proved that it's their address end at once, not when they expire.
        Assert.Equal(HttpStatusCode.Unauthorized, (await stranger.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(await UserId(register), await UserId(google));
        var login = await client.PostAsJsonAsync("/api/auth/login", credentials);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    [Fact]
    public async Task Refuses_input_that_is_far_too_long()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars");
        var client = app.CreateClient();

        var response = await client.PostAsJsonAsync("/api/auth/register", new { email = "a@example.com", password = "Passw0rd1", fullName = new string('x', 201) });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("Web apps, Monday 6 p.m.", true)]
    [InlineData("Dr. Sara O'Neil", true)]
    [InlineData("ویب ڈویلپمنٹ", true)]
    [InlineData("Your account is locked: evil.example/login", false)]
    [InlineData("Visit www.evil", false)]
    [InlineData("Class\nClick here", false)]
    [InlineData("write to me@evil", false)]
    public void Names_in_invite_emails_carry_no_links(string name, bool shown) =>
        Assert.Equal(shown ? name : "a class", InviteEmailService.SafeName(name, "a class"));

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

    [Fact]
    public async Task Apple_sign_in_keeps_the_name_that_only_the_first_visit_brings()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", apple: new FakeApple());
        var client = app.CreateClient();

        var first = await AppleSignIn(client, "Ada Lovelace");
        var second = await AppleSignIn(client, null);

        var user = (await second.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("user");
        Assert.Equal(await UserId(first), user.GetProperty("id").GetString());
        Assert.Equal("Ada Lovelace", user.GetProperty("fullName").GetString());
    }

    [Theory]
    [InlineData("x7k2m9@privaterelay.appleid.com", "Student")]
    [InlineData("ada@example.com", "ada")]
    public async Task Apple_sign_in_without_a_name_uses_a_sensible_one(string email, string expected)
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", apple: new FakeApple { Email = email });

        var response = await AppleSignIn(app.CreateClient(), null);

        var user = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("user");
        Assert.Equal(expected, user.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task Google_and_Apple_with_one_email_share_an_account()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", new FakeGoogle(), new FakeApple());
        var client = app.CreateClient();

        Assert.Equal(await UserId(await GoogleSignIn(client)), await UserId(await AppleSignIn(client, null)));
    }

    [Fact]
    public async Task Apple_sign_in_refuses_a_bad_nonce_and_is_off_until_configured()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars", apple: new FakeApple { Nonce = "another" });
        Assert.Equal(HttpStatusCode.Unauthorized, (await AppleSignIn(app.CreateClient(), null)).StatusCode);

        await using var off = CreateApp("test-only-key-that-is-at-least-32-chars");
        Assert.Equal(HttpStatusCode.NotFound, (await off.CreateClient().GetAsync("/api/auth/apple")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await AppleSignIn(off.CreateClient(), null)).StatusCode);
    }

    private static Task<HttpResponseMessage> AppleSignIn(HttpClient client, string? name) =>
        client.PostAsJsonAsync("/api/auth/apple", new { code = "code", redirectUri = "http://localhost/callback", nonce = "nonce", name });

    /// <summary>Stands in for Apple's token endpoint, and checks the signed client secret as Apple would.</summary>
    private sealed class FakeApple : HttpMessageHandler
    {
        private readonly ECDsa _key = ECDsa.Create(ECCurve.NamedCurves.nistP256);

        public string Email { get; init; } = "student@example.com";
        public string Nonce { get; init; } = "nonce";

        // One line with escaped breaks, the way a key often ends up in a secret.
        public string PrivateKey => _key.ExportPkcs8PrivateKeyPem().Replace("\n", "\\n");

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var form = QueryHelpers.ParseQuery(await request.Content!.ReadAsStringAsync(cancellationToken));
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var claims = handler.ValidateToken(form["client_secret"], new TokenValidationParameters
            {
                ValidIssuer = "test-team",
                ValidAudience = "https://appleid.apple.com",
                IssuerSigningKey = new ECDsaSecurityKey(_key) { KeyId = "test-key" }
            }, out var secret);
            Assert.Equal("test-services-id", claims.FindFirstValue("sub"));
            Assert.Equal("test-key", ((JwtSecurityToken)secret).Header.Kid);
            Assert.NotNull(claims.FindFirstValue("iat"));

            var idToken = handler.WriteToken(new JwtSecurityToken(
                "https://appleid.apple.com", "test-services-id",
                [new Claim("sub", "apple-user-1"), new Claim("email", Email), new Claim("email_verified", "true"), new Claim("nonce", Nonce)],
                expires: DateTime.UtcNow.AddMinutes(5)));
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { id_token = idToken }) };
        }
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

    [Fact]
    public async Task Student_becomes_an_instructor_by_saving_a_profile()
    {
        await using var app = CreateApp("test-only-key-that-is-at-least-32-chars");
        var client = app.CreateClient();
        var profile = new { headline = "Data analyst", bio = "Ten years of Python.", acceptedTerms = InstructorTerms.Version };
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync("/api/instructor/profile", profile)).StatusCode);

        await UseToken(client, await client.PostAsJsonAsync("/api/auth/register", new { email = "student@example.com", password = "Passw0rd1", fullName = "Test Student" }));
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/instructor/profile")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync("/api/instructor/profile", new { headline = " ", bio = "" })).StatusCode);

        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", profile));
        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Data lead", profile.bio }));

        var saved = await client.GetFromJsonAsync<JsonElement>("/api/instructor/profile");
        Assert.Equal("Data lead", saved.GetProperty("headline").GetString());
        var me = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.Equal(["Instructor"], me.GetProperty("roles").EnumerateArray().Select(role => role.GetString()));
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

    private WebApplicationFactory<Program> CreateApp(string jwtKey, HttpMessageHandler? google = null, FakeApple? apple = null) =>
        CreateApp(host =>
        {
            host.UseSetting("Jwt:Key", jwtKey);
            host.UseSetting("OAuth:Google:ClientId", google is null ? "" : "test-client");
            host.UseSetting("OAuth:Google:ClientSecret", google is null ? "" : "test-secret");
            if (google is not null)
            {
                host.ConfigureTestServices(services => services
                    .AddHttpClient<IGoogleSignInService, GoogleSignInService>()
                    .ConfigurePrimaryHttpMessageHandler(() => google));
            }
            host.UseSetting("OAuth:Apple:TeamId", apple is null ? "" : "test-team");
            host.UseSetting("OAuth:Apple:ClientId", apple is null ? "" : "test-services-id");
            host.UseSetting("OAuth:Apple:KeyId", apple is null ? "" : "test-key");
            host.UseSetting("OAuth:Apple:PrivateKey", apple?.PrivateKey ?? "");
            if (apple is not null)
            {
                host.ConfigureTestServices(services => services
                    .AddHttpClient<IAppleSignInService, AppleSignInService>()
                    .ConfigurePrimaryHttpMessageHandler(() => apple));
            }
        });
}
