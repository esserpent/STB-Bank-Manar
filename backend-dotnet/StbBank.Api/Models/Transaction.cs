using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace StbBank.Api.Models;

[Table("transaction")]
public class Transaction
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("from_account_id")]
    public int FromAccountId { get; set; }

    [Column("to_account_id")]
    public int ToAccountId { get; set; }

    [Column("amount_cents")]
    public int AmountCents { get; set; }

    [Required]
    [MaxLength(255)]
    [Column("label")]
    public string Label { get; set; } = "Virement";

    [Column("executed_at")]
    public DateTime ExecutedAt { get; set; }

    [ForeignKey(nameof(FromAccountId))]
    public Account FromAccount { get; set; } = null!;

    [ForeignKey(nameof(ToAccountId))]
    public Account ToAccount { get; set; } = null!;
}
