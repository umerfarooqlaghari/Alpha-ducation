using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class CourseTests : ApiTest
{
    [Fact]
    public async Task Instructor_builds_a_course_that_only_they_can_reach()
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");

        var course = $"/api/courses/{await Id(await ada.PostAsJsonAsync("/api/courses", new { title = "Python", description = "From zero" }))}";
        var lectures = new List<string>();
        foreach (var title in new[] { "One", "Two", "Three" })
        {
            lectures.Add($"{course}/lectures/{await Id(await ada.PostAsJsonAsync($"{course}/lectures", new { title }))}");
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await ada.PutAsJsonAsync(lectures[0], new { title = "One", videoUrl = "javascript:alert(1)" })).StatusCode);
        await Succeeds(ada.PutAsJsonAsync(lectures[0], new { title = "Intro", videoUrl = "https://example.com/v" }));
        await Succeeds(ada.PostAsync($"{lectures[2]}/move-up", null));
        await Succeeds(ada.PostAsync($"{lectures[0]}/move-up", null));
        await Succeeds(ada.DeleteAsync(lectures[1]));
        Assert.Equal(["Intro", "Three"], await LectureTitles(ada, course));

        var bob = await Instructor(app, "bob@example.com");
        Assert.Equal(0, (await bob.GetFromJsonAsync<JsonElement>("/api/courses")).GetArrayLength());
        var edit = new { title = "Taken over", description = "x" };
        foreach (var attempt in new[]
        {
            bob.GetAsync(course), bob.PutAsJsonAsync(course, edit), bob.DeleteAsync(course),
            bob.PostAsJsonAsync($"{course}/lectures", edit), bob.PutAsJsonAsync(lectures[0], edit),
            bob.PostAsync($"{lectures[2]}/move-up", null), bob.DeleteAsync(lectures[0])
        })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await attempt).StatusCode);
        }
        Assert.Equal(["Intro", "Three"], await LectureTitles(ada, course));

        await Succeeds(ada.DeleteAsync(course));
        Assert.Equal(HttpStatusCode.NotFound, (await ada.GetAsync(course)).StatusCode);
    }

    [Fact]
    public async Task Students_cannot_make_courses()
    {
        await using var app = CreateApp();
        var student = app.CreateClient();
        await Register(student, "student@example.com");

        var response = await student.PostAsJsonAsync("/api/courses", new { title = "Python", description = "From zero" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static async Task<HttpClient> Instructor(WebApplicationFactory<Program> app, string email)
    {
        var client = app.CreateClient();
        await Register(client, email);
        await UseToken(client, await client.PutAsJsonAsync("/api/instructor/profile", new { headline = "Teacher", bio = "Bio" }));
        return client;
    }

    private static async Task Register(HttpClient client, string email) =>
        await UseToken(client, await client.PostAsJsonAsync("/api/auth/register", new { email, password = "Passw0rd1", fullName = "Test Person" }));

    private static async Task<string?> Id(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();

    private static async Task Succeeds(Task<HttpResponseMessage> request) =>
        Assert.Equal(HttpStatusCode.NoContent, (await request).StatusCode);

    private static async Task<string[]> LectureTitles(HttpClient client, string course) =>
        (await client.GetFromJsonAsync<JsonElement>(course)).GetProperty("lectures").EnumerateArray()
            .Select(lecture => lecture.GetProperty("title").GetString()!).ToArray();
}
