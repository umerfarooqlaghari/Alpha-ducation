using System.ComponentModel.DataAnnotations;

namespace AlphaDucation.Api.Models;

/// <summary>Counts how often something that costs money was used on a day.</summary>
public class DailyUse
{
    /// <summary>What was used, and by whom.</summary>
    [MaxLength(100)]
    public string Key { get; set; } = string.Empty;

    public DateOnly Day { get; set; }

    public int Count { get; set; }
}
