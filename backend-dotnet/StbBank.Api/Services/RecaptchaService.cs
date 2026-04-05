using System.Text.Json;

namespace StbBank.Api.Services;

public interface IRecaptchaService
{
    Task<bool> IsValidAsync(string token, string? remoteIp, CancellationToken cancellationToken = default);
}

public class RecaptchaService : IRecaptchaService
{
    private readonly IConfiguration _configuration;
    private readonly IHttpClientFactory _httpClientFactory;

    public RecaptchaService(IConfiguration configuration, IHttpClientFactory httpClientFactory)
    {
        _configuration = configuration;
        _httpClientFactory = httpClientFactory;
    }

    public async Task<bool> IsValidAsync(string token, string? remoteIp, CancellationToken cancellationToken = default)
    {
        var enabled = _configuration.GetValue<bool?>("Recaptcha:Enabled") ?? true;
        if (!enabled)
        {
            return true;
        }

        var secret = _configuration["Recaptcha:Secret"];
        if (string.IsNullOrWhiteSpace(secret) || secret.Contains("RECAPTCHA_SECRET_KEY", StringComparison.OrdinalIgnoreCase) || secret.StartsWith("${", StringComparison.Ordinal))
        {
            return true;
        }

        using var content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["secret"] = secret,
            ["response"] = token,
            ["remoteip"] = remoteIp ?? string.Empty
        });

        var client = _httpClientFactory.CreateClient();
        var response = await client.PostAsync("https://www.google.com/recaptcha/api/siteverify", content, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            return false;
        }

        var json = await response.Content.ReadAsStringAsync(cancellationToken);
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.TryGetProperty("success", out var success) && success.GetBoolean();
    }
}
