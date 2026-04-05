#!/bin/bash

###############################################################################
# STB BANK - QUICK VALIDATION CHECK
# Shows status of all architecture components
###############################################################################

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║        🏦 STB BANK - ARCHITECTURE VALIDATION                   ║"
echo "║        ASP.NET Core 8 + Angular 17+ + MySQL 8                 ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

PASS=0
FAIL=0
WARN=0

check_file() {
    if [ -f "$1" ]; then
        echo "  ✓ $2"
        ((PASS++))
        return 0
    else
        echo "  ✗ $2 (MISSING: $1)"
        ((FAIL++))
        return 1
    fi
}

check_dir() {
    if [ -d "$1" ]; then
        echo "  ✓ $2"
        ((PASS++))
        return 0
    else
        echo "  ✗ $2 (MISSING DIR: $1)"
        ((FAIL++))
        return 1
    fi
}

# ==================== BACKEND ====================
echo "📦 BACKEND (.NET 8)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_dir "backend-dotnet/StbBank.Api" "Backend directory structure"
check_file "backend-dotnet/StbBank.Api/Program.cs" "Program.cs (entry point)"
check_file "backend-dotnet/StbBank.Api/appsettings.json" "appsettings.json (config)"
check_file "backend-dotnet/StbBank.Api/Data/AppDbContext.cs" "AppDbContext.cs (DB)"

echo "  Controllers:"
check_file "backend-dotnet/StbBank.Api/Controllers/AuthController.cs" "    ✓ AuthController"
check_file "backend-dotnet/StbBank.Api/Controllers/AccountController.cs" "    ✓ AccountController"
check_file "backend-dotnet/StbBank.Api/Controllers/TransactionController.cs" "    ✓ TransactionController"
check_file "backend-dotnet/StbBank.Api/Controllers/ProfileController.cs" "    ✓ ProfileController"
check_file "backend-dotnet/StbBank.Api/Controllers/AdminUserController.cs" "    ✓ AdminUserController"

echo "  Models:"
check_file "backend-dotnet/StbBank.Api/Models/User.cs" "    ✓ User.cs"
check_file "backend-dotnet/StbBank.Api/Models/Account.cs" "    ✓ Account.cs"
check_file "backend-dotnet/StbBank.Api/Models/Transaction.cs" "    ✓ Transaction.cs"

echo "  Services:"
check_file "backend-dotnet/StbBank.Api/Services/JwtTokenService.cs" "    ✓ JwtTokenService"
check_file "backend-dotnet/StbBank.Api/Services/EmailService.cs" "    ✓ EmailService"
check_file "backend-dotnet/StbBank.Api/Services/RecaptchaService.cs" "    ✓ RecaptchaService"

# ==================== FRONTEND ====================
echo ""
echo "📱 FRONTEND (Angular 17+)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_dir "frontend/src" "Frontend source"
check_file "frontend/angular.json" "angular.json (config)"
check_file "frontend/package.json" "package.json (dependencies)"
check_file "frontend/src/app/services/auth.service.ts" "Auth service"
check_file "frontend/src/app/services/account.service.ts" "Account service"
check_file "frontend/src/app/services/transaction.service.ts" "Transaction service"
check_file "frontend/src/environments/environment.ts" "Environment (dev)"
check_file "frontend/src/environments/environment.prod.ts" "Environment (prod)"

# ==================== INFRASTRUCTURE ====================
echo ""
echo "🐳 INFRASTRUCTURE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_file "docker-compose.yml" "Docker Compose config"
check_file "backend-dotnet/StbBank.Api/Dockerfile" "Dockerfile (.NET image)"
check_file ".env.production.example" ".env template"

# ==================== SCRIPTS ====================
echo ""
echo "⚙️  SCRIPTS & AUTOMATION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_file "dev-start.sh" "dev-start.sh (local startup)"
check_file "deploy-production.sh" "deploy-production.sh (prod deploy)"
check_file "validate.sh" "validate.sh (validation)"
check_file "generate-ssl-cert.sh" "generate-ssl-cert.sh (SSL gen)"

# ==================== DOCUMENTATION ====================
echo ""
echo "📚 DOCUMENTATION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_file "README.md" "README.md"
check_file "MIGRATION_COMPLETE.md" "MIGRATION_COMPLETE.md"
check_file "QUICK_REFERENCE.md" "QUICK_REFERENCE.md"
check_file "SECURITY_FINAL_CHECK.md" "SECURITY_FINAL_CHECK.md"
check_file "QUICK_START_GUIDE.md" "QUICK_START_GUIDE.md"

# ==================== TOOLS ====================
echo ""
echo "🛠️  DEVELOPMENT TOOLS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if command -v dotnet &> /dev/null; then
    DOTNET_VERSION=$(dotnet --version)
    echo "  ✓ .NET installed ($DOTNET_VERSION)"
    ((PASS++))
else
    echo "  ✗ .NET SDK NOT FOUND"
    ((FAIL++))
fi

if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "  ✓ Node.js installed ($NODE_VERSION)"
    ((PASS++))
else
    echo "  ✗ Node.js NOT FOUND"
    ((FAIL++))
fi

if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    echo "  ✓ npm installed ($NPM_VERSION)"
    ((PASS++))
else
    echo "  ✗ npm NOT FOUND"
    ((FAIL++))
fi

if command -v mysql &> /dev/null; then
    echo "  ✓ MySQL client installed"
    ((PASS++))
else
    echo "  ⚠ MySQL client not found (optional, for prod)"
    ((WARN++))
fi

# ==================== SUMMARY ====================
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

TOTAL=$((PASS + FAIL + WARN))

echo ""
echo "RESULTS: $PASS passed | $FAIL failed | $WARN warnings (Total: $TOTAL)"
echo ""

if [ $FAIL -eq 0 ]; then
    echo "✅ VALIDATION SUCCESSFUL - Architecture ready!"
    echo ""
    echo "Next steps:"
    echo "  1. bash dev-start.sh              (start locally)"
    echo "  2. https://localhost:4200         (open Angular)"
    echo "  3. Test login flow"
    echo "  4. Read MIGRATION_COMPLETE.md     (production guide)"
    echo ""
    exit 0
else
    echo "❌ VALIDATION FAILED - $FAIL component(s) missing"
    echo "   Read error messages above to fix missing files"
    echo ""
    exit 1
fi
