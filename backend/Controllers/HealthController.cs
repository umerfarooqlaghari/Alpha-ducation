using AlphaDucation.Api.Configuration;
using AlphaDucation.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class HealthController : ControllerBase
{
    private readonly ICloudflareD1Service _d1Service;
    private readonly IR2StorageService _r2Storage;
    private readonly ICloudflareQueueService _queueService;
    private readonly UpstashRedisOptions _redisOptions;

    public HealthController(
        ICloudflareD1Service d1Service,
        IR2StorageService r2Storage,
        ICloudflareQueueService queueService,
        IOptions<UpstashRedisOptions> redisOptions)
    {
        _d1Service = d1Service;
        _r2Storage = r2Storage;
        _queueService = queueService;
        _redisOptions = redisOptions.Value;
    }

    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new
        {
            status = "healthy",
            timestampUtc = DateTime.UtcNow,
            services = new
            {
                cloudflareD1 = _d1Service.IsConfigured ? "configured" : "local-sqlite-fallback",
                cloudflareR2 = _r2Storage.IsConfigured ? "configured" : "not-configured",
                cloudflareQueue = _queueService.IsConfigured ? "configured" : "not-configured",
                upstashRedis = _redisOptions.IsConfigured ? "configured" : "in-memory-fallback"
            }
        });
    }
}
