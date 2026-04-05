using System.Net;
using System.Net.Mail;
using StbBank.Api.Models;

namespace StbBank.Api.Services;

public interface IEmailService
{
    Task SendVerificationCodeAsync(User user, string code);
    Task SendPasswordResetCodeAsync(User user, string code);
    Task SendTransferVerificationCodeAsync(User user, string code, string toEmail, int amountCents, string label);
    Task SendTransferReceiptAsync(User fromUser, User toUser, int amountCents, string label);
}

public class EmailService : IEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration configuration, ILogger<EmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendVerificationCodeAsync(User user, string code)
    {
        var subject = "Code de vérification STB Bank";
        var body = $@"
Bonjour {user.Email},

Votre code de vérification est : <strong>{code}</strong>

Ce code expire dans 10 minutes.

Merci,
STB Bank Team";

        await SendEmailAsync(user.Email, subject, body);
    }

    public async Task SendPasswordResetCodeAsync(User user, string code)
    {
        var subject = "Réinitialisation mot de passe STB Bank";
        var body = $@"
Bonjour {user.Email},

Votre code de réinitialisation est : <strong>{code}</strong>

Ce code expire dans 10 minutes.

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.

Merci,
STB Bank Team";

        await SendEmailAsync(user.Email, subject, body);
    }

    public async Task SendTransferVerificationCodeAsync(User user, string code, string toEmail, int amountCents, string label)
    {
        var amountEur = (amountCents / 100.0).ToString("F2");
        var subject = "Code de confirmation de virement STB Bank";
        var body = $@"
Bonjour {user.Email},

Vous avez demandé un virement de {amountEur} EUR vers {toEmail}.
Libellé : {label}

Code de confirmation : <strong>{code}</strong>

Ce code expire dans 10 minutes.

Merci,
STB Bank Team";

        await SendEmailAsync(user.Email, subject, body);
    }

    public async Task SendTransferReceiptAsync(User fromUser, User toUser, int amountCents, string label)
    {
        var amountEur = (amountCents / 100.0).ToString("F2");
        var subject = "Confirmation de virement STB Bank";
        var body = $@"
Bonjour {fromUser.Email},

Votre virement de {amountEur} EUR vers {toUser.Email} a bien été confirmé.
Libellé : {label}

Merci,
STB Bank Team";

        await SendEmailAsync(fromUser.Email, subject, body);
    }

    private async Task SendEmailAsync(string to, string subject, string body)
    {
        var smtpHost = FirstNonEmpty(_configuration["Email:SmtpHost"], Environment.GetEnvironmentVariable("SMTP_HOST"));
        var smtpPortRaw = FirstNonEmpty(_configuration["Email:SmtpPort"], Environment.GetEnvironmentVariable("SMTP_PORT"));
        var smtpPort = int.TryParse(smtpPortRaw, out var parsedPort) ? parsedPort : 587;
        var smtpUser = FirstNonEmpty(_configuration["Email:SmtpUser"], Environment.GetEnvironmentVariable("SMTP_USER"));
        var smtpPassword = FirstNonEmpty(_configuration["Email:SmtpPassword"], Environment.GetEnvironmentVariable("SMTP_PASSWORD"));
        var fromEmail = FirstNonEmpty(_configuration["Email:FromEmail"], Environment.GetEnvironmentVariable("SMTP_FROM_EMAIL"), smtpUser);

        if (string.IsNullOrWhiteSpace(smtpHost))
        {
            _logger.LogWarning("Email service not configured. Email to {Email} not sent: {Subject}", to, subject);
            return;
        }

        try
        {
            using var client = new SmtpClient(smtpHost, smtpPort)
            {
                EnableSsl = true,
                Credentials = new NetworkCredential(smtpUser, smtpPassword)
            };

            using var message = new MailMessage(fromEmail ?? "noreply@stbbank.local", to)
            {
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            await client.SendMailAsync(message);
            _logger.LogInformation("Email sent to {Email}: {Subject}", to, subject);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email to {Email}: {Subject}", to, subject);
        }
    }

    private static string? FirstNonEmpty(params string?[] values)
    {
        foreach (var value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value;
            }
        }

        return null;
    }
}
