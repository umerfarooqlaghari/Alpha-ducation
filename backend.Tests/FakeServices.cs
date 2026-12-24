using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Web;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AlphaDucation.Api.Tests;

/// <summary>Stands in for the Worker that asks the AI.</summary>
public sealed class FakeAi : HttpMessageHandler
{
    public object Answer { get; set; } = new { };
    public List<JsonElement> Asked { get; } = [];

    public void Use(IWebHostBuilder host)
    {
        host.UseSetting("AiUrl", "http://ai.internal/");
        host.ConfigureTestServices(services => services.AddHttpClient<IAiService, AiService>().ConfigurePrimaryHttpMessageHandler(() => this));
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Asked.Add(await request.Content!.ReadFromJsonAsync<JsonElement>(cancellationToken));
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(Answer) };
    }
}

/// <summary>Stands in for the Worker that manages the videos.</summary>
public sealed class FakeVideos : HttpMessageHandler
{
    public string State { get; set; } = "ready";
    public string? Transcript { get; set; }
    public List<string> Deleted { get; } = [];
    private int _uploads;

    public void Use(IWebHostBuilder host)
    {
        host.UseSetting("VideoUrl", "http://video.internal/");
        host.ConfigureTestServices(services => services.AddHttpClient<IVideoService, VideoService>().ConfigurePrimaryHttpMessageHandler(() => this));
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var task = await request.Content!.ReadFromJsonAsync<JsonElement>(cancellationToken);
        object answer = task.GetProperty("do").GetString() switch
        {
            "upload" => new { id = $"video{++_uploads}", uploadUrl = $"https://upload.example.com/{_uploads}" },
            "status" => new { state = State, seconds = 60 },
            "player" => new { url = $"https://player.example.com/{task.GetProperty("id").GetString()}" },
            "transcript" => new { text = Transcript },
            _ => Delete(task)
        };
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(answer) };
    }

    private object Delete(JsonElement task)
    {
        Deleted.AddRange(task.GetProperty("ids").EnumerateArray().Select(id => id.GetString()!));
        return new { };
    }
}

/// <summary>Stands in for Stripe. Only what a test puts in <see cref="Paid"/> counts as paid.</summary>
public sealed class FakeStripe : HttpMessageHandler
{
    public const string WebhookSecret = "whsec_test";

    public List<Dictionary<string, string>> Sessions { get; } = [];
    public HashSet<string> Paid { get; } = [];
    public HashSet<string> Refunded { get; } = [];

    /// <summary>What Stripe says was paid, when it isn't the price.</summary>
    public int? AmountPaid { get; set; }

    public void Use(IWebHostBuilder host)
    {
        host.UseSetting("Stripe:SecretKey", "sk_test_x");
        host.UseSetting("Stripe:WebhookSecret", WebhookSecret);
        host.ConfigureTestServices(services => services.AddHttpClient<IStripeService, StripeService>().ConfigurePrimaryHttpMessageHandler(() => this));
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Assert.Equal("api.stripe.com", request.RequestUri!.Host);
        Assert.Equal("sk_test_x", request.Headers.Authorization!.Parameter);
        var path = request.RequestUri.AbsolutePath["/v1/".Length..];
        object answer;
        if (request.Method == HttpMethod.Post)
        {
            var form = HttpUtility.ParseQueryString(await request.Content!.ReadAsStringAsync(cancellationToken));
            var fields = form.AllKeys.ToDictionary(key => key!, key => form[key]!);
            if (path == "refunds")
            {
                Refunded.Add(fields["payment_intent"]);
                answer = new { id = "re_1" };
            }
            else
            {
                Sessions.Add(fields);
                answer = Session($"cs_{Sessions.Count}");
            }
        }
        else
        {
            var id = path.Split('/')[^1];
            answer = path.StartsWith("payment_intents") ? Payment(id) : Session(id);
        }
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(answer) };
    }

    private object Session(string id) => new
    {
        id,
        url = $"https://checkout.stripe.com/{id}",
        status = Paid.Contains(id) ? "complete" : "open",
        payment_status = Paid.Contains(id) ? "paid" : "unpaid",
        amount_total = AmountPaid ?? int.Parse(Sessions[int.Parse(id[3..]) - 1]["line_items[0][price_data][unit_amount]"]),
        currency = "usd",
        payment_intent = Paid.Contains(id) ? Payment(id.Replace("cs_", "pi_")) : null
    };

    // The fee comes in pounds, as it does for a British account: 1.60 at 0.8 pounds for a dollar is 2.00 dollars.
    private object Payment(string id) => new
    {
        id,
        latest_charge = new
        {
            refunded = Refunded.Contains(id),
            amount_refunded = Refunded.Contains(id) ? 5000 : 0,
            balance_transaction = new { fee = 160, exchange_rate = 0.8 }
        }
    };
}
