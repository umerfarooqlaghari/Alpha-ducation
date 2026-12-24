using System.Net.Http.Json;
using System.Text.Json;
using AlphaDucation.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Xunit;

namespace AlphaDucation.Api.Tests;

/// <summary>The live database already has courses when a new version starts, unlike the empty one of the other tests.</summary>
public sealed class MigrationTests : ApiTest
{
    [Fact]
    public async Task Courses_from_before_payments_still_open()
    {
        await using (var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(ConnectionString).Options))
        {
            await db.GetService<IMigrator>().MigrateAsync("20261224080000_TermsPricesAndReview");
        }

        await using var app = CreateApp();
        // The app's start brings the database up to date, so the old rows have to be there before it.
        await using (var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(ConnectionString).Options))
        {
            await db.Database.ExecuteSqlRawAsync("""
                INSERT INTO "AspNetUsers" ("Id", "FullName", "UserName", "NormalizedUserName", "Email", "NormalizedEmail", "EmailConfirmed", "PhoneNumberConfirmed", "TwoFactorEnabled", "LockoutEnabled", "AccessFailedCount", "CreatedAtUtc")
                VALUES ('old', 'Old', 'old@example.com', 'OLD@EXAMPLE.COM', 'old@example.com', 'OLD@EXAMPLE.COM', true, false, false, true, 0, now());
                INSERT INTO "Courses" ("Id", "InstructorId", "Title", "Description", "Category", "PriceCents", "Review", "CreatedAtUtc")
                VALUES ('11111111-1111-1111-1111-111111111111', 'old', 'Old course', 'd', 'Development', 0, 'Approved', now());
                INSERT INTO "Lectures" ("Id", "CourseId", "Position", "Title", "Notes") VALUES ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 1, 'One', 'text');
                INSERT INTO "CourseReleases" ("CourseId", "Title", "Description", "Category", "PriceCents", "LectureCount", "Lectures", "ApprovedAtUtc")
                VALUES ('11111111-1111-1111-1111-111111111111', 'Old course', 'd', 'Development', 0, 1, '[{{"Id":"22222222-2222-2222-2222-222222222222","Title":"One","Notes":"text","VideoUrl":null}}]', now());
                """);
        }

        var visitor = app.CreateClient();
        var lecture = await visitor.GetFromJsonAsync<JsonElement>("/api/catalogue/11111111-1111-1111-1111-111111111111/lectures/22222222-2222-2222-2222-222222222222");
        Assert.Equal("text", lecture.GetProperty("notes").GetString());
        await using var after = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(ConnectionString).Options);
        Assert.Equal("[]", (await after.Lectures.SingleAsync(l => l.Title == "One")).Slides);
    }
}
