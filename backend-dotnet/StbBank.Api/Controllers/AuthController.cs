using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;
using StbBank.Api.Data;
using StbBank.Api.DTOs;
using StbBank.Api.Models;
using StbBank.Api.Services;

namespace StbBank.Api.Controllers;

[ApiController]
[Route("api")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<User> _passwordHasher;
    private readonly JwtTokenService _jwtTokenService;
    private readonly IRecaptchaService _recaptchaService;
    private readonly IEmailService _emailService;

    public AuthController(
        AppDbContext db,
        IPasswordHasher<User> passwordHasher,
        JwtTokenService jwtTokenService,
        IRecaptchaService recaptchaService,
        IEmailService emailService)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _recaptchaService = recaptchaService;
        _emailService = emailService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var password = request.Password ?? string.Empty;
        var recaptchaToken = request.RecaptchaToken?.Trim() ?? string.Empty;
        var recaptchaEnabled = HttpContext.RequestServices
            .GetRequiredService<IConfiguration>()
            .GetValue<bool?>("Recaptcha:Enabled") ?? true;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return BadRequest(new { message = "Email et mot de passe requis." });
        }

        if (recaptchaEnabled && string.IsNullOrWhiteSpace(recaptchaToken))
        {
            return BadRequest(new { message = "Veuillez valider le reCAPTCHA." });
        }

        if (recaptchaEnabled)
        {
            var recaptchaValid = await _recaptchaService.IsValidAsync(recaptchaToken, HttpContext.Connection.RemoteIpAddress?.ToString(), cancellationToken);
            if (!recaptchaValid)
            {
                return BadRequest(new { message = "reCAPTCHA invalide." });
            }
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Identifiants invalides." });
        }

        var verificationResult = _passwordHasher.VerifyHashedPassword(user, user.Password, password);
        if (verificationResult == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { message = "Identifiants invalides." });
        }

        if (user.IsBanned)
        {
            return StatusCode(403, new { message = "Votre compte est banni. Contactez l'administrateur." });
        }

        var verificationCode = Random.Shared.Next(0, 999999).ToString("D6");
        user.VerificationCode = verificationCode;
        user.VerificationCodeExpiresAt = DateTime.UtcNow.AddMinutes(10);

        await _db.SaveChangesAsync(cancellationToken);
        await _emailService.SendVerificationCodeAsync(user, verificationCode);

        return Ok(new LoginChallengeResponse("Code de verification envoye a votre email.", user.Email));
    }

    [HttpPost("verify-code")]
    [AllowAnonymous]
    public async Task<IActionResult> VerifyCode([FromBody] VerifyCodeRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var code = request.Code?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(code))
        {
            return BadRequest(new { message = "Email et code requis." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Utilisateur non trouve." });
        }

        if (!string.Equals(user.VerificationCode, code, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Code de verification invalide." });
        }

        if (user.VerificationCodeExpiresAt is null || user.VerificationCodeExpiresAt < DateTime.UtcNow)
        {
            return Unauthorized(new { message = "Code de verification expire." });
        }

        user.IsEmailVerified = true;
        user.VerificationCode = null;
        user.VerificationCodeExpiresAt = null;

        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new TokenResponse(_jwtTokenService.Create(user)));
    }

    [HttpPost("face-login")]
    [AllowAnonymous]
    public async Task<IActionResult> FaceLogin([FromBody] FaceLoginRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(request.FaceImageBase64))
        {
            return BadRequest(new { message = "Email et image Face ID requis." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Identifiants invalides." });
        }

        if (user.IsBanned)
        {
            return StatusCode(403, new { message = "Votre compte est banni. Contactez l'administrateur." });
        }

        if (!user.FaceIdEnabled)
        {
            return BadRequest(new { message = "Face ID non configure pour ce compte." });
        }

        var incomingBinary = FaceIdHelper.ExtractImageBinary(request.FaceImageBase64);
        var storedBinary = FaceIdHelper.ExtractImageBinary(user.ProfilePhotoData ?? string.Empty);

        if (incomingBinary is null || storedBinary is null)
        {
            return BadRequest(new { message = "Image Face ID invalide." });
        }

        var incomingHash = FaceIdHelper.ComputeSha256(incomingBinary);
        var storedHash = FaceIdHelper.ComputeSha256(storedBinary);

        var incomingSignature = FaceIdHelper.IsDHashSignature(request.FaceSignature) ? request.FaceSignature! : null;
        var incomingSignatureAlt = FaceIdHelper.IsDHashSignature(request.FaceSignatureAlt) ? request.FaceSignatureAlt! : null;
        var storedSignature = FaceIdHelper.IsDHashSignature(user.FaceIdHash) ? user.FaceIdHash : null;
        var storedLegacySha256 = IsSha256Hex(user.FaceIdHash) ? user.FaceIdHash!.ToLowerInvariant() : null;

        if (storedSignature is not null)
        {
            var candidates = new[] { incomingSignature, incomingSignatureAlt }.Where(v => v is not null).ToList();
            if (candidates.Count == 0)
            {
                return Unauthorized(new { message = "Face ID non reconnue." });
            }

            var bestDistance = candidates
                .Select(c => FaceIdHelper.HammingDistance(storedSignature, c!))
                .Where(d => d.HasValue)
                .Select(d => d!.Value)
                .DefaultIfEmpty(int.MaxValue)
                .Min();

            if (bestDistance > FaceIdHelper.MaxHammingDistance)
            {
                return Unauthorized(new { message = "Face ID non reconnue." });
            }
        }
        else if (storedLegacySha256 is not null)
        {
            var candidates = new[] { incomingSignature, incomingSignatureAlt }.Where(v => v is not null).ToList();
            if (candidates.Count == 0)
            {
                return Unauthorized(new { message = "Face ID non reconnue." });
            }

            var incomingCandidateHashes = candidates
                .Select(s => FaceIdHelper.ComputeSha256(System.Text.Encoding.UTF8.GetBytes(s!)))
                .ToHashSet(StringComparer.Ordinal);

            if (!incomingCandidateHashes.Contains(storedLegacySha256))
            {
                return Unauthorized(new { message = "Face ID non reconnue." });
            }
        }
        else if (!string.Equals(storedHash, incomingHash, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Face ID non reconnue." });
        }

        return Ok(new TokenResponse(_jwtTokenService.Create(user)));
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var password = request.Password ?? string.Empty;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return BadRequest(new { message = "Email et mot de passe requis." });
        }

        var existing = await _db.Users.AnyAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (existing)
        {
            return Conflict(new { message = "Email deja utilise." });
        }

        var user = new User
        {
            Email = email,
            Roles = new List<string> { "ROLE_USER" },
            IsBanned = false,
            IsEmailVerified = false,
            FaceIdEnabled = false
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

        return StatusCode(201, new { message = "Inscription reussie." });
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email))
        {
            return BadRequest(new { message = "Email requis." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (user is null || user.IsBanned)
        {
            // Do not leak account existence.
            return Ok(new { message = "Si le compte existe, un code de reinitialisation a ete envoye par email." });
        }

        var resetCode = Random.Shared.Next(0, 999999).ToString("D6");
        user.VerificationCode = resetCode;
        user.VerificationCodeExpiresAt = DateTime.UtcNow.AddMinutes(10);

        await _db.SaveChangesAsync(cancellationToken);
        await _emailService.SendPasswordResetCodeAsync(user, resetCode);

        return Ok(new { message = "Si le compte existe, un code de reinitialisation a ete envoye par email." });
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var code = request.Code?.Trim() ?? string.Empty;
        var newPassword = request.NewPassword ?? string.Empty;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(newPassword))
        {
            return BadRequest(new { message = "Email, code et nouveau mot de passe requis." });
        }

        if (newPassword.Length < 8)
        {
            return BadRequest(new { message = "Le nouveau mot de passe doit contenir au moins 8 caracteres." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower(), cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Code de reinitialisation invalide." });
        }

        if (!string.Equals(user.VerificationCode, code, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Code de reinitialisation invalide." });
        }

        if (user.VerificationCodeExpiresAt is null || user.VerificationCodeExpiresAt < DateTime.UtcNow)
        {
            return Unauthorized(new { message = "Code de reinitialisation expire." });
        }

        user.Password = _passwordHasher.HashPassword(user, newPassword);
        user.VerificationCode = null;
        user.VerificationCodeExpiresAt = null;

        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new { message = "Mot de passe reinitialise avec succes." });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Utilisateur non trouve." });
        }

        return Ok(new
        {
            id = user.Id,
            email = user.Email,
            roles = user.Roles,
            isBanned = user.IsBanned,
            profilePhotoPath = user.ProfilePhotoPath,
            profilePhotoData = user.ProfilePhotoData,
            faceIdEnabled = user.FaceIdEnabled
        });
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

    private static bool IsSha256Hex(string? value)
    {
        return !string.IsNullOrWhiteSpace(value) && Regex.IsMatch(value, "^[a-fA-F0-9]{64}$");
    }
}
