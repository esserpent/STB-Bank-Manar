# STB Bank - Migration Symfony → ASP.NET Core 8 + Angular
## Guide Complet de Bascule Production-Ready

### 📋 Vue d'ensemble

Ce guide explique la migration complète de l'application STB Bank :
- **Backend** : Symfony/PHP → **ASP.NET Core 8 (.NET)**
- **Frontend** : Reste Angular (adapté aux nouvelles URLs API)
- **Sécurité** : HTTPS obligatoire, JWT, reCAPTCHA, CORS

---

## ✅ Checklist Pré-Production

### 1. Infrastructure Base de Données
- [ ] MySQL 8+ installé et actif
- [ ] Base `stb_bank` créée
- [ ] Utilisateur MySQL configuré (ou utiliser root localement)
- [ ] Migrations EF Core appliquées automatiquement au lancement de l'API

### 2. Configuration Sécurité

#### 2.1 Secrets JWT
```bash
# Générer une clé secrète sécurisée (min 32 chars)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# Exemple : a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9
```

**Location ApprOduction:**
- Dans `appsettings.Production.json` : Utiliser variable env `JWT_SECRET`
- Dans `appsettings.Development.json` : Clé dev de 32+ chars

#### 2.2 reCAPTCHA v2
1. Aller surOhttps://www.google.com/recaptcha/admin/create
2. Créer un site de type "reCAPTCHA v2"
3. Ajouter domaines :
   - Développement : `localhost:4200`
   - Production : `stbbank.com` (votre domaine)
4. Copier les clés (Secret Key et Site Key)
5. Stocker en env vars :
   - `RECAPTCHA_SECRET` (backend)
   - `RECAPTCHA_SITE_KEY` (frontend, pas sensible)

#### 2.3 SMTP Email (Production)
Options recommandées :
- **SendGrid** : API simple, fiable
- **AWS SES** : Bas coût pour volume haut
- **Gmail** : Connexion avec mot de passe app
- **Office365** : Pour entreprises

Configuration appsettings.json :
```json
{
  "Email": {
    "SmtpHost": "smtp.sendgrid.net",
    "SmtpPort": 587,
    "SmtpUser": "apikey",
    "SmtpPassword": "SG.xxxxx",
    "FromEmail": "noreply@stbbank.com"
  }
}
```

#### 2.4 HTTPS/SSL Certificats
**Développement** (auto-généré) :
```bash
cd frontend
bash generate-ssl-cert.sh
# Génère certificats dans .angular/ssl/
```

**Production** :
- Utiliser Let's Encrypt via Certbot
- Ou certificat acheté (DigiCert, GlobalSign)
- Format : `.pfx` ou `.pem`
- Exécuter dans app .NET via env var :
  ```
  ASPNETCORE_Kestrel__Certificates__Default__Path=/path/to/cert.pfx
  ASPNETCORE_Kestrel__Certificates__Default__Password=pwd
  ```

---

## 🚀 Étapes Déploiement Production

### 1. Préparation Server

```bash
# Installer dépendances
apt update && apt upgrade -y
apt install -y dotnet-sdk-8.0 nodejs npm mysql-server nginx certbot

# Créer user application
useradd -m -d /var/stb-bank stb-app
```

### 2. Déployer Backend

```bash
# Clone / upload project
cd /var/stb-bank/
git clone <repo-url> .

# Configuration
cp .env.production.example .env
# Éditer .env avec vraies valeurs ⚠️

# Build & publish
cd backend-dotnet/StbBank.Api
dotnet publish --configuration Release --output /opt/stb-api

# Permissions
chmod +x /opt/stb-api/StbBank.Api
chown -R stb-app:stb-app /opt/stb-api

# Systemd service
cat > /etc/systemd/system/stb-api.service << 'EOF'
[Unit]
Description=STB Bank API
After=network.target mysql.service

[Service]
Type=notify
User=stb-app
WorkingDirectory=/opt/stb-api
ExecStart=/usr/bin/dotnet /opt/stb-api/StbBank.Api.dll
Restart=always
RestartSec=10

# Environment
EnvironmentFile=/var/stb-bank/.env

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable stb-api
systemctl start stb-api
```

### 3. Déployer Frontend

```bash
cd /var/stb-bank/frontend

# Build production
npm ci --omit=dev
npm run build -- --configuration production

# Copy to nginx
cp -r dist/* /var/www/stb-bank/
```

### 4. Configurer Nginx (reverse proxy)

```nginx
# /etc/nginx/sites-available/stb-bank
upstream stb_api {
    server 127.0.0.1:8080;
}

server {
    listen 80;
    server_name api.stbbank.com;
    
    # Redirect HTTP → HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.stbbank.com;

    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/api.stbbank.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.stbbank.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Proxy to .NET API
    location / {
        proxy_pass http://stb_api;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # CORS headers
        add_header 'Access-Control-Allow-Origin' 'https://stbbank.com' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, PUT, DELETE, OPTIONS' always;
        add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;
    }
}

server {
    listen 80;
    listen 443 ssl http2;
    server_name stbbank.com;

    ssl_certificate /etc/letsencrypt/live/stbbank.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/stbbank.com/privkey.pem;

    root /var/www/stb-bank;
    index index.html;

    # SPA routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache assets
    location ~* .(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### 5. SSL Certificats Let's Encrypt

```bash
# Générer certificats gratuits
certbot certonly --standalone -d api.stbbank.com -d stbbank.com

# Auto-renouvellement (cron)
certbot renew --quiet
```

---

## 🔒 Sécurité Vérification

### Avant Production

- [ ] JWT_SECRET ≥ 32 chars, aléatoire, unique
- [ ] HTTPS/TLS 1.2+ activé partout
- [ ] CORS restrictif (domaines à whitelist)
- [ ] reCAPTCHA activé pour login/register
- [ ] Email SMTP fonctionnel
- [ ] Logs centralisés (ELK, Datadog, etc.)
- [ ] Backups MySQL automatiques
- [ ] Rate limiting sur endpoints sensibles
- [ ] Headers sécurité présents (X-Frame, CSP, etc.)

### Endpoints Sensibles à Protéger

```csharp
// Rate limit par IP
// POST /login, /register, /verify-code
// POST /transaksi/transfer

// Requiert Bearer JWT token
// GET /me, POST /me/face-id, DELETE /me/face-id
// GET /accounts, POST /transactions, etc.

// Admin only
// GET /admin/users, POST /admin/users, PATCH /admin/users/{id}/ban
```

---

## 📝 Variables Environnement Production (.env)

```bash
# Database
DB_CONNECTION_STRING=Server=db.internal;Port=3306;Database=stb_bank;User Id=stbuser;Password=STRONG_PASSWORD;

# JWT
JWT_SECRET=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6

# reCAPTCHA
RECAPTCHA_SECRET=6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI

# SMTP
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.123456789
SMTP_FROM_EMAIL=noreply@stbbank.com

# Application
APP_FRONTEND_URL=https://stbbank.com
APP_API_URL=https://api.stbbank.com
ASPNETCORE_ENVIRONMENT=Production
```

---

## 🧪 Tests Post-Déploiement

```bash
# 1. Backend healthcheck
curl -k https://api.stbbank.com/api/me

# 2. Frontend load
curl https://stbbank.com | grep "<app-root>"

# 3. Database connection
# Via management tool MySQL Workbench ou DBeaver

# 4. Email test
# Via admin panel : créer utilisateur test, vérifier email arrivé

# 5. JWT validation
# Login → capture token → Decoder.io → vérifier claims
```

---

## 📂 Structure Répertoires Production

```
/var/stb-bank/
├── .env                    # Secrets ⚠️ (chmod 600)
├── backend-dotnet/
│   └── StbBank.Api/        # Source code
└── frontend/
    └── dist/               # Build production

/opt/stb-api/               # Binaries déployés
/var/www/stb-bank/          # Frontend static files
/var/log/stb-api/           # Logs application
```

---

## 🧹 Suppression Symfony (Legacy)

```bash
# Sauvegarder d'abord
tar czf symfony-backup-$(date +%s).tar.gz backend/

# Supprimer
rm -rf backend/
rm -rf migrations/  # Symfony migrations
rm -rf docker-compose.old.yml
rm -f create_admin.sh fix_connection.sh ...  # Old scripts
```

---

## 🆘 Troubleshooting

### "CORS error" lors appels API

**Vérifier :**
1. `Cors:AllowedOrigins` dans appsettings.json inclut `https://stbbank.com`
2. Nginx proxy envoie header `Access-Control-Allow-Origin`
3. Browser accepte certificat SSL auto-signé (dev)

### "JWT invalid" au login

**Vérifier :**
1. `JWT_SECRET` identique en [backend et] config
2. Token pas expiré (TTL par défaut 60 min)
3. Issuer/Audience correspondent

### "Connection refused" API

**Vérifier :**
1. API lancée : `systemctl status stb-api`
2. Port ouvert : `netstat -tlnp | grep :8080`
3. Firewall : `ufw allow 8080`

### MySQL "Access denied"

**Vérifier :**
1. User DB créé : `mysql -u root -p -e "SHOW GRANTS FOR 'stbuser'@'localhost';"`
2. Database existe : `mysql -u root -p -e "SHOW DATABASES;"`
3. Pass correct dans DB_CONNECTION_STRING env var

---

## 📊 Monitoring & Maintenance

### Logs Applicapplication
```bash
# .NET API
journalctl -u stb-api -f
tail -f /var/log/stb-api/appsettings.json

# Nginx
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log
```

### Backup Automated
```bash
# Cron job (quotidien 2h du matin)
0 2 * * * /usr/bin/mysqldump -u root -pPASSWORD stb_bank | gzip > /backups/stb_bank_$(date +\%Y\%m\%d).sql.gz
```

### Certificate Renewal
```bash
# Auto via Certbot
# Déjà configuré si using Let's Encrypt
```

---

## ✨ Summary

Architecture produksjon :

```
┌─────────────────────────────────────────────────────────────┐
│                    Angular Frontend                         │
│                   https://stbbank.com                       │
│               (Built SPA + Static assets)                   │
└──────────────────┬──────────────────────────────────────────┘
                   │ HTTPS/REST
┌──────────────────▼──────────────────────────────────────────┐
│                 Nginx (Reverse Proxy)                       │
│    Port 443 → Port 8080 (.NET API)                         │
│    SSL/TLS + Security Headers + CORS                       │
└──────────────────┬──────────────────────────────────────────┘
                   │ Internal
┌──────────────────▼──────────────────────────────────────────┐
│           ASP.NET Core 8 (.NET) API                         │
│                  Port 8080 (HTTP)                           │
│     JWT Auth + Business Logic + Migrations EF              │
└──────────────────┬──────────────────────────────────────────┘
                   │ TCP 3306
┌──────────────────▼──────────────────────────────────────────┐
│                    MySQL 8                                  │
│   stb_bank DB (Users, Accounts, Transactions)              │
└──────────────────────────────────────────────────────────────┘
```

**Next : Exécuter `deploy-production.sh` et vérifier checklist ! 🚀**
