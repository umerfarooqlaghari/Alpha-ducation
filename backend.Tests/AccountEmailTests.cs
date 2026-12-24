using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class AccountEmailTests : ApiTest
{
    private static async Task<bool> Confirmed(HttpClient client) =>
        (await client.GetFromJsonAsync<JsonElement>("/api/auth/me")).GetProperty("emailConfirmed").GetBoolean();

    private static Task<HttpResponseMessage> Reset(HttpClient client, string token, string password = "NewPassw0rd") =>
        client.PostAsJsonAsync("/api/auth/reset", new { token, password });

    [Fact]
    public async Task Signing_up_sends_a_link_that_confirms_only_the_account_it_was_for()
    {
        var email = new FakeEmail();
        await using var app = CreateApp(email.Use);
        var ada = app.CreateClient();
        await Register(ada, "ada@example.com");
        var token = email.Token("confirm");
        Assert.False(await Confirmed(ada));

        // The real owner of an address that a stranger used isn't logged in to that account, so a click does nothing.
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.CreateClient().PostAsJsonAsync("/api/auth/confirm", new { token })).StatusCode);
        var bob = app.CreateClient();
        await Register(bob, "bob@example.com");
        Assert.Equal(HttpStatusCode.BadRequest, (await bob.PostAsJsonAsync("/api/auth/confirm", new { token })).StatusCode);

        await Succeeds(ada.PostAsJsonAsync("/api/auth/confirm", new { token }));
        Assert.True(await Confirmed(ada));
        Assert.False(await Confirmed(bob));
    }

    [Fact]
    public async Task A_reset_link_works_once_and_ends_earlier_logins()
    {
        var email = new FakeEmail();
        await using var app = CreateApp(email.Use);
        var before = app.CreateClient();
        await Register(before, "ada@example.com");
        await Succeeds(app.CreateClient().PostAsJsonAsync("/api/auth/forgot", new { email = "ada@example.com" }));
        var token = email.Token("reset");
        var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.BadRequest, (await Reset(client, token, "weak")).StatusCode);
        await UseToken(client, await Reset(client, token));

        Assert.True(await Confirmed(client));
        Assert.Equal(HttpStatusCode.Unauthorized, (await before.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Reset(client, token, "An0therPassword")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login", new { email = "ada@example.com", password = "Passw0rd1" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/auth/login", new { email = "ada@example.com", password = "NewPassw0rd" })).StatusCode);
    }

    [Fact]
    public async Task Links_from_emails_are_only_good_for_what_they_are_for()
    {
        var email = new FakeEmail();
        await using var app = CreateApp(email.Use);
        var ada = app.CreateClient();
        await Register(ada, "ada@example.com");
        await ada.PostAsJsonAsync("/api/auth/forgot", new { email = "ada@example.com" });
        var (confirm, reset, login) = (email.Token("confirm"), email.Token("reset"), ada.DefaultRequestHeaders.Authorization!.Parameter!);

        Assert.Equal(HttpStatusCode.BadRequest, (await Reset(ada, confirm)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Reset(ada, login)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Reset(ada, "nonsense")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PostAsJsonAsync("/api/auth/confirm", new { token = reset })).StatusCode);
        foreach (var token in new[] { confirm, reset })
        {
            var client = app.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
        }
    }

    [Fact]
    public async Task Forgot_tells_nothing_about_who_has_an_account_and_sends_one_email_a_minute()
    {
        var email = new FakeEmail();
        await using var app = CreateApp(email.Use);
        var client = app.CreateClient();
        await Register(client, "ada@example.com");

        await Succeeds(client.PostAsJsonAsync("/api/auth/forgot", new { email = "nobody@example.com" }));
        await Succeeds(client.PostAsJsonAsync("/api/auth/forgot", new { email = "ada@example.com", teaching = true }));
        await Succeeds(client.PostAsJsonAsync("/api/auth/forgot", new { email = "ada@example.com" }));

        var sent = Assert.Single(email.Sent, e => e.Text.Contains("/reset?"));
        Assert.Equal("ada@example.com", sent.To);
        Assert.Contains("http://localhost:3002/reset?", sent.Text);
    }

    [Fact]
    public async Task Signing_up_works_while_email_is_down()
    {
        var email = new FakeEmail { Fails = true };
        await using var app = CreateApp(email.Use);
        var client = app.CreateClient();
        await Register(client, "ada@example.com");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.PostAsJsonAsync("/api/auth/send-confirmation", new { teaching = false })).StatusCode);

        email.Fails = false;
        await Succeeds(client.PostAsJsonAsync("/api/auth/send-confirmation", new { teaching = false }));
        Assert.Single(email.Sent);
    }
}
