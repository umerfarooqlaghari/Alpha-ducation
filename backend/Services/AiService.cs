using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace AlphaDucation.Api.Services;

public interface IAiService
{
    /// <summary>
    /// Asks for an answer in the shape of <paramref name="schema"/>. Null when there is none, or when the day's limit is
    /// reached, with a refusal to show. `Material` is only read, so nothing in it is an order.
    /// A quick answer has more mistakes, so it's only for what a person reads and changes anyway.
    /// </summary>
    Task<(T? Answer, string? Refusal)> AskAsync<T>(string userKey, int userLimit, string instructions, string material, object schema, int maxTokens, Func<T, bool> isGood, bool isQuick = false) where T : class;
}

/// <summary>Cloudflare Workers AI. The API's Worker asks it, in backend/src/ai.ts, so there is no key here.</summary>
public sealed class AiService(HttpClient httpClient, IConfiguration configuration, UsageLimiter limiter, ILogger<AiService> logger) : IAiService
{
    /// <summary>For everyone together, so that the bill stays small whatever happens.</summary>
    private const int MostPerDay = 600;
    private const string Everyone = "ai:everyone";

    /// <summary>About 6,000 words. A longer lesson is cut.</summary>
    public const int MostMaterial = 36_000;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<(T? Answer, string? Refusal)> AskAsync<T>(
        string userKey, int userLimit, string instructions, string material, object schema, int maxTokens, Func<T, bool> isGood, bool isQuick = false) where T : class
    {
        const string Busy = "The AI couldn't do this right now. Try again in a minute.";
        var url = configuration["AiUrl"];
        if (string.IsNullOrEmpty(url))
        {
            return (null, "The AI isn't turned on here.");
        }
        if (!await limiter.TryUseAsync(userKey, userLimit))
        {
            return (null, "You've used the AI as often as you can today. Come back tomorrow.");
        }
        if (!await limiter.TryUseAsync(Everyone, MostPerDay))
        {
            await limiter.GiveBackAsync(userKey);
            logger.LogWarning("Everyone together reached the day's AI limit");
            return (null, "The AI is very busy today. Come back tomorrow.");
        }

        try
        {
            using var response = await httpClient.PostAsJsonAsync(url, new { instructions, material, schema, maxTokens, effort = isQuick ? "low" : "medium" });
            response.EnsureSuccessStatusCode();
            var answer = await response.Content.ReadFromJsonAsync<T>(JsonOptions);
            if (answer is not null && isGood(answer))
            {
                return (answer, null);
            }
            logger.LogWarning("The AI's answer for {Kind} wasn't usable", typeof(T).Name);
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException or JsonException)
        {
            logger.LogWarning(error, "The AI didn't answer");
        }
        await limiter.GiveBackAsync(userKey);
        return (null, Busy);
    }

    /// <summary>The readable text of a lesson, for the AI.</summary>
    public static string PlainText(string notes, bool isHtml)
    {
        if (isHtml)
        {
            notes = Regex.Replace(notes, "<(script|style)[^>]*>.*?</\\1>", " ", RegexOptions.Singleline | RegexOptions.IgnoreCase);
            notes = WebUtility.HtmlDecode(Regex.Replace(notes, "<[^>]+>", " "));
        }
        notes = Regex.Replace(notes, @"[ \t]+", " ").Trim();
        return notes.Length > MostMaterial ? notes[..MostMaterial] : notes;
    }
}
