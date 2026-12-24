using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace AlphaDucation.Api.Tests;

/// <summary>Buying a course, and what comes with a paid one: quizzes, videos, and help with making it.</summary>
public sealed class PaidCourseTests : ApiTest
{
    private readonly FakeStripe _stripe = new();
    private readonly FakeAi _ai = new() { Answer = Quiz() };
    private readonly FakeVideos _videos = new();

    private static readonly string LongNotes = string.Join(" ", Enumerable.Repeat("A foreign key points to a row in another table.", 12));

    private WebApplicationFactory<Program> CreateShop() => CreateApp(host =>
    {
        host.UseSetting("ReviewerEmails:0", "reviewer@example.com");
        _stripe.Use(host);
        _ai.Use(host);
        _videos.Use(host);
    });

    private static object Quiz(int questions = 5, int answer = 2) => new
    {
        questions = Enumerable.Range(1, questions).Select(n => new { question = $"Question {n}?", options = new[] { "a", "b", "right", "d" }, answer, explanation = "Because." })
    };

    private static async Task<JsonElement> Json(HttpClient client, string path) => await client.GetFromJsonAsync<JsonElement>(path);
    private static async Task<JsonElement> Json(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task Refused(Task<HttpResponseMessage> request) => Assert.Equal(HttpStatusCode.BadRequest, (await request).StatusCode);
    private static async Task Missing(Task<HttpResponseMessage> request) => Assert.Equal(HttpStatusCode.NotFound, (await request).StatusCode);

    private static async Task<HttpClient> Person(WebApplicationFactory<Program> app, string email)
    {
        var client = app.CreateClient();
        await Register(client, email);
        await ConfirmEmail(app, email);
        return client;
    }

    private static async Task<(string Id, string Lecture)> Course(HttpClient instructor, int priceCents)
    {
        var id = await Id(await instructor.PostAsJsonAsync("/api/courses", new { title = "SQL", description = "From zero", category = "Development", priceCents }));
        var lecture = await Id(await instructor.PostAsJsonAsync($"/api/courses/{id}/lectures", new { title = "Keys", notes = LongNotes }));
        return (id!, lecture!);
    }

    private static async Task Publish(WebApplicationFactory<Program> app, HttpClient instructor, string id)
    {
        await Succeeds(instructor.PostAsJsonAsync($"/api/courses/{id}/submit", new { }));
        var reviewer = app.CreateClient();
        if ((await reviewer.PostAsJsonAsync("/api/auth/login", new { email = "reviewer@example.com", password = "Passw0rd1" })) is { IsSuccessStatusCode: true } login)
        {
            await UseToken(reviewer, login);
        }
        else
        {
            reviewer = await Person(app, "reviewer@example.com");
        }
        var version = (await Json(reviewer, $"/api/review/{id}")).GetProperty("version").GetString();
        await Succeeds(reviewer.PostAsJsonAsync($"/api/review/{id}/approve", new { version }));
    }

    private static Task<HttpResponseMessage> Checkout(HttpClient buyer, string id) => buyer.PostAsync($"/api/payments/courses/{id}/checkout", null);
    private static Task<HttpResponseMessage> Return(HttpClient buyer, string session) => buyer.PostAsJsonAsync("/api/payments/return", new { session });

    private static Task<HttpResponseMessage> Webhook(HttpClient client, string type, object about, string secret = FakeStripe.WebhookSecret, int age = 0)
    {
        var body = JsonSerializer.Serialize(new { type, data = new { @object = about } });
        var time = (DateTimeOffset.UtcNow.ToUnixTimeSeconds() - age).ToString();
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/payments/webhook") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add("Stripe-Signature", $"t={time},v1={StripeService.Sign(secret, time, body)}");
        return client.SendAsync(request);
    }

    private async Task Buy(HttpClient buyer, string id)
    {
        await Json(await Checkout(buyer, id));
        var session = $"cs_{_stripe.Sessions.Count}";
        _stripe.Paid.Add(session);
        Assert.True((await Json(await Return(buyer, session))).GetProperty("owned").GetBoolean());
    }

    [Fact]
    public async Task A_course_opens_only_for_who_paid_and_closes_after_a_refund()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var (bob, eve) = (await Person(app, "bob@example.com"), await Person(app, "eve@example.com"));

        Assert.Equal("https://checkout.stripe.com/cs_1", (await Json(await Checkout(bob, id))).GetProperty("url").GetString());
        Assert.Equal("5000", _stripe.Sessions[0]["line_items[0][price_data][unit_amount]"]);
        // Trying again leads to the same page.
        await Json(await Checkout(bob, id));
        Assert.Single(_stripe.Sessions);

        // Coming back without paying opens nothing, and another person can't use the session.
        Assert.False((await Json(await Return(bob, "cs_1"))).GetProperty("owned").GetBoolean());
        await Missing(bob.GetAsync($"/api/learning/courses/{id}"));
        _stripe.Paid.Add("cs_1");
        await Missing(Return(eve, "cs_1"));

        Assert.True((await Json(await Return(bob, "cs_1"))).GetProperty("owned").GetBoolean());
        Assert.Equal(LongNotes, (await Json(bob, $"/api/learning/courses/{id}")).GetProperty("lectures")[0].GetProperty("notes").GetString());
        Assert.Equal(1, (await Json(bob, "/api/learning/bought")).GetArrayLength());
        Assert.True((await Json(bob, $"/api/payments/courses/{id}")).GetProperty("owned").GetBoolean());
        Assert.Equal("", (await Json(await Checkout(bob, id))).GetProperty("url").GetString());
        await Missing(eve.GetAsync($"/api/learning/courses/{id}"));
        Assert.True((await Json(app.CreateClient(), $"/api/catalogue/{id}/lectures/{lecture}")).GetProperty("locked").GetBoolean());

        // 70% of what is left of $50 after the $2 fee.
        var sale = (await Json(ada, "/api/payments/sales")).GetProperty("sales")[0];
        Assert.Equal(200, sale.GetProperty("feeCents").GetInt32());
        Assert.Equal(3360, sale.GetProperty("instructorCents").GetInt32());

        _stripe.Refunded.Add("pi_1");
        Assert.Equal(HttpStatusCode.OK, (await Webhook(app.CreateClient(), "charge.refunded", new { payment_intent = "pi_1" })).StatusCode);
        await Missing(bob.GetAsync($"/api/learning/courses/{id}"));
        Assert.Equal(0, (await Json(ada, "/api/payments/sales")).GetProperty("totalCents").GetInt32());
    }

    [Fact]
    public async Task Stripes_message_opens_the_course_but_a_forged_one_does_nothing()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, _) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var bob = await Person(app, "bob@example.com");
        await Json(await Checkout(bob, id));
        var anyone = app.CreateClient();

        // A real signature on a session that isn't paid, then wrong and old signatures on one that is.
        Assert.Equal(HttpStatusCode.OK, (await Webhook(anyone, "checkout.session.completed", new { id = "cs_1" })).StatusCode);
        await Missing(bob.GetAsync($"/api/learning/courses/{id}"));
        _stripe.Paid.Add("cs_1");
        await Refused(Webhook(anyone, "checkout.session.completed", new { id = "cs_1" }, secret: "whsec_guess"));
        await Refused(Webhook(anyone, "checkout.session.completed", new { id = "cs_1" }, age: 3600));
        await Refused(anyone.PostAsJsonAsync("/api/payments/webhook", new { type = "checkout.session.completed" }));
        await Missing(bob.GetAsync($"/api/learning/courses/{id}"));

        // An amount that isn't the price opens nothing.
        _stripe.AmountPaid = 1;
        await Webhook(anyone, "checkout.session.completed", new { id = "cs_1" });
        await Missing(bob.GetAsync($"/api/learning/courses/{id}"));

        _stripe.AmountPaid = null;
        await Webhook(anyone, "checkout.session.completed", new { id = "cs_1" });
        await Json(bob, $"/api/learning/courses/{id}");
    }

    [Fact]
    public async Task A_second_payment_for_the_same_course_goes_back()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, _) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var bob = await Person(app, "bob@example.com");
        await Json(await Checkout(bob, id));
        await using (var scope = app.Services.CreateAsyncScope())
        {
            // As if the first page had been opened long ago, so that it isn't used again.
            await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Purchases
                .ExecuteUpdateAsync(set => set.SetProperty(p => p.CreatedAtUtc, DateTime.UtcNow.AddHours(-1)));
        }
        await Json(await Checkout(bob, id));
        _stripe.Paid.UnionWith(["cs_1", "cs_2"]);

        await Json(await Return(bob, "cs_1"));
        await Json(await Return(bob, "cs_2"));
        Assert.Equal(["pi_2"], _stripe.Refunded);
        await Json(bob, $"/api/learning/courses/{id}");
    }

    [Fact]
    public async Task Buyers_keep_a_course_that_the_instructor_deletes()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, _) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var bob = await Person(app, "bob@example.com");
        await Refused(Checkout(ada, id));
        await Buy(bob, id);

        await Succeeds(ada.DeleteAsync($"/api/courses/{id}"));
        await Json(bob, $"/api/learning/courses/{id}");
        await Missing(ada.GetAsync($"/api/courses/{id}"));
        await Missing(app.CreateClient().GetAsync($"/api/catalogue/{id}"));
        await Missing(Checkout(await Person(app, "eve@example.com"), id));
        Assert.Equal(1, (await Json(ada, "/api/payments/sales")).GetProperty("sales").GetArrayLength());
    }

    [Fact]
    public async Task Nothing_is_for_sale_without_stripe()
    {
        await using var app = CreateApp();
        var bob = app.CreateClient();
        await Register(bob, "bob@example.com");
        Assert.False((await Json(bob, $"/api/payments/courses/{Guid.NewGuid()}")).GetProperty("canBuy").GetBoolean());
        await Missing(Checkout(bob, Guid.NewGuid().ToString()));
        await Refused(Webhook(bob, "checkout.session.completed", new { id = "cs_1" }));
    }

    [Fact]
    public async Task A_quiz_keeps_its_answers_until_the_student_has_answered()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var (bob, eve) = (await Person(app, "bob@example.com"), await Person(app, "eve@example.com"));
        var path = $"/api/quizzes/courses/{id}/lectures/{lecture}";
        await Missing(bob.PostAsync(path, null));
        await Buy(bob, id);

        var made = await Json(await bob.PostAsync(path, null));
        Assert.DoesNotContain("Because", made.ToString());
        Assert.DoesNotContain("answer", made.ToString());
        Assert.Contains("foreign key", _ai.Asked[0].GetProperty("material").GetString());
        var right = made.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("options").EnumerateArray().ToList().FindIndex(o => o.GetString() == "right")).ToArray();

        var answers = $"/api/quizzes/{made.GetProperty("id").GetString()}/answers";
        await Missing(eve.PostAsJsonAsync(answers, new { answers = right }));
        await Refused(bob.PostAsJsonAsync(answers, new { answers = new[] { 1 } }));
        var wrongOnce = right.ToArray();
        wrongOnce[0] = (wrongOnce[0] + 1) % 4;
        Assert.Equal(4, (await Json(await bob.PostAsJsonAsync(answers, new { answers = wrongOnce }))).GetProperty("score").GetInt32());
        // The first try counts.
        Assert.Equal(4, (await Json(await bob.PostAsJsonAsync(answers, new { answers = right }))).GetProperty("score").GetInt32());

        // Asking again names the questions to avoid.
        await Json(await bob.PostAsync(path, null));
        Assert.Contains("Question 1?", _ai.Asked[1].GetProperty("material").GetString());
    }

    [Fact]
    public async Task Bad_quizzes_are_refused_and_dont_count_for_the_daily_limit()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var bob = await Person(app, "bob@example.com");
        await Buy(bob, id);
        Task<HttpResponseMessage> Ask() => bob.PostAsync($"/api/quizzes/courses/{id}/lectures/{lecture}", null);

        foreach (var bad in new[] { Quiz(questions: 4), Quiz(answer: 4), new { } })
        {
            _ai.Answer = bad;
            await Refused(Ask());
        }
        _ai.Answer = Quiz();
        for (var i = 0; i < 15; i++)
        {
            await Json(await Ask());
        }
        await Refused(Ask());
        Assert.Equal(18, _ai.Asked.Count);
    }

    [Fact]
    public async Task Free_courses_have_no_ai_and_no_hosted_videos()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 0);
        await Publish(app, ada, id);
        var bob = await Person(app, "bob@example.com");

        await Refused(bob.PostAsync($"/api/quizzes/courses/{id}/lectures/{lecture}", null));
        await Refused(ada.PostAsJsonAsync($"/api/design/courses/{id}/lectures/{lecture}/notes", new { }));
        await Refused(ada.PostAsync($"/api/courses/{id}/lectures/{lecture}/video", null));
        Assert.Empty(_ai.Asked);
    }

    [Fact]
    public async Task The_designer_plans_a_course_and_drafts_its_lectures()
    {
        await using var app = CreateShop();
        var (ada, eve) = (await Instructor(app, "ada@example.com"), await Instructor(app, "eve@example.com"));
        var lectures = new[] { new { title = "One", goal = "Start" }, new { title = "Two", goal = "Go on" } };
        _ai.Answer = new { title = "SQL", description = "d", category = "Development", lectures };
        Assert.Equal(2, (await Json(await ada.PostAsJsonAsync("/api/design/plan", new { topic = "SQL", audience = "Beginners", lectureCount = 3 }))).GetProperty("lectures").GetArrayLength());

        await Refused(ada.PostAsJsonAsync("/api/design/courses", new { title = "SQL", description = "d", category = "Development", priceCents = 0, lectures }));
        await Refused(ada.PostAsJsonAsync("/api/design/courses", new { title = "SQL", description = "d", category = "Magic", priceCents = 5000, lectures }));
        var id = await Id(await ada.PostAsJsonAsync("/api/design/courses", new { title = "SQL", description = "d", category = "Development", priceCents = 5000, lectures }));
        var second = (await Json(ada, $"/api/courses/{id}")).GetProperty("lectures")[1];
        Assert.Equal("Go on", second.GetProperty("goal").GetString());
        var lecture = $"/api/design/courses/{id}/lectures/{second.GetProperty("id").GetString()}";

        _ai.Answer = new { script = "Hello.", slides = new[] { new { title = "Hi", points = new[] { "a" } } } };
        Assert.Equal("Hello.", (await Json(await ada.PostAsJsonAsync($"{lecture}/script", new { }))).GetProperty("script").GetString());
        await Missing(eve.PostAsJsonAsync($"{lecture}/script", new { }));
        var slides = new[] { new { title = "Hi", points = new[] { "a", "b" } } };
        await Succeeds(ada.PutAsJsonAsync($"{lecture}/script", new { script = "My script", slides }));
        await Missing(eve.PutAsJsonAsync($"{lecture}/script", new { script = "x", slides }));
        var saved = (await Json(ada, $"/api/courses/{id}")).GetProperty("lectures")[1];
        Assert.Equal("My script", saved.GetProperty("script").GetString());
        Assert.Equal("b", saved.GetProperty("slides")[0].GetProperty("points")[1].GetString());

        // The script is only for the instructor.
        var first = (await Json(ada, $"/api/courses/{id}")).GetProperty("lectures")[0].GetProperty("id").GetString();
        await Succeeds(ada.PutAsJsonAsync($"/api/courses/{id}/lectures/{first}", new { title = "One", notes = LongNotes }));
        await Succeeds(ada.PutAsJsonAsync($"/api/courses/{id}/lectures/{second.GetProperty("id").GetString()}", new { title = "Two", notes = LongNotes }));
        await Publish(app, ada, id!);
        var bob = await Person(app, "bob@example.com");
        await Buy(bob, id!);
        Assert.DoesNotContain("My script", (await Json(bob, $"/api/learning/courses/{id}")).ToString());
    }

    [Fact]
    public async Task Hosted_videos_play_only_for_buyers_and_are_deleted_when_nothing_uses_them()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 5000);
        var video = $"/api/courses/{id}/lectures/{lecture}/video";
        async Task Upload()
        {
            await Json(await ada.PostAsync(video, null));
            await Succeeds(ada.PostAsync($"{video}/done", null));
        }

        // An upload that never arrived doesn't become the lecture's video.
        await Json(await ada.PostAsync(video, null));
        _videos.State = "pendingupload";
        await Refused(ada.PostAsync($"{video}/done", null));
        _videos.State = "ready";
        await Upload();
        Assert.Equal(["video1"], _videos.Deleted);
        await Publish(app, ada, id);

        var (bob, eve) = (await Person(app, "bob@example.com"), await Person(app, "eve@example.com"));
        await Buy(bob, id);
        var player = $"/api/learning/courses/{id}/lectures/{lecture}/player";
        Assert.Equal("https://player.example.com/video2", (await Json(bob, player)).GetProperty("url").GetString());
        await Missing(eve.GetAsync(player));
        Assert.DoesNotContain("video2", (await Json(bob, $"/api/learning/courses/{id}")).ToString());
        Assert.DoesNotContain("video2", (await Json(app.CreateClient(), $"/api/catalogue/{id}")).ToString());

        // What the instructor says in the video counts for the quiz.
        _videos.Transcript = "Spoken words about indexes.";
        await Json(await bob.PostAsync($"/api/quizzes/courses/{id}/lectures/{lecture}", null));
        Assert.Contains("Spoken words", _ai.Asked[0].GetProperty("material").GetString());

        // Buyers still watch the approved video while a new one waits for review.
        await Upload();
        Assert.Equal("https://player.example.com/video2", (await Json(bob, player)).GetProperty("url").GetString());
        Assert.DoesNotContain("video2", _videos.Deleted);
        await Publish(app, ada, id);
        Assert.Equal("https://player.example.com/video3", (await Json(bob, player)).GetProperty("url").GetString());
        Assert.Contains("video2", _videos.Deleted);
    }

    [Fact]
    public async Task Notes_belong_to_one_student_and_to_lectures_they_can_read()
    {
        await using var app = CreateShop();
        var ada = await Instructor(app, "ada@example.com");
        var (id, lecture) = await Course(ada, 5000);
        await Publish(app, ada, id);
        var (bob, eve) = (await Person(app, "bob@example.com"), await Person(app, "eve@example.com"));
        await Buy(bob, id);
        var path = $"/api/notes/courses/{id}/lectures/{lecture}";

        await Missing(eve.PostAsJsonAsync(path, new { text = "x" }));
        await Refused(bob.PostAsJsonAsync(path, new { text = "" }));
        await Refused(bob.PostAsJsonAsync(path, new { text = new string('x', 2001) }));
        var note = await Id(await bob.PostAsJsonAsync(path, new { text = "Remember this", colour = "pink", videoSeconds = 75 }));
        var listed = (await Json(bob, "/api/notes"))[0];
        Assert.Equal(("Remember this", "pink", 75, "Keys", "SQL"), (listed.GetProperty("text").GetString(), listed.GetProperty("colour").GetString(),
            listed.GetProperty("videoSeconds").GetInt32(), listed.GetProperty("lectureTitle").GetString(), listed.GetProperty("courseTitle").GetString()));

        await Missing(eve.PutAsJsonAsync($"/api/notes/{note}", new { text = "x" }));
        await Missing(eve.DeleteAsync($"/api/notes/{note}"));
        Assert.Equal(0, (await Json(eve, "/api/notes")).GetArrayLength());
        await Succeeds(bob.PutAsJsonAsync($"/api/notes/{note}", new { text = "Changed", colour = "<script>" }));
        var changed = (await Json(bob, path))[0];
        Assert.Equal(("Changed", "pink"), (changed.GetProperty("text").GetString(), changed.GetProperty("colour").GetString()));
        await Succeeds(bob.DeleteAsync($"/api/notes/{note}"));
        Assert.Equal(0, (await Json(bob, path)).GetArrayLength());
    }
}
