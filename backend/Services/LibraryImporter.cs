using System.Text.Json;
using AlphaDucation.Api.Controllers;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Services;

/// <summary>
/// Copies the open courses in the Library folder into the database after the API starts.
/// Only files that changed since last time are read. See library/ for how they are made.
/// </summary>
public sealed class LibraryImporter : BackgroundService
{
    /// <summary>Owns the library's courses. It has no password, and its address can't receive email.</summary>
    private const string OwnerId = "edlumio-library";
    private const string OwnerEmail = "library@edlumio.invalid";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<LibraryImporter> _logger;
    private readonly string? _folder;

    public LibraryImporter(IServiceScopeFactory scopes, IConfiguration configuration, IHostEnvironment environment, ILogger<LibraryImporter> logger)
    {
        _scopes = scopes;
        _logger = logger;
        var folder = configuration["LibraryFolder"];
        _folder = string.IsNullOrEmpty(folder) ? null : Path.Combine(environment.ContentRootPath, folder);
    }

    private sealed record IndexEntry(Guid Id, string File, string Version);
    private sealed record CourseFile(string Title, string Category, string Provider, string Description, string Credit, string SourceUrl, List<LectureFile> Lectures);
    private sealed record LectureFile(Guid Id, string Title, string Notes, string? VideoUrl);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_folder is null || !File.Exists(Path.Combine(_folder, "index.json")))
        {
            return;
        }

        // Lets the API answer its first requests before this work starts.
        await Task.Yield();
        try
        {
            await ImportAsync(_folder, stoppingToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // The courses already in the database keep working. The next start tries again.
            _logger.LogError(exception, "The course library could not be imported");
        }
    }

    private async Task ImportAsync(string folder, CancellationToken cancellationToken)
    {
        var index = await ReadAsync<List<IndexEntry>>(Path.Combine(folder, "index.json"), cancellationToken);
        Dictionary<Guid, string?> stored;
        await using (var scope = _scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            stored = await db.Courses.Where(c => c.LibraryVersion != null).ToDictionaryAsync(c => c.Id, c => c.LibraryVersion, cancellationToken);
            if (!await db.Users.AnyAsync(u => u.Id == OwnerId, cancellationToken))
            {
                db.Users.Add(new ApplicationUser
                {
                    Id = OwnerId,
                    FullName = "Edlumio",
                    UserName = OwnerEmail,
                    NormalizedUserName = OwnerEmail.ToUpperInvariant(),
                    Email = OwnerEmail,
                    NormalizedEmail = OwnerEmail.ToUpperInvariant()
                });
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        var changed = index.Where(entry => stored.GetValueOrDefault(entry.Id) != entry.Version).ToList();
        foreach (var entry in changed)
        {
            // A new scope for each course, so that memory holds one course at a time.
            await using var scope = _scopes.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var file = await ReadAsync<CourseFile>(Path.Combine(folder, entry.File), cancellationToken);

            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == entry.Id, cancellationToken);
            if (course is null)
            {
                course = new Course { Id = entry.Id, InstructorId = OwnerId };
                db.Courses.Add(course);
            }
            course.Title = file.Title;
            course.Description = file.Description;
            course.Category = file.Category;
            course.Provider = file.Provider;
            course.Credit = file.Credit;
            course.SourceUrl = file.SourceUrl;
            course.LibraryVersion = entry.Version;

            // The files keep the lectures' IDs, so links to them still work after an update.
            await db.Lectures.Where(l => l.CourseId == entry.Id).ExecuteDeleteAsync(cancellationToken);
            db.Lectures.AddRange(file.Lectures.Select((lecture, i) => new Lecture
            {
                Id = lecture.Id,
                CourseId = entry.Id,
                Position = i + 1,
                Title = lecture.Title,
                Notes = lecture.Notes,
                VideoUrl = lecture.VideoUrl
            }));
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            var cache = scope.ServiceProvider.GetRequiredService<ICacheService>();
            await cache.RemoveAsync(CatalogueController.ListKey, cancellationToken);
            await cache.RemoveAsync(CatalogueController.CourseKey(entry.Id), cancellationToken);
            foreach (var lecture in file.Lectures)
            {
                await cache.RemoveAsync(CatalogueController.LectureKey(entry.Id, lecture.Id), cancellationToken);
            }
            _logger.LogInformation("Imported {Title} with {Count} lectures", file.Title, file.Lectures.Count);
        }

        if (changed.Count > 0)
        {
            // A request that read the list just before the last change may have cached it just after.
            await Task.Delay(TimeSpan.FromSeconds(5), cancellationToken);
            await using var scope = _scopes.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<ICacheService>().RemoveAsync(CatalogueController.ListKey, cancellationToken);
        }
    }

    private static async Task<T> ReadAsync<T>(string path, CancellationToken cancellationToken)
    {
        await using var stream = File.OpenRead(path);
        return (await JsonSerializer.DeserializeAsync<T>(stream, Json, cancellationToken))!;
    }
}
