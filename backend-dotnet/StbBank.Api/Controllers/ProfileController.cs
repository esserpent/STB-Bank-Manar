using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StbBank.Api.Data;
using StbBank.Api.DTOs;
using StbBank.Api.Services;

namespace StbBank.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/me")]
public class ProfileController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProfileController(AppDbContext db)
    {
        _db = db;
    }

    [HttpPost("face-id")]
    public async Task<IActionResult> SaveFaceId([FromBody] SaveFaceIdRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var hasExistingPhoto = !string.IsNullOrWhiteSpace(user.ProfilePhotoPath) || !string.IsNullOrWhiteSpace(user.ProfilePhotoData);
        var validSignature = FaceIdHelper.IsDHashSignature(request.FaceSignature) ? request.FaceSignature : null;

        if (hasExistingPhoto && string.IsNullOrWhiteSpace(request.ImageBase64))
        {
            user.FaceIdEnabled = true;
            if (validSignature is not null)
            {
                user.FaceIdHash = validSignature;
            }

            await _db.SaveChangesAsync(cancellationToken);
            return Ok(new
            {
                message = "Face ID active avec la photo de profil existante.",
                profilePhotoPath = user.ProfilePhotoPath,
                profilePhotoData = user.ProfilePhotoData,
                faceIdEnabled = true
            });
        }

        if (string.IsNullOrWhiteSpace(request.ImageBase64))
        {
            return BadRequest(new { message = "Image de profil requise." });
        }

        var binary = FaceIdHelper.ExtractImageBinary(request.ImageBase64);
        if (binary is null)
        {
            return BadRequest(new { message = "Image invalide." });
        }

        user.ProfilePhotoData = request.ImageBase64;
        user.ProfilePhotoPath = null;
        user.FaceIdHash = validSignature;
        user.FaceIdEnabled = true;

        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            message = hasExistingPhoto ? "Photo Face ID remplacee avec succes." : "Face ID configure avec succes.",
            profilePhotoPath = user.ProfilePhotoPath,
            profilePhotoData = user.ProfilePhotoData,
            faceIdEnabled = true
        });
    }

    [HttpDelete("face-id")]
    public async Task<IActionResult> DisableFaceId(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (userId is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "Non authentifie." });
        }

        user.FaceIdEnabled = false;
        user.FaceIdHash = null;

        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new { message = "Face ID desactive." });
    }
}
