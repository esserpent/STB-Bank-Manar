using System.Security.Claims;

namespace StbBank.Api.Services;

public static class UserClaimsExtensions
{
    public static int? GetUserId(this ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? principal.FindFirstValue("sub");

        return int.TryParse(sub, out var id) ? id : null;
    }
}
