# STB Bank - Backend C# .NET Migration

Ce dossier contient le backend principal de l'application en C# .NET 8.

## Stack
- ASP.NET Core Web API
- Entity Framework Core + Pomelo MySQL
- JWT Bearer Authentication
- Password hashing via ASP.NET Identity (`IPasswordHasher`)
- Cache memoire pour la verification des virements

## Structure
- `StbBank.Api/Models`: entites (`User`, `Account`, `Transaction`)
- `StbBank.Api/Data`: `AppDbContext` + relations EF
- `StbBank.Api/Controllers`: endpoints API compatibles Angular
- `StbBank.Api/Services`: JWT, Recaptcha, Email, Transfer, Face ID helpers

## Endpoints recrees
- `POST /api/login`
- `POST /api/verify-code`
- `POST /api/face-login`
- `POST /api/register`
- `GET /api/me`
- `POST /api/me/face-id`
- `DELETE /api/me/face-id`
- `GET /api/accounts`
- `GET /api/transactions/history/{accountId}`
- `POST /api/transactions/transfer`
- `POST /api/transactions/transfer/confirm`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PUT /api/admin/users/{id}`
- `PATCH /api/admin/users/{id}/ban`

## Lancer le backend .NET
```bash
cd backend-dotnet/StbBank.Api
dotnet restore
dotnet run --urls http://localhost:8080
```

## Configuration
Mettre a jour `StbBank.Api/appsettings.json`:
- `ConnectionStrings:DefaultConnection`
- `Jwt:Secret` (obligatoire, long et aleatoire)
- `Recaptcha:Secret` (laisser vide en dev)

## Important
- Le service email SMTP est actif et configurable via `appsettings` et variables d'environnement.
- Le backend Symfony legacy a ete supprime du workspace.
