using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StbBank.Api.Data;
using StbBank.Api.Services;

namespace StbBank.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/accounts")]
public class AccountController : ControllerBase
{
    private readonly AppDbContext _db;

    public AccountController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var accounts = await _db.Accounts
            .Where(a => a.OwnerId == userId)
            .Select(a => new
            {
                id = a.Id,
                iban = a.Iban,
                balanceCents = a.BalanceCents,
                type = a.Type,
                typeLabel = a.Type == "savings" ? "Compte Epargne" : "Compte Courant"
            })
            .ToListAsync(cancellationToken);

        return Ok(accounts);
    }
}
