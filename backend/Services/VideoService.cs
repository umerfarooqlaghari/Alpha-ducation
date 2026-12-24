using System.Text.Json;
using AlphaDucation.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Services;

public sealed record VideoUpload(string Id, string UploadUrl);

/// <summary>State is "ready" when it plays, "pendingupload" before the upload ends, "error" when it can't be used.</summary>
public sealed record VideoStatus(string State, int Seconds);

public interface IVideoService
{
    /// <summary>An address that takes one video, or null when Stream isn't turned on or is full.</summary>
    Task<VideoUpload?> CreateUploadAsync(string userId);
    Task<VideoStatus?> StatusAsync(string id);

    /// <summary>The address of a player for one viewer, which stops working after some hours. Null while the video isn't ready.</summary>
    Task<string?> PlayerAsync(string id);
    Task<string?> TranscriptAsync(string id);

    /// <summary>Deletes videos that no lecture and no public copy of a course uses any more.</summary>
    Task DeleteUnusedAsync(IEnumerable<string?> ids);
}

/// <summary>Cloudflare Stream. The API's Worker asks it, in backend/src/video.ts, so there is no key here.</summary>
public sealed class VideoService(HttpClient httpClient, IConfiguration configuration, ApplicationDbContext db, ILogger<VideoService> logger) : IVideoService
{
    public const int MostSeconds = 30 * 60;

    private sealed record PlayerAnswer(string? Url);
    private sealed record TranscriptAnswer(string? Text);

    public Task<VideoUpload?> CreateUploadAsync(string userId) => AskAsync<VideoUpload>(new
    {
        @do = "upload",
        creator = userId,
        maxSeconds = MostSeconds,
        sites = new[] { "StudentSiteUrl", "InstructorSiteUrl" }.Select(key => new Uri(configuration[key]!).Authority)
    });

    public Task<VideoStatus?> StatusAsync(string id) => AskAsync<VideoStatus>(new { @do = "status", id });

    public async Task<string?> PlayerAsync(string id) => (await AskAsync<PlayerAnswer>(new { @do = "player", id, hours = 6 }))?.Url;

    public async Task<string?> TranscriptAsync(string id) => (await AskAsync<TranscriptAnswer>(new { @do = "transcript", id }))?.Text;

    public async Task DeleteUnusedAsync(IEnumerable<string?> ids)
    {
        var unused = new List<string>();
        foreach (var id in ids.OfType<string>().Distinct())
        {
            var inCopy = JsonSerializer.Serialize(new[] { new { StreamId = id } });
            // The IDs come from Stream and are only letters and digits, so they can't widen the search.
            if (!await db.Lectures.AnyAsync(l => l.StreamId == id || l.PendingStreamId == id)
                && !await db.CourseReleases.AnyAsync(r => EF.Functions.JsonContains(r.Lectures, inCopy)))
            {
                unused.Add(id);
            }
        }
        if (unused.Count > 0)
        {
            await AskAsync<object>(new { @do = "delete", ids = unused });
        }
    }

    private async Task<T?> AskAsync<T>(object task) where T : class
    {
        var url = configuration["VideoUrl"];
        if (string.IsNullOrEmpty(url))
        {
            return null;
        }
        try
        {
            using var response = await httpClient.PostAsJsonAsync(url, task);
            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<T>();
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
        {
            logger.LogWarning(error, "Stream can't be used");
            return null;
        }
    }
}
