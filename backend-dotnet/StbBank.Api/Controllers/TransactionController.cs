using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using StbBank.Api.Data;
using StbBank.Api.DTOs;
using StbBank.Api.Services;

namespace StbBank.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/transactions")]
public class TransactionController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IMemoryCache _cache;
    private readonly TransferService _transferService;
    private readonly IEmailService _emailService;

    public TransactionController(AppDbContext db, IMemoryCache cache, TransferService transferService, IEmailService emailService)
    {
        _db = db;
        _cache = cache;
        _transferService = transferService;
        _emailService = emailService;
    }

    [HttpGet("history/{accountId:int}")]
    public async Task<IActionResult> History(int accountId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var account = await _db.Accounts.FirstOrDefaultAsync(a => a.Id == accountId, cancellationToken);
        if (account is null || account.OwnerId != userId)
        {
            return NotFound(new { message = "Compte introuvable." });
        }

        var items = await _db.Transactions
            .Where(t => t.FromAccountId == accountId || t.ToAccountId == accountId)
            .OrderByDescending(t => t.ExecutedAt)
            .Take(100)
            .Select(t => new
            {
                id = t.Id,
                fromAccountId = t.FromAccountId,
                toAccountId = t.ToAccountId,
                amountCents = t.AmountCents,
                label = t.Label,
                executedAt = t.ExecutedAt
            })
            .ToListAsync(cancellationToken);

        return Ok(items);
    }

    [HttpPost("transfer")]
    public async Task<IActionResult> Transfer([FromBody] TransferRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        if (string.IsNullOrWhiteSpace(request.ToEmail))
        {
            return BadRequest(new { message = "Email destinataire requis." });
        }

        var from = await _db.Accounts.Include(a => a.Owner).FirstOrDefaultAsync(a => a.Id == request.FromAccountId, cancellationToken);
        if (from is null || from.OwnerId != userId)
        {
            return BadRequest(new { message = "Compte source invalide." });
        }

        if (from.Type == "savings")
        {
            return BadRequest(new { message = "Les virements sont interdits depuis un compte epargne." });
        }

        var recipient = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == request.ToEmail.Trim().ToLower(), cancellationToken);
        if (recipient is null)
        {
            return BadRequest(new { message = "Email destinataire invalide." });
        }

        var to = await _db.Accounts.Include(a => a.Owner).FirstOrDefaultAsync(a => a.OwnerId == recipient.Id, cancellationToken);
        if (to is null)
        {
            return BadRequest(new { message = "Compte destinataire introuvable." });
        }

        if (to.OwnerId == userId)
        {
            return BadRequest(new { message = "Virement vers votre propre compte interdit." });
        }

        if (recipient.IsBanned)
        {
            return BadRequest(new { message = "Le destinataire est indisponible." });
        }

        if (request.AmountCents <= 0)
        {
            return BadRequest(new { message = "Le montant doit etre positif." });
        }

        if (from.BalanceCents < request.AmountCents)
        {
            return BadRequest(new { message = "Solde insuffisant." });
        }

        var code = Random.Shared.Next(0, 999999).ToString("D6");
        var cacheKey = $"transfer_verification_{userId}";

        var pending = new PendingTransfer
        {
            Code = code,
            FromAccountId = from.Id,
            ToAccountId = to.Id,
            ToEmail = request.ToEmail.Trim(),
            AmountCents = request.AmountCents,
            Label = string.IsNullOrWhiteSpace(request.Label) ? "Virement" : request.Label.Trim()
        };

        _cache.Set(cacheKey, pending, TimeSpan.FromMinutes(10));

        await _emailService.SendTransferVerificationCodeAsync(from.Owner, code, pending.ToEmail, pending.AmountCents, pending.Label);

        return Ok(new
        {
            message = "Code de verification virement envoye a votre email.",
            email = from.Owner.Email
        });
    }

    [HttpPost("transfer/confirm")]
    public async Task<IActionResult> ConfirmTransfer([FromBody] ConfirmTransferRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            return BadRequest(new { message = "Code de verification requis." });
        }

        var cacheKey = $"transfer_verification_{userId}";
        if (!_cache.TryGetValue(cacheKey, out PendingTransfer? pending) || pending is null)
        {
            return BadRequest(new { message = "Aucun virement en attente ou code expire." });
        }

        if (!string.Equals(pending.Code, request.Code.Trim(), StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Code de verification invalide." });
        }

        var from = await _db.Accounts.Include(a => a.Owner).FirstOrDefaultAsync(a => a.Id == pending.FromAccountId, cancellationToken);
        var to = await _db.Accounts.Include(a => a.Owner).FirstOrDefaultAsync(a => a.Id == pending.ToAccountId, cancellationToken);

        if (from is null || to is null || from.OwnerId != userId)
        {
            return BadRequest(new { message = "Parametres invalides." });
        }

        if (from.BalanceCents < pending.AmountCents)
        {
            return BadRequest(new { message = "Solde insuffisant." });
        }

        try
        {
            var tx = await _transferService.TransferAsync(from, to, pending.AmountCents, pending.Label, cancellationToken);
            _cache.Remove(cacheKey);

            await _emailService.SendTransferReceiptAsync(from.Owner, to.Owner, pending.AmountCents, pending.Label);

            return StatusCode(201, new
            {
                id = tx.Id,
                fromAccountId = tx.FromAccountId,
                toAccountId = tx.ToAccountId,
                amountCents = tx.AmountCents,
                label = tx.Label,
                executedAt = tx.ExecutedAt
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
