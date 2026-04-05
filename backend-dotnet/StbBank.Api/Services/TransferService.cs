using Microsoft.EntityFrameworkCore;
using StbBank.Api.Data;
using StbBank.Api.Models;

namespace StbBank.Api.Services;

public class TransferService
{
    private readonly AppDbContext _db;

    public TransferService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Transaction> TransferAsync(Account from, Account to, int amountCents, string label, CancellationToken cancellationToken = default)
    {
        if (amountCents <= 0)
        {
            throw new InvalidOperationException("Le montant doit etre positif.");
        }

        if (from.Type == "savings")
        {
            throw new InvalidOperationException("Les virements sont interdits depuis un compte epargne.");
        }

        if (from.Id == to.Id)
        {
            throw new InvalidOperationException("Le compte source et destination doivent etre differents.");
        }

        if (from.BalanceCents < amountCents)
        {
            throw new InvalidOperationException("Solde insuffisant.");
        }

        await using var txDb = await _db.Database.BeginTransactionAsync(cancellationToken);

        from.BalanceCents -= amountCents;
        to.BalanceCents += amountCents;

        var tx = new Transaction
        {
            FromAccountId = from.Id,
            ToAccountId = to.Id,
            AmountCents = amountCents,
            Label = string.IsNullOrWhiteSpace(label) ? "Virement" : label,
            ExecutedAt = DateTime.UtcNow
        };

        _db.Transactions.Add(tx);
        await _db.SaveChangesAsync(cancellationToken);
        await txDb.CommitAsync(cancellationToken);

        return tx;
    }
}
