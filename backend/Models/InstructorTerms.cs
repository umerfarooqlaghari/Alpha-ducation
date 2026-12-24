namespace AlphaDucation.Api.Models;

/// <summary>The agreement between Edlumio and the people who teach on it. Its text is the instructor site's /terms page.</summary>
public static class InstructorTerms
{
    /// <summary>Change this together with the text. Instructors then have to accept again before they next send a course for review.</summary>
    public const string Version = "2026-12-24";

    /// <summary>The instructor's part of each sale, as the terms say.</summary>
    public const int SharePercent = 70;
}
