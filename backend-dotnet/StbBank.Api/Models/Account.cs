using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace StbBank.Api.Models;

[Table("account")]
public class Account
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(34)]
    [Column("iban")]
    public string Iban { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    [Column("type")]
    public string Type { get; set; } = "checking";

    [Column("balance_cents")]
    public int BalanceCents { get; set; }

    [Column("owner_id")]
    public int OwnerId { get; set; }

    public User Owner { get; set; } = null!;

    [InverseProperty(nameof(Transaction.FromAccount))]
    public ICollection<Transaction> OutgoingTransactions { get; set; } = new List<Transaction>();

    [InverseProperty(nameof(Transaction.ToAccount))]
    public ICollection<Transaction> IncomingTransactions { get; set; } = new List<Transaction>();
}
