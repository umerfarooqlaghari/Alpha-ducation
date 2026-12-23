using AlphaDucation.Api.Configuration;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;

namespace AlphaDucation.Api.Services;

public interface IR2StorageService
{
    bool IsConfigured { get; }
    Task<string> UploadAsync(string key, Stream content, string contentType, CancellationToken cancellationToken = default);
    Task<Stream> DownloadAsync(string key, CancellationToken cancellationToken = default);
    Task DeleteAsync(string key, CancellationToken cancellationToken = default);
    string GetPresignedUrl(string key, TimeSpan expiry, HttpVerb verb = HttpVerb.GET);
}

public sealed class R2StorageService : IR2StorageService, IDisposable
{
    private readonly CloudflareR2Options _options;
    private readonly AmazonS3Client? _s3Client;

    public R2StorageService(IOptions<CloudflareR2Options> options)
    {
        _options = options.Value;

        if (_options.IsConfigured)
        {
            var credentials = new BasicAWSCredentials(_options.AccessKeyId, _options.SecretAccessKey);
            var config = new AmazonS3Config
            {
                ServiceURL = _options.Endpoint,
                ForcePathStyle = true,
                RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
                ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED
            };

            _s3Client = new AmazonS3Client(credentials, config);
        }
    }

    public bool IsConfigured => _options.IsConfigured;

    private AmazonS3Client EnsureClient()
    {
        if (_s3Client is null)
        {
            throw new InvalidOperationException(
                "Cloudflare R2 is not configured. Set CloudflareR2__AccountId, CloudflareR2__AccessKeyId, CloudflareR2__SecretAccessKey, and CloudflareR2__BucketName.");
        }

        return _s3Client;
    }

    public async Task<string> UploadAsync(
        string key,
        Stream content,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        var client = EnsureClient();
        var request = new PutObjectRequest
        {
            BucketName = _options.BucketName,
            Key = key,
            InputStream = content,
            ContentType = contentType,
            DisablePayloadSigning = true,
            DisableDefaultChecksumValidation = true
        };

        await client.PutObjectAsync(request, cancellationToken);

        return string.IsNullOrWhiteSpace(_options.PublicUrl)
            ? key
            : $"{_options.PublicUrl.TrimEnd('/')}/{key.TrimStart('/')}";
    }

    public async Task<Stream> DownloadAsync(string key, CancellationToken cancellationToken = default)
    {
        var client = EnsureClient();
        var response = await client.GetObjectAsync(_options.BucketName, key, cancellationToken);
        return response.ResponseStream;
    }

    public async Task DeleteAsync(string key, CancellationToken cancellationToken = default)
    {
        var client = EnsureClient();
        await client.DeleteObjectAsync(_options.BucketName, key, cancellationToken);
    }

    public string GetPresignedUrl(string key, TimeSpan expiry, HttpVerb verb = HttpVerb.GET)
    {
        var client = EnsureClient();
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = key,
            Verb = verb,
            Expires = DateTime.UtcNow.Add(expiry)
        };

        return client.GetPreSignedURL(request);
    }

    public void Dispose()
    {
        _s3Client?.Dispose();
    }
}
