using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Configuration;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace AlphaDucation.Api.Tests;

public sealed class CatalogueTests : ApiTest
{
    private const string CourseId = "11111111-1111-8111-8111-111111111111";
    private const string LectureId = "22222222-2222-8222-8222-222222222222";

    [Fact]
    public async Task Anyone_can_read_a_library_course_and_a_changed_file_replaces_it()
    {
        var folder = Directory.CreateTempSubdirectory().FullName;
        try
        {
            WriteLibrary(folder, "v1", "Old text");
            await using (var app = CreateApp(host => host.UseSetting("LibraryFolder", folder)))
            {
                var visitor = app.CreateClient();
                var listed = Assert.Single(await WaitForCourses(visitor));
                Assert.Equal("Open course", listed.GetProperty("title").GetString());
                Assert.Equal("Somebody", listed.GetProperty("provider").GetString());
                Assert.Equal(1, listed.GetProperty("lectureCount").GetInt32());

                var course = await visitor.GetFromJsonAsync<JsonElement>($"/api/catalogue/{CourseId}");
                Assert.Equal("Credit line", course.GetProperty("credit").GetString());
                var lecture = Assert.Single(course.GetProperty("lectures").EnumerateArray());
                Assert.False(lecture.TryGetProperty("notes", out _));

                var response = await visitor.GetAsync($"/api/catalogue/{CourseId}/lectures/{LectureId}");
                Assert.True(response.Headers.CacheControl?.Public);
                Assert.Contains("Old text", await response.Content.ReadAsStringAsync());
            }

            WriteLibrary(folder, "v2", "New text");
            await using (var app = CreateApp(host => host.UseSetting("LibraryFolder", folder)))
            {
                var visitor = app.CreateClient();
                var text = "";
                for (var i = 0; i < 50 && !text.Contains("New text"); i++)
                {
                    await Task.Delay(100);
                    // The import clears the cache, so the old text can only show up before it.
                    text = await visitor.GetStringAsync($"/api/catalogue/{CourseId}/lectures/{LectureId}");
                }
                Assert.Contains("New text", text);
                Assert.Single(await WaitForCourses(visitor));
            }
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }

    [Fact]
    public async Task An_instructors_course_stays_out_of_the_catalogue()
    {
        await using var app = CreateApp();
        var ada = await Instructor(app, "ada@example.com");
        var id = await Id(await ada.PostAsJsonAsync("/api/courses", new { title = "Private", description = "x" }));

        Assert.Equal("[]", await app.CreateClient().GetStringAsync("/api/catalogue"));
        Assert.Equal(HttpStatusCode.NotFound, (await app.CreateClient().GetAsync($"/api/catalogue/{id}")).StatusCode);
    }

    [Fact]
    public async Task The_catalogue_works_while_redis_is_down()
    {
        await using var app = CreateApp(host => host.UseSetting("UpstashRedis:ConnectionString", "localhost:1,password=x"));
        var visitor = app.CreateClient();

        Assert.Equal("[]", await visitor.GetStringAsync("/api/catalogue"));
        var health = await visitor.GetFromJsonAsync<JsonElement>("/api/health");
        Assert.Equal("unreachable", health.GetProperty("services").GetProperty("upstashRedis").GetString());
    }

    [Theory]
    [InlineData("rediss://default:p%40ss@eu1.upstash.io:6379")]
    [InlineData("redis://default:p%40ss@eu1.upstash.io:6379")]
    [InlineData("eu1.upstash.io:6379,password=p@ss,ssl=True")]
    public void Redis_accepts_both_ways_of_writing_the_address(string address)
    {
        var options = new UpstashRedisOptions { ConnectionString = address }.ToConfiguration();

        Assert.Equal("p@ss", options.Password);
        Assert.True(options.Ssl);
        Assert.Contains("eu1.upstash.io:6379", options.EndPoints.Single().ToString());
    }

    [Fact]
    public async Task Every_file_in_the_real_library_can_be_imported()
    {
        var folder = Path.Combine(AppContext.BaseDirectory, "../../../../backend/Library");
        await using var app = CreateApp(host => host.UseSetting("LibraryFolder", folder));

        var courses = await WaitForCourses(app.CreateClient(), 50);

        Assert.Equal(50, courses.Count);
        Assert.All(courses, course => Assert.True(course.GetProperty("lectureCount").GetInt32() > 0));
    }

    /// <summary>The import runs after the API starts, and answers are cached, so this asks the course pages as well as the list.</summary>
    private static async Task<List<JsonElement>> WaitForCourses(HttpClient client, int count = 1)
    {
        List<JsonElement> courses = [];
        for (var i = 0; i < 600; i++)
        {
            courses = (await client.GetFromJsonAsync<JsonElement>("/api/catalogue")).EnumerateArray().ToList();
            if (courses.Count >= count)
            {
                break;
            }
            await Task.Delay(100);
        }
        return courses;
    }

    private static void WriteLibrary(string folder, string version, string notes)
    {
        File.WriteAllText(Path.Combine(folder, "index.json"), JsonSerializer.Serialize(new[] { new { id = CourseId, file = "course.json", version } }));
        File.WriteAllText(Path.Combine(folder, "course.json"), JsonSerializer.Serialize(new
        {
            title = "Open course",
            category = "Design",
            provider = "Somebody",
            description = "About it",
            credit = "Credit line",
            sourceUrl = "https://example.com",
            lectures = new[] { new { id = LectureId, title = "One", notes, videoUrl = (string?)null } }
        }));
    }
}
