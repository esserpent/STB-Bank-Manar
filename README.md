# STB Bank - Application Web Bancaire Sécurisée 🏦

## 🎯 Vue d'Ensemble

**STB Bank** est une application bancaire web moderne construite avec une architecture 100% **.NET 8 + Angular**, sécurisée par JWT, reCAPTCHA v2 et HTTPS obligatoire.

- **Frontend** : Angular 17+ (SPA)
- **Backend** : ASP.NET Core 8 (.NET 8)
- **Database** : MySQL 8+
- **Auth** : JWT Bearer 60-min + reCAPTCHA v2 Invisible
- **Protocol** : HTTPS/TLS 1.2+ obligatoire
- **Infrastructure** : Docker Compose + systemd

> ⚠️ **IMPORTANT**: Migration complète de Symfony vers .NET. L'ancien dossier `backend/` a été remplacé. Voir [MIGRATION_COMPLETE.md](MIGRATION_COMPLETE.md) pour les détails de déploiement.

---

## ✨ Fonctionnalités

✅ Authentification 2FA par code email (SMTP)  
✅ Reconnaissance Face ID (dHash + SHA256)  
✅ Comptes bancaires multiples (Checking/Savings)  
✅ Virements sécurisés avec code de confirmation  
✅ Interface admin (CRUD utilisateurs, ban/unban)  
✅ HTTPS obligatoire + Headers de sécurité  
✅ Migrations EF Core automatiques  
✅ Logs d'audit + tracing  
✅ CORS configuré  
✅ JWT ≥32 chars validation au startup  

---

## 🚀 Démarrage Rapide - 3 Étapes

### Étape 1 : Prérequis

```bash
# Vérifier les versions installées
dotnet --version        # ≥ 8.0
node --version          # ≥ 20.0
npm -v                  # ≥ 10.0
mysql --version         # ≥ 8.0
docker --version        # latest
```

### Étape 2 : Démarrer MySQL

```bash
# Option A : Docker Compose (recommandé)
docker-compose up -d

# Vérifier que MySQL est accessible
mysql -h 127.0.0.1 -u root -proot -e "SELECT VERSION();"
```

### Étape 3 : Lancer Backend .NET

```bash
cd backend-dotnet/StbBank.Api

# Lancer l'API sur https://localhost:8443
# ✅ Les migrations s'appliquent AUTOMATIQUEMENT au startup
dotnet run
```

**Vérifier** : Ouvrir https://localhost:8443/swagger (ignorer le warning SSL)

### Étape 4 : Lancer Frontend Angular

```bash
cd frontend

# Installer + démarrer
npm install --legacy-peer-deps
npm start

# Accessible à https://localhost:4200
```

**Application démarrée ! 🎉**

---

## 📊 Architecture

```
Browser (https://localhost:4200)  Angular SPA
				  ↓
	 JWT Bearer Token (Authorization header)
				  ↓
Browser (https://localhost:8443/api)  .NET API
		 ├─ Controllers 
		 ├─ JWT Middleware
		 ├─ CORS + Security Headers
		 └─ Services
				  ↓
		 MySQL 8 (port 3306)
		 Database: stb_bank
```

---

## 🔐 Matrice de Sécurité

| Feature | Implémentation | Status | Détails |
|---------|----------------|--------|---------|
| **HTTPS** | TLS 1.2+, auto-signé (dev) / Let's Encrypt (prod) | ✅ | Port 8443 (API), 4200 (Angular) |
| **JWT Auth** | Bearer token, HS256, 60 min TTL | ✅ | Secret ≥32 chars validé au startup |
| **CORS** | Whitelist origins + credentials | ✅ | `http://localhost:4200` (dev) |
| **reCAPTCHA** | v2 Invisible sur login/register | ✅ | Google API requis en prod |
| **Password Hash** | BCrypt via ASP.NET Identity | ✅ | 12 rounds, salt |
| **SQL Injection** | EF Core parameterized queries | ✅ | Zéro injection possible |
| **XSS Prevention** | Content-Security-Policy headers | ✅ | Script-src 'self' |
| **CSRF Protection** | JWT token (stateless) | ✅ | Pas de cookies sessions |
| **Secrets** | Environment variables | ✅ | Jamais hardcodé dans code |
| **Audit Logs** | Structured logging | ✅ | Console (dev) / File (prod) |

---

## 📁 Structure Répertoires

```
📦 stb-bank/
│
├── 📁 backend-dotnet/
│   └── StbBank.Api/
│       ├── Controllers/
│       ├── Models/
│       ├── Services/
│       ├── Data/
│       │   └── Migrations/
│       ├── Program.cs
│       ├── appsettings*.json
│       └── Dockerfile
│
├── 📁 frontend/
│   ├── src/app/
│   ├── angular.json
│   └── package.json
│
├── docker-compose.yml
├── MIGRATION_COMPLETE.md  ⭐ READ THIS
├── QUICK_REFERENCE.md
├── validate.sh
├── deploy-production.sh
└── .env.production.example
```

---

## 🌐 API Endpoints Principaux

### Authentification 🔓
- `POST /api/login` - Email + password + reCAPTCHA
- `POST /api/verify-code` - 6-digit code → JWT
- `POST /api/face-login` - Face image → JWT
- `POST /api/register` - Créer comte

### Profil 🔐 (JWT Required)
- `GET /api/me` - Infos utilisateur
- `POST /api/me/face-id` - Ajouter Face ID
- `DELETE /api/me/face-id` - Retirer Face ID

### Comptes 💳 (JWT Required)
- `GET /api/accounts` - Lister comptes

### Transactions 💸 (JWT Required)
- `GET /api/transactions/history/{id}` - Historique
- `POST /api/transactions/transfer` - Initier virement
- `POST /api/transactions/transfer/confirm` - Confirmer

### Admin 👨‍💼 (ROLE_ADMIN)
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PUT /api/admin/users/{id}`
- `PATCH /api/admin/users/{id}/ban`

---

## ⚙️ Configuration

### Développement
```bash
# appsettings.Development.json
JWT_SECRET="DEV_SECRET_32_CHARS_MINIMUM"
DB_CONNECTION_STRING="Server=127.0.0.1;Port=3306;Database=stb_bank_dev;User Id=root;Password=root;"
```

### Production
```bash
# .env
JWT_SECRET="<64_hex_chars>"
DB_CONNECTION_STRING="<prod_db>"
RECAPTCHA_SECRET="<google_key>"
SMTP_HOST="smtp.sendgrid.net"
SMTP_USER="apikey"
SMTP_PASSWORD="<api_key>"
```

Voir `.env.production.example` pour template complet.

---

## 🚀 Production - Checklist

```bash
# 1. Valider setup
bash validate.sh

# 2. Configuration
cp .env.production.example .env
# ✏️ Éditer .env

# 3. Déployer
bash deploy-production.sh
```

**Documentation complète** : [MIGRATION_COMPLETE.md](MIGRATION_COMPLETE.md)

---

## 📚 Documentation

| Document | Contenu |
|----------|---------|
| **[MIGRATION_COMPLETE.md](MIGRATION_COMPLETE.md)** | ⭐ Déploiement production + sécurité |
| **[QUICK_REFERENCE.md](QUICK_REFERENCE.md)** | Résumé API |
| **[validate.sh](validate.sh)** | Pré-prod checklist |

---

## 🐛 Troubleshooting

| Problem | Solution |
|---------|----------|
| CORS error | Vérifier `Cors:AllowedOrigins` |
| SSL error | `bash generate-ssl-cert.sh` |
| JWT invalid | Vérifier `JWT_SECRET` ≥32 chars |
| DB error | Vérifier MySQL running |

---

## 📦 Stack Technique

- **.NET 8** + ASP.NET Core
- **Angular 17+** + RxJS
- **MySQL 8** + EF Core
- **Docker** + systemd

---

**Prêt ? 🚀 Exécute `bash validate.sh` puis lis [MIGRATION_COMPLETE.md](MIGRATION_COMPLETE.md).**

