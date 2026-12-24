using Microsoft.EntityFrameworkCore;
using AlphaDucation.Api.Data;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class ClassTests : ApiTest
{
    [Fact]
    public async Task Invited_student_joins_and_sees_only_the_courses_of_the_class()
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");
        var given = await Id(await ada.PostAsJsonAsync("/api/courses", new { title = "Given", description = "x" }));
        var kept = await Id(await ada.PostAsJsonAsync("/api/courses", new { title = "Kept back", description = "x" }));
        var classroom = $"/api/classes/{await Id(await ada.PostAsJsonAsync("/api/classes", new { name = "Monday group" }))}";
        await Succeeds(ada.PutAsJsonAsync(classroom, new { name = "Monday group", courseIds = new[] { given } }));

        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PostAsJsonAsync($"{classroom}/invites", new { emails = new[] { "nope" } })).StatusCode);
        await Succeeds(ada.PostAsJsonAsync($"{classroom}/invites", new { emails = new[] { "Sam@example.com", "sam@example.com " } }));
        var invite = (await Invites(ada, classroom)).Single();
        Assert.False(invite.GetProperty("emailed").GetBoolean());
        var join = $"/api/learning/invites/{invite.GetProperty("link").GetString()!.Split('/').Last()}";

        var sam = app.CreateClient();
        Assert.Equal("Monday group", (await sam.GetFromJsonAsync<JsonElement>(join)).GetProperty("className").GetString());
        Assert.Equal(HttpStatusCode.Unauthorized, (await sam.PostAsync($"{join}/accept", null)).StatusCode);
        await Register(sam, "other-address@example.com");
        Assert.Equal(HttpStatusCode.NotFound, (await sam.GetAsync($"/api/learning/courses/{given}")).StatusCode);

        Assert.Equal(HttpStatusCode.Conflict, (await ada.PostAsync($"{join}/accept", null)).StatusCode);
        await Succeeds(sam.PostAsync($"{join}/accept", null));
        await Succeeds(sam.PostAsync($"{join}/accept", null));
        var stranger = app.CreateClient();
        await Register(stranger, "stranger@example.com");
        Assert.Equal(HttpStatusCode.Conflict, (await stranger.PostAsync($"{join}/accept", null)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await sam.GetAsync($"/api/learning/courses/{given}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await sam.GetAsync($"/api/learning/courses/{kept}")).StatusCode);
        Assert.Equal(1, (await sam.GetFromJsonAsync<JsonElement>("/api/learning/classes")).GetArrayLength());
        Assert.Equal(0, (await stranger.GetFromJsonAsync<JsonElement>("/api/learning/classes")).GetArrayLength());

        await Succeeds(ada.DeleteAsync($"{classroom}/invites/{invite.GetProperty("id").GetString()}"));
        Assert.Equal(HttpStatusCode.NotFound, (await sam.GetAsync($"/api/learning/courses/{given}")).StatusCode);
    }

    [Fact]
    public async Task Instructor_cannot_reach_another_instructors_class_or_give_away_their_course()
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");
        var course = await Id(await ada.PostAsJsonAsync("/api/courses", new { title = "Ada's", description = "x" }));
        var classroom = $"/api/classes/{await Id(await ada.PostAsJsonAsync("/api/classes", new { name = "Ada's class" }))}";
        await Succeeds(ada.PostAsJsonAsync($"{classroom}/invites", new { emails = new[] { "sam@example.com" } }));
        var invite = (await Invites(ada, classroom)).Single().GetProperty("id").GetString();

        var bob = await Instructor(app, "bob@example.com");
        foreach (var attempt in new[]
        {
            bob.GetAsync(classroom), bob.DeleteAsync(classroom), bob.DeleteAsync($"{classroom}/invites/{invite}"),
            bob.PutAsJsonAsync(classroom, new { name = "x", courseIds = Array.Empty<string>() }),
            bob.PostAsJsonAsync($"{classroom}/invites", new { emails = new[] { "bob@example.com" } })
        })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await attempt).StatusCode);
        }

        var own = $"/api/classes/{await Id(await bob.PostAsJsonAsync("/api/classes", new { name = "Bob's class" }))}";
        await Succeeds(bob.PutAsJsonAsync(own, new { name = "Bob's class", courseIds = new[] { course } }));
        Assert.Equal(0, (await bob.GetFromJsonAsync<JsonElement>(own)).GetProperty("courseIds").GetArrayLength());
    }

    [Fact]
    public async Task Invites_are_emailed_once_and_stop_at_the_daily_limit()
    {
        var email = new FakeEmail { Fails = true };
        await using var app = CreateApp(email.Use);
        var ada = await Instructor(app, "ada@example.com");
        var classroom = $"/api/classes/{await Id(await ada.PostAsJsonAsync("/api/classes", new { name = "Big class" }))}";
        Task Invite(int from) => Succeeds(ada.PostAsJsonAsync($"{classroom}/invites",
            new { emails = Enumerable.Range(from, 50).Select(n => $"student{n}@example.com") }));

        await Invite(0);
        Assert.Equal(0, await Emailed());
        email.Fails = false;
        await Invite(0);
        await Invite(0);
        Assert.Equal(50, email.Sent.Count(e => e.Text.Contains("/join/")));
        await Invite(40);
        await Invite(90);
        Assert.Equal(100, email.Sent.Count(e => e.Text.Contains("/join/")));
        Assert.Equal(100, await Emailed());

        // Someone who hasn't confirmed their own address can't make us write to others.
        var bob = await Instructor(app, "bob@example.com");
        await using (var scope = app.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users.Where(u => u.Email == "bob@example.com")
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.EmailConfirmed, false));
        }
        var other = $"/api/classes/{await Id(await bob.PostAsJsonAsync("/api/classes", new { name = "x" }))}";
        await Succeeds(bob.PostAsJsonAsync($"{other}/invites", new { emails = new[] { "victim@example.com" } }));
        Assert.DoesNotContain(email.Sent, e => e.To == "victim@example.com");

        async Task<int> Emailed() => (await Invites(ada, classroom)).Count(invite => invite.GetProperty("emailed").GetBoolean());
    }

    private static async Task<List<JsonElement>> Invites(HttpClient client, string classroom) =>
        (await client.GetFromJsonAsync<JsonElement>(classroom)).GetProperty("invites").EnumerateArray().ToList();
}
