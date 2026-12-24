using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class ReviewTests : ApiTest
{
    private const string ReviewerEmail = "reviewer@example.com";

    private WebApplicationFactory<Program> CreateReviewedApp() => CreateApp(host => host.UseSetting("ReviewerEmails:0", ReviewerEmail));

    private static async Task<HttpClient> Reviewer(WebApplicationFactory<Program> app)
    {
        var client = app.CreateClient();
        await Register(client, ReviewerEmail);
        // What signing in with Google does.
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Users
            .Where(u => u.Email == ReviewerEmail)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.EmailConfirmed, true));
        return client;
    }

    private static async Task<(string Id, string Lecture)> Course(HttpClient instructor, int priceCents)
    {
        var id = await Id(await instructor.PostAsJsonAsync("/api/courses", new { title = "Python", description = "From zero", category = "Development", priceCents }));
        var lecture = await Id(await instructor.PostAsJsonAsync($"/api/courses/{id}/lectures", new { title = "One", notes = "<b>First</b> text" }));
        return (id!, lecture!);
    }

    private static Task<HttpResponseMessage> Submit(HttpClient instructor, string id) =>
        instructor.PostAsJsonAsync($"/api/courses/{id}/submit", new { });

    private static async Task<HttpResponseMessage> Approve(HttpClient reviewer, string id)
    {
        var course = await reviewer.GetFromJsonAsync<JsonElement>($"/api/review/{id}");
        return await reviewer.PostAsJsonAsync($"/api/review/{id}/approve", new { version = course.GetProperty("version").GetString() });
    }

    private static async Task<JsonElement> Json(HttpClient client, string path) => await client.GetFromJsonAsync<JsonElement>(path);

    [Fact]
    public async Task Nobody_teaches_without_accepting_the_terms()
    {
        await using var app = CreateApp();
        var client = app.CreateClient();
        await Register(client, "ada@example.com");

        foreach (var acceptedTerms in new[] { null, "an older version" })
        {
            var refused = await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Teacher", bio = "Bio", acceptedTerms });
            Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/courses")).StatusCode);

        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Teacher", bio = "Bio", acceptedTerms = InstructorTerms.Version }));
        Assert.True((await Json(client, "/api/instructor/profile")).GetProperty("acceptedTerms").GetBoolean());
        // Later edits don't ask again.
        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Teacher", bio = "New bio" }));
    }

    [Fact]
    public async Task Someone_who_taught_before_the_terms_accepts_them_when_they_submit()
    {
        await using var app = CreateReviewedApp();
        var ada = await Instructor(app, "ada@example.com");
        var (id, _) = await Course(ada, 0);
        await using (var scope = app.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().InstructorProfiles
                .ExecuteUpdateAsync(set => set.SetProperty(p => p.TermsVersion, (string?)null));
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await Submit(ada, id)).StatusCode);
        await Succeeds(ada.PostAsJsonAsync($"/api/courses/{id}/submit", new { acceptedTerms = InstructorTerms.Version }));
    }

    [Fact]
    public async Task A_course_is_public_only_as_it_was_approved()
    {
        await using var app = CreateReviewedApp();
        var ada = await Instructor(app, "ada@example.com");
        var reviewer = await Reviewer(app);
        var visitor = app.CreateClient();
        var (id, lecture) = await Course(ada, 0);

        Assert.Equal(HttpStatusCode.NotFound, (await reviewer.GetAsync($"/api/review/{id}")).StatusCode);
        await Succeeds(Submit(ada, id));
        Assert.Equal("[]", await visitor.GetStringAsync("/api/catalogue"));

        // Nothing changes while someone reads it.
        var edit = new { title = "Changed", description = "x", notes = "x" };
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PutAsJsonAsync($"/api/courses/{id}", edit)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PutAsJsonAsync($"/api/courses/{id}/lectures/{lecture}", edit)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PostAsJsonAsync($"/api/courses/{id}/lectures", edit)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.DeleteAsync($"/api/courses/{id}/lectures/{lecture}")).StatusCode);

        await Succeeds(Approve(reviewer, id));
        var listed = Assert.Single((await Json(visitor, "/api/catalogue")).EnumerateArray());
        Assert.Equal("Test Person", listed.GetProperty("provider").GetString());
        Assert.Equal("Approved", (await Json(ada, $"/api/courses/{id}")).GetProperty("review").GetString());

        // The public keeps the approved copy until the change is approved too.
        await Succeeds(ada.PutAsJsonAsync($"/api/courses/{id}/lectures/{lecture}", new { title = "One", notes = "Second text" }));
        Assert.Equal("Draft", (await Json(ada, $"/api/courses/{id}")).GetProperty("review").GetString());
        var shown = await Json(visitor, $"/api/catalogue/{id}/lectures/{lecture}");
        Assert.Equal("<b>First</b> text", shown.GetProperty("notes").GetString());
        // The student site shows notes as HTML unless this says otherwise.
        Assert.True(shown.GetProperty("plainText").GetBoolean());

        await Succeeds(Submit(ada, id));
        await Succeeds(Approve(reviewer, id));
        Assert.Equal("Second text", (await Json(visitor, $"/api/catalogue/{id}/lectures/{lecture}")).GetProperty("notes").GetString());

        await Succeeds(reviewer.PostAsJsonAsync($"/api/review/{id}/take-down", new { note = "Copied" }));
        Assert.Equal("[]", await visitor.GetStringAsync("/api/catalogue"));
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.GetAsync($"/api/catalogue/{id}/lectures/{lecture}")).StatusCode);
    }

    [Fact]
    public async Task A_paid_course_shows_its_price_but_not_its_lectures()
    {
        await using var app = CreateReviewedApp();
        var ada = await Instructor(app, "ada@example.com");
        var reviewer = await Reviewer(app);
        var visitor = app.CreateClient();
        var (id, lecture) = await Course(ada, 4900);
        await Succeeds(Submit(ada, id));
        await Succeeds(Approve(reviewer, id));

        Assert.Equal(4900, (await Json(visitor, $"/api/catalogue/{id}")).GetProperty("priceCents").GetInt32());
        var answer = await visitor.GetStringAsync($"/api/catalogue/{id}/lectures/{lecture}");
        Assert.Contains("\"locked\":true", answer);
        Assert.DoesNotContain("First", answer);
    }

    [Fact]
    public async Task A_reviewer_cannot_approve_what_they_have_not_read()
    {
        await using var app = CreateReviewedApp();
        var ada = await Instructor(app, "ada@example.com");
        var reviewer = await Reviewer(app);
        var (id, lecture) = await Course(ada, 0);
        await Succeeds(Submit(ada, id));
        var version = (await Json(reviewer, $"/api/review/{id}")).GetProperty("version").GetString();

        await Succeeds(ada.PostAsync($"/api/courses/{id}/withdraw", null));
        await Succeeds(ada.PutAsJsonAsync($"/api/courses/{id}/lectures/{lecture}", new { title = "One", notes = "Something else" }));
        await Succeeds(Submit(ada, id));

        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.PostAsJsonAsync($"/api/review/{id}/approve", new { version })).StatusCode);
        Assert.Equal("[]", await app.CreateClient().GetStringAsync("/api/catalogue"));

        await Succeeds(reviewer.PostAsJsonAsync($"/api/review/{id}/send-back", new { note = "Add a video" }));
        Assert.Equal("Add a video", (await Json(ada, $"/api/courses/{id}")).GetProperty("reviewNote").GetString());
    }

    [Fact]
    public async Task Only_a_confirmed_reviewer_can_review()
    {
        await using var app = CreateReviewedApp();
        var ada = await Instructor(app, "ada@example.com");
        // Anyone could sign up with this address and a password of their own.
        var impostor = app.CreateClient();
        await Register(impostor, ReviewerEmail);
        var (id, _) = await Course(ada, 0);
        await Succeeds(Submit(ada, id));

        foreach (var client in new[] { ada, impostor })
        {
            Assert.False((await Json(client, "/api/auth/me")).GetProperty("isReviewer").GetBoolean());
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/review")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/review/{id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync($"/api/review/{id}/approve", new { version = "x" })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.CreateClient().GetAsync("/api/review")).StatusCode);
    }

    [Theory]
    [InlineData("Development", 499)]
    [InlineData("Development", 50_001)]
    [InlineData("Development", -500)]
    [InlineData("Something else", 0)]
    public async Task Refuses_prices_and_categories_that_students_could_not_use(string category, int priceCents)
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");

        var response = await ada.PostAsJsonAsync("/api/courses", new { title = "Python", description = "x", category, priceCents });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_unfinished_course_cannot_be_submitted()
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");
        var (id, _) = await Course(ada, 0);
        await ada.PostAsJsonAsync($"/api/courses/{id}/lectures", new { title = "Empty" });

        Assert.Equal(HttpStatusCode.BadRequest, (await Submit(ada, id)).StatusCode);
    }
}
