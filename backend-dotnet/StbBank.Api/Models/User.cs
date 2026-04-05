using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace StbBank.Api.Models;

[Table("user")]
public class User
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(180)]
    [Column("email")]
    public string Email { get; set; } = string.Empty;

    [Required]
    [Column("roles", TypeName = "json")]
    public List<string> Roles { get; set; } = new() { "ROLE_USER" };

    [Required]
    [MaxLength(255)]
    [Column("password")]
    public string Password { get; set; } = string.Empty;

    [Column("is_banned")]
    public bool IsBanned { get; set; }

    [Column("is_email_verified")]
    public bool IsEmailVerified { get; set; }

    [MaxLength(6)]
    [Column("verification_code")]
    public string? VerificationCode { get; set; }

    [Column("verification_code_expires_at")]
    public DateTime? VerificationCodeExpiresAt { get; set; }

    [MaxLength(255)]
    [Column("profile_photo_path")]
    public string? ProfilePhotoPath { get; set; }

    [Column("profile_photo_data", TypeName = "longtext")]
    public string? ProfilePhotoData { get; set; }

    [MaxLength(64)]
    [Column("face_id_hash")]
    public string? FaceIdHash { get; set; }

    [Column("face_id_enabled")]
    public bool FaceIdEnabled { get; set; }

    public ICollection<Account> Accounts { get; set; } = new List<Account>();
}
