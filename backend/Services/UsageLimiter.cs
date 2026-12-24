using AlphaDucation.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Services;

/// <summary>Daily limits on what costs money. Kept in the database, so that a restart doesn't reset them.</summary>
public sealed class UsageLimiter(ApplicationDbContext db)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    /// <summary>Counts one use, or answers false when the day's limit is reached. One statement, so that uses at the same moment can't pass it.</summary>
    public async Task<bool> TryUseAsync(string key, int limit)
    {
        var day = Today;
        var counted = await db.Database.SqlQuery<int>($"""
            INSERT INTO "DailyUses" ("Key", "Day", "Count") VALUES ({key}, {day}, 1)
            ON CONFLICT ("Key", "Day") DO UPDATE SET "Count" = "DailyUses"."Count" + 1 WHERE "DailyUses"."Count" < {limit}
            RETURNING "Count" AS "Value"
            """).ToListAsync();
        return counted.Count > 0;
    }

    /// <summary>For a use that gave nothing.</summary>
    public Task GiveBackAsync(string key) =>
        db.DailyUses.Where(u => u.Key == key && u.Day == Today && u.Count > 0)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.Count, u => u.Count - 1));
}
