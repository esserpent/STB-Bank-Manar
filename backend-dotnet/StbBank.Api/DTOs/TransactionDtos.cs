namespace StbBank.Api.DTOs;

public record TransferRequest(int FromAccountId, string ToEmail, int AmountCents, string? Label);
public record ConfirmTransferRequest(string Code);
public class PendingTransfer
{
    public string Code { get; set; } = string.Empty;
    public int FromAccountId { get; set; }
    public int ToAccountId { get; set; }
    public string ToEmail { get; set; } = string.Empty;
    public int AmountCents { get; set; }
    public string Label { get; set; } = "Virement";
}
