using System.Security.Claims;
using System.Text;
using AlphaDucation.Api.Configuration;
using AlphaDucation.Api.Data;
using AlphaDucation.Api.Models;
using AlphaDucation.Api.Services;
using DotNetEnv;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

// Load local .env file if present (does not overwrite existing OS environment variables)
var envPath = Path.Combine(Directory.GetCurrentDirectory(), ".env");
if (File.Exists(envPath))
{
    Env.Load(envPath);
}

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(options =>
{
    // The longest lecture is far below this. The default of 30 MB would let a few requests fill the container's memory.
    options.Limits.MaxRequestBodySize = 256 * 1024;
    options.AddServerHeader = false;
});

// Bind strongly-typed configuration options
builder.Services.Configure<CloudflareOptions>(builder.Configuration.GetSection(CloudflareOptions.SectionName));
builder.Services.Configure<UpstashRedisOptions>(builder.Configuration.GetSection(UpstashRedisOptions.SectionName));
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.Configure<GoogleOptions>(builder.Configuration.GetSection(GoogleOptions.SectionName));
builder.Services.Configure<AppleOptions>(builder.Configuration.GetSection(AppleOptions.SectionName));

// Database: EF Core with Postgres
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException("ConnectionStrings__DefaultConnection must be set to a Postgres connection string, for example in backend/.env.");
}

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(connectionString));

// ASP.NET Core Identity
builder.Services
    .AddIdentity<ApplicationUser, IdentityRole>(options =>
    {
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = false;
        options.Password.RequiredLength = 8;
        options.User.RequireUniqueEmail = true;
    })
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders();

// JWT Authentication
var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
if (string.IsNullOrWhiteSpace(jwtOptions.Key) || jwtOptions.Key.Length < 32)
{
    throw new InvalidOperationException("Jwt__Key must be configured with at least 32 characters.");
}

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256]
        };
        // Someone can sign up with another person's address. When the owner then logs in with Google or Apple, the
        // stranger's password stops working, and this makes the logins they already have stop working too.
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var users = context.HttpContext.RequestServices.GetRequiredService<UserManager<ApplicationUser>>();
                var tokens = context.HttpContext.RequestServices.GetRequiredService<ITokenService>();
                var user = await users.FindByIdAsync(context.Principal!.FindFirstValue(ClaimTypes.NameIdentifier) ?? "");
                if (user is null || !tokens.IsCurrent(context.Principal!, user))
                {
                    context.Fail("The account changed after this login.");
                }
            }
        };
    });

builder.Services.AddAuthorization();

// Caching: Upstash Redis when configured, falling back to in-memory distributed cache locally
var redisOptions = builder.Configuration.GetSection(UpstashRedisOptions.SectionName).Get<UpstashRedisOptions>()
    ?? new UpstashRedisOptions();

if (redisOptions.IsConfigured)
{
    builder.Services.AddStackExchangeRedisCache(options =>
    {
        options.ConfigurationOptions = redisOptions.ToConfiguration();
        options.InstanceName = redisOptions.InstanceName;
    });
}
else
{
    builder.Services.AddDistributedMemoryCache();
}

// Cloud & application services
builder.Services.AddHttpClient<ICloudflareD1Service, CloudflareD1Service>();
builder.Services.AddHttpClient<ICloudflareQueueService, CloudflareQueueService>();
builder.Services.AddHttpClient<IGoogleSignInService, GoogleSignInService>();
builder.Services.AddHttpClient<IAppleSignInService, AppleSignInService>();
builder.Services.AddHttpClient<IEmailService, EmailService>();
builder.Services.AddHttpClient<IAiService, AiService>(client => client.Timeout = TimeSpan.FromSeconds(75));
builder.Services.AddHttpClient<IVideoService, VideoService>(client => client.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddHttpClient<IStripeService, StripeService>();
builder.Services.AddScoped<PurchaseService>();
builder.Services.AddScoped<UsageLimiter>();
builder.Services.AddScoped<Lessons>();
builder.Services.AddSingleton<IR2StorageService, R2StorageService>();
builder.Services.AddScoped<ICacheService, CacheService>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddHostedService<LibraryImporter>();

// CORS for frontend & admin Next.js apps
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000", "http://localhost:3001"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("AppClients", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

builder.Services.AddControllers();

var app = builder.Build();

// shortcut: instances starting at once can race on a new migration, move this to a deploy step when running several
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.Migrate();
}

app.UseCors("AppClients");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

public partial class Program;
