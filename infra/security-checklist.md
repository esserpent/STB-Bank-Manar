# Security Checklist

- JWT stateless auth active on `/api/*` (except `/api/login` and `/api/register`).
- Password hashing configured with ASP.NET Identity `IPasswordHasher`.
- Entity Framework Core + parameterized queries protect against SQL injection by default.
- CORS restricted to frontend origin via `CORS_ALLOW_ORIGIN`.
- Input validation handled at API layer with DTO validation and controller checks.
- Add rate limiting for login and transfer endpoints.
- Add 2FA for sensitive operations (wire transfer confirmation).
- Add CSRF protection for cookie-based auth mode if introduced later.
- Sanitize user-generated labels and frontend rendering to reduce XSS risk.
