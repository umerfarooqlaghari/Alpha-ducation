using AlphaDucation.Api.Configuration;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Controllers;

/// <summary>Anyone can read this, so it says no more than whether the API and its cache work.</summary>
[ApiController]
[Route("api/[controller]")]
public sealed class HealthController : ControllerBase
{
    private readonly UpstashRedisOptions _redisOptions;
    private readonly ICacheService _cache;

    public HealthController(IOptions<UpstashRedisOptions> redisOptions, ICacheService cache)
    {
        _redisOptions = redisOptions.Value;
        _cache = cache;
    }

    [HttpGet]
    public async Task<IActionResult> Get() => Ok(new
    {
        status = "healthy",
        services = new
        {
            upstashRedis = !_redisOptions.IsConfigured ? "in-memory-fallback" : await _cache.IsWorkingAsync() ? "connected" : "unreachable"
        }
    });
}
