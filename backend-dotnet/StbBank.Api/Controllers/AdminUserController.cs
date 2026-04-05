using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StbBank.Api.Data;
using StbBank.Api.Models;
using StbBank.Api.Services;

namespace StbBank.Api.Controllers;

[ApiController]
[Authorize(Policy = "AdminOnly")]
[Route("api/admin/users")]
public class AdminUserController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<User> _passwordHasher;

    public AdminUserController(AppDbContext db, IPasswordHasher<User> passwordHasher)
    {
        _db = db;
        _passwordHasher = passwordHasher;
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var users = await _db.Users
            .OrderBy(u => u.Id)
            .Select(u => new
            {
                id = u.Id,
                email = u.Email,
                roles = u.Roles,
                isBanned = u.IsBanned,
                isEmailVerified = u.IsEmailVerified,
                faceIdEnabled = u.FaceIdEnabled,
                accountsCount = u.Accounts.Count,
                totalBalanceCents = u.Accounts.Select(a => (int?)a.BalanceCents).Sum() ?? 0
            })
            .ToListAsync(cancellationToken);

        return Ok(users);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAdminUserRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var password = request.Password ?? string.Empty;
        var roles = request.Roles?.Count > 0 ? request.Roles : new List<string> { "ROLE_USER" };

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return BadRequest(new { message = "Email et mot de passe requis." });
        }

        var exists = await _db.Users.AnyAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (exists)
        {
            return Conflict(new { message = "Email deja utilise." });
        }

        var user = new User
        {
            Email = email,
            Roles = roles,
            IsBanned = false,
            IsEmailVerified = true
        };
        user.Password = _passwordHasher.HashPassword(user, password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync(cancellationToken);

        var account = new Account
        {
            OwnerId = user.Id,
            Iban = await GenerateUniqueIbanAsync(cancellationToken),
            BalanceCents = 0,
            Type = "checking"
        };

        _db.Accounts.Add(account);
        await _db.SaveChangesAsync(cancellationToken);

        return StatusCode(201, new { message = "Utilisateur cree.", id = user.Id });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateAdminUserRequest request, CancellationToken cancellationToken)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null)
        {
            return NotFound(new { message = "Utilisateur introuvable." });
        }

        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var email = request.Email.Trim();
            var emailUsed = await _db.Users.AnyAsync(u => u.Id != id && u.Email.ToLower() == email.ToLower(), cancellationToken);
            if (emailUsed)
            {
                return Conflict(new { message = "Email deja utilise." });
            }
            user.Email = email;
        }

        if (request.Roles is { Count: > 0 })
        {
            user.Roles = request.Roles;
        }

        if (!string.IsNullOrWhiteSpace(request.Password))
        {
            user.Password = _passwordHasher.HashPassword(user, request.Password);
        }

        await _db.SaveChangesAsync(cancellationToken);
        return Ok(new { message = "Utilisateur mis a jour." });
    }

    [HttpPatch("{id:int}/ban")]
    public async Task<IActionResult> ToggleBan(int id, [FromBody] ToggleBanRequest request, CancellationToken cancellationToken)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null)
        {
            return NotFound(new { message = "Utilisateur introuvable." });
        }

        user.IsBanned = request.IsBanned;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new { message = request.IsBanned ? "Utilisateur banni." : "Utilisateur debanni." });
    }

    [HttpPatch("{id:int}/balance")]
    public async Task<IActionResult> UpdateBalance(int id, [FromBody] UpdateBalanceRequest request, CancellationToken cancellationToken)
    {
        if (request.BalanceCents < 0)
        {
            return BadRequest(new { message = "Le solde doit etre positif." });
        }

        var account = await _db.Accounts
            .Where(a => a.OwnerId == id)
            .OrderBy(a => a.Type == "checking" ? 0 : 1)
            .ThenBy(a => a.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (account is null)
        {
            account = new Account
            {
                OwnerId = id,
                Iban = await GenerateUniqueIbanAsync(cancellationToken),
                BalanceCents = 0,
                Type = "checking"
            };
            _db.Accounts.Add(account);
        }

        account.BalanceCents = request.BalanceCents;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new { message = "Solde mis a jour." });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var currentAdminId = User.GetUserId();
        if (currentAdminId == id)
        {
            return BadRequest(new { message = "Vous ne pouvez pas supprimer votre propre compte." });
        }

        var user = await _db.Users
            .Include(u => u.Accounts)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

        if (user is null)
        {
            return NotFound(new { message = "Utilisateur introuvable." });
        }

        if (user.Roles.Contains("ROLE_ADMIN"))
        {
            return BadRequest(new { message = "Suppression d'un administrateur interdite." });
        }

        var accountIds = user.Accounts.Select(a => a.Id).ToList();
        if (accountIds.Count > 0)
        {
            var transactions = await _db.Transactions
                .Where(t => accountIds.Contains(t.FromAccountId) || accountIds.Contains(t.ToAccountId))
                .ToListAsync(cancellationToken);

            _db.Transactions.RemoveRange(transactions);
            _db.Accounts.RemoveRange(user.Accounts);
        }

        _db.Users.Remove(user);
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new { message = "Utilisateur supprime." });
    }

    private async Task<string> GenerateUniqueIbanAsync(CancellationToken cancellationToken)
    {
        while (true)
        {
            var randomHex = Convert.ToHexString(Guid.NewGuid().ToByteArray()).ToUpperInvariant();
            var iban = "TN59STB" + randomHex[..20];
            var exists = await _db.Accounts.AnyAsync(a => a.Iban == iban, cancellationToken);
            if (!exists)
            {
                return iban;
            }
        }
    }
}

public record CreateAdminUserRequest(string Email, string Password, List<string>? Roles);
public record UpdateAdminUserRequest(string? Email, string? Password, List<string>? Roles);
public record ToggleBanRequest(bool IsBanned);
public record UpdateBalanceRequest(int BalanceCents);
