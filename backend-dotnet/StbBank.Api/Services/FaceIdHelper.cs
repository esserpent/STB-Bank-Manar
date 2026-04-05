using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace StbBank.Api.Services;

public static class FaceIdHelper
{
    public const int MaxImageBytes = 5 * 1024 * 1024;
    public const int MaxHammingDistance = 24;

    public static bool IsDHashSignature(string? hash)
        => !string.IsNullOrWhiteSpace(hash) && Regex.IsMatch(hash, "^[01]{64}$");

    public static int? HammingDistance(string left, string right)
    {
        if (left.Length != right.Length)
        {
            return null;
        }

        var distance = 0;
        for (var i = 0; i < left.Length; i++)
        {
            if (left[i] != right[i])
            {
                distance++;
            }
        }

        return distance;
    }

    public static byte[]? ExtractImageBinary(string base64)
    {
        if (string.IsNullOrWhiteSpace(base64))
        {
            return null;
        }

        var parts = base64.Split(',', 2);
        var encoded = parts.Length == 2 ? parts[1] : parts[0];

        try
        {
            var binary = Convert.FromBase64String(encoded);
            if (binary.Length == 0 || binary.Length > MaxImageBytes)
            {
                return null;
            }

            return binary;
        }
        catch
        {
            return null;
        }
    }

    public static string ComputeSha256(byte[] binary)
    {
        var hash = SHA256.HashData(binary);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
