namespace StbBank.Api.DTOs;

public record LoginRequest(string Email, string Password, string RecaptchaToken);
public record VerifyCodeRequest(string Email, string Code);
public record RegisterRequest(string Email, string Password);
public record ForgotPasswordRequest(string Email);
public record ResetPasswordRequest(string Email, string Code, string NewPassword);
public record FaceLoginRequest(string Email, string FaceImageBase64, string? FaceSignature, string? FaceSignatureAlt);
public record SaveFaceIdRequest(string? ImageBase64, string? FaceSignature);
public record LoginChallengeResponse(string Message, string Email);
public record TokenResponse(string Token);
