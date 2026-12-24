using System.Text.Json;
using Microsoft.Extensions.Caching.Distributed;

namespace AlphaDucation.Api.Services;

public interface ICacheService
{
    /// <summary>False when the cache can't be reached.</summary>
    Task<bool> IsWorkingAsync();
    Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default);
    Task SetAsync<T>(string key, T value, TimeSpan? expiry = null, CancellationToken cancellationToken = default);
    Task RemoveAsync(string key, CancellationToken cancellationToken = default);
}

/// <summary>A cache that is down behaves like an empty one, so pages still load from the database.</summary>
public sealed class CacheService : ICacheService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly IDistributedCache _cache;
    private readonly ILogger<CacheService> _logger;

    public CacheService(IDistributedCache cache, ILogger<CacheService> logger)
    {
        _cache = cache;
        _logger = logger;
    }

    public Task<bool> IsWorkingAsync() => TryAsync(() => _cache.GetAsync("health"));

    public async Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        byte[]? payload = null;
        await TryAsync(async () => payload = await _cache.GetAsync(key, cancellationToken));
        return payload is null ? default : JsonSerializer.Deserialize<T>(payload, JsonOptions);
    }

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? expiry = null,
        CancellationToken cancellationToken = default)
    {
        var options = new DistributedCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = expiry ?? TimeSpan.FromMinutes(10)
        };
        return TryAsync(() => _cache.SetAsync(key, JsonSerializer.SerializeToUtf8Bytes(value, JsonOptions), options, cancellationToken));
    }

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default) =>
        TryAsync(() => _cache.RemoveAsync(key, cancellationToken));

    private async Task<bool> TryAsync(Func<Task> call)
    {
        try
        {
            await call();
            return true;
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            _logger.LogWarning(exception, "The cache can't be reached");
            return false;
        }
    }
}
