#!/bin/bash

###############################################################################
# 🏦 STB BANK - ARCHITECTURE VERIFICATION SCRIPT
# Purpose: Comprehensive security & architecture validation before production
# Usage: bash final-check.sh
###############################################################################

# Continue on errors (don't exit on first failure)
# set -e removed to allow validation to complete even if optional tools missing
set +e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

PASSED=0
FAILED=0
WARNINGS=0

# Functions
print_header() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

check_pass() {
    echo -e "  ${GREEN}✓${NC} $1"
    ((PASSED++))
    return 0
}

check_fail() {
    echo -e "  ${RED}✗${NC} $1"
    ((FAILED++))
    return 0
}

check_warn() {
    echo -e "  ${YELLOW}⚠${NC} $1 (DEV only, fix for PROD)"
    ((WARNINGS++))
    return 0
}

# ==================== PHASE 1: ENVIRONMENT ====================
print_header "PHASE 1: Environment & Prerequisites"

# Check .NET
if command -v dotnet &> /dev/null; then
    DOTNET_VERSION=$(dotnet --version)
    MAJOR_VERSION=$(echo $DOTNET_VERSION | cut -d. -f1)
    if [ "$MAJOR_VERSION" -ge 8 ]; then
        check_pass ".NET $MAJOR_VERSION installed ($DOTNET_VERSION)"
    else
        check_fail ".NET 8+ required (found $DOTNET_VERSION)"
    fi
else
    check_fail ".NET SDK not installed"
fi

# Check Node.js
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    check_pass "Node.js installed ($NODE_VERSION)"
else
    check_fail "Node.js not installed"
fi

# Check npm
if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm -v)
    check_pass "npm installed ($NPM_VERSION)"
else
    check_fail "npm not installed"
fi

# Check MySQL
if command -v mysql &> /dev/null; then
    check_pass "MySQL client installed"
else
    check_warn "MySQL client not installed (needed for prod deployment)"
fi

# Check Docker
if command -v docker &> /dev/null; then
    check_pass "Docker installed"
else
    check_warn "Docker not installed (needed for containerization)"
fi

# ==================== PHASE 2: BACKEND .NET ====================
print_header "PHASE 2: Backend .NET Structure & Configuration"

# Check backend directory
if [ -d "backend-dotnet/StbBank.Api" ]; then
    check_pass "Backend directory exists (backend-dotnet/StbBank.Api)"
else
    check_fail "Backend directory missing"
    exit 1
fi

# Check Program.cs
if [ -f "backend-dotnet/StbBank.Api/Program.cs" ]; then
    check_pass "Program.cs exists"
    if grep -q "JwtBearerDefaults.AuthenticationScheme" "backend-dotnet/StbBank.Api/Program.cs"; then
        check_pass "JWT middleware configured"
    else
        check_fail "JWT middleware not configured"
    fi
else
    check_fail "Program.cs missing"
fi

# Check Controllers
CONTROLLERS=("AuthController" "AccountController" "TransactionController" "ProfileController" "AdminUserController")
for controller in "${CONTROLLERS[@]}"; do
    if [ -f "backend-dotnet/StbBank.Api/Controllers/${controller}.cs" ]; then
        check_pass "Controller found: $controller"
    else
        check_fail "Controller missing: $controller"
    fi
done

# Check Models
MODELS=("User.cs" "Account.cs" "Transaction.cs")
for model in "${MODELS[@]}"; do
    if [ -f "backend-dotnet/StbBank.Api/Models/$model" ]; then
        check_pass "Model found: $model"
    else
        check_fail "Model missing: $model"
    fi
done

# Check Services
SERVICES=("JwtTokenService" "EmailService" "RecaptchaService" "TransferService")
for service in "${SERVICES[@]}"; do
    if [ -f "backend-dotnet/StbBank.Api/Services/${service}.cs" ]; then
        check_pass "Service found: $service"
    else
        check_fail "Service missing: $service"
    fi
done

# Check AppDbContext
if [ -f "backend-dotnet/StbBank.Api/Data/AppDbContext.cs" ]; then
    check_pass "AppDbContext found"
else
    check_fail "AppDbContext missing"
fi

# Check Migrations
if [ -f "backend-dotnet/StbBank.Api/Migrations/20260331000000_InitialCreate.cs" ]; then
    check_pass "EF Core Migration found"
else
    check_warn "EF Core Migration missing (will be created on first run)"
fi

# Check appsettings files
if [ -f "backend-dotnet/StbBank.Api/appsettings.json" ]; then
    check_pass "appsettings.json exists"
else
    check_fail "appsettings.json missing"
fi

if [ -f "backend-dotnet/StbBank.Api/appsettings.Development.json" ]; then
    check_pass "appsettings.Development.json exists"
else
    check_warn "appsettings.Development.json missing (using defaults)"
fi

if [ -f "backend-dotnet/StbBank.Api/appsettings.Production.json" ]; then
    check_pass "appsettings.Production.json exists"
else
    check_warn "appsettings.Production.json missing (create from template)"
fi

# Check csproj
if [ -f "backend-dotnet/StbBank.Api/StbBank.Api.csproj" ]; then
    check_pass "Project file (csproj) found"
    if grep -q "Pomelo.EntityFrameworkCore.MySql" "backend-dotnet/StbBank.Api/StbBank.Api.csproj"; then
        check_pass "Pomelo MySQL Provider referenced"
    else
        check_fail "Pomelo MySQL Provider not configured"
    fi
else
    check_fail "Project file missing"
fi

# ==================== PHASE 3: FRONTEND ANGULAR ====================
print_header "PHASE 3: Frontend Angular Structure & Configuration"

# Check frontend directory
if [ -d "frontend/src" ]; then
    check_pass "Frontend directory exists"
else
    check_fail "Frontend directory missing"
    exit 1
fi

# Check angular.json
if [ -f "frontend/angular.json" ]; then
    check_pass "angular.json found"
else
    check_fail "angular.json missing"
fi

# Check package.json
if [ -f "frontend/package.json" ]; then
    check_pass "package.json found"
else
    check_fail "package.json missing"
fi

# Check services
NG_SERVICES=("auth.service.ts" "account.service.ts" "transaction.service.ts" "api.config.ts")
for service in "${NG_SERVICES[@]}"; do
    if [ -f "frontend/src/app/services/$service" ]; then
        check_pass "Angular service found: $service"
    else
        check_warn "Angular service missing: $service"
    fi
done

# Check environment files
if [ -f "frontend/src/environments/environment.ts" ]; then
    check_pass "environment.ts (dev) configured"
else
    check_fail "environment.ts missing"
fi

if [ -f "frontend/src/environments/environment.prod.ts" ]; then
    check_pass "environment.prod.ts configured"
else
    check_fail "environment.prod.ts missing"
fi

# Check SSL certificates
if [ -f "frontend/.angular/ssl/server.crt" ] && [ -f "frontend/.angular/ssl/server.key" ]; then
    check_pass "SSL certificates exist (frontend)"
else
    check_warn "SSL certificates missing (generate with: bash generate-ssl-cert.sh)"
fi

# ==================== PHASE 4: SECURITY CONFIGURATION ====================
print_header "PHASE 4: Security Configuration"

# Check JWT Secret length
if [ -f "backend-dotnet/StbBank.Api/appsettings.Development.json" ]; then
    JWT_SECRET=$(grep -E -o '"Secret"[[:space:]]*:[[:space:]]*"[^"]*"' "backend-dotnet/StbBank.Api/appsettings.Development.json" | sed -n '1p' | cut -d'"' -f4)
    if [ -z "$JWT_SECRET" ]; then
        check_warn "JWT Secret not found in appsettings (use env vars for PROD)"
    else
        SECRET_LEN=${#JWT_SECRET}
        if [ $SECRET_LEN -ge 32 ]; then
            check_pass "JWT Secret is ≥32 chars ($SECRET_LEN chars)"
        else
            check_fail "JWT Secret too short ($SECRET_LEN chars, need ≥32)"
        fi
    fi
fi

# Check CORR configuration
if grep -q "AllowedOrigins" "backend-dotnet/StbBank.Api/appsettings.json" 2>/dev/null; then
    check_pass "CORS configuration found"
    if grep -q "AllowAnyOrigin" "backend-dotnet/StbBank.Api/appsettings.json" 2>/dev/null; then
        check_fail "CORS: AllowAnyOrigin used (security risk!)"
    else
        check_pass "CORS: Whitelist approach (secure)"
    fi
fi

# Check .env file
if [ -f ".env.production.example" ]; then
    check_pass ".env.production.example template exists"
else
    check_warn ".env.production.example missing"
fi

# ==================== PHASE 5: DOCKER & INFRASTRUCTURE ====================
print_header "PHASE 5: Docker & Infrastructure"

# Check docker-compose
if [ -f "docker-compose.yml" ]; then
    check_pass "docker-compose.yml exists"
    if grep -q "image:.*mysql" "docker-compose.yml" 2>/dev/null; then
        check_pass "MySQL service configured in docker-compose"
    else
        check_warn "MySQL service not in docker-compose"
    fi
else
    check_fail "docker-compose.yml missing"
fi

# Check Dockerfile
if [ -f "backend-dotnet/StbBank.Api/Dockerfile" ]; then
    check_pass "Dockerfile exists (backend-dotnet/StbBank.Api/Dockerfile)"
    if grep -q "FROM.*mcr.microsoft.com/dotnet" "backend-dotnet/StbBank.Api/Dockerfile" 2>/dev/null; then
        check_pass "Dockerfile: .NET base image configured"
    else
        check_warn "Dockerfile: Check base image"
    fi
else
    check_warn "Dockerfile missing (needed for production)"
fi

# ==================== PHASE 6: SCRIPTS & TOOLING ====================
print_header "PHASE 6: Deployment Scripts & Tooling"

SCRIPTS=("validate.sh" "deploy-production.sh" "dev-start.sh" "frontend/generate-ssl-cert.sh")
for script in "${SCRIPTS[@]}"; do
    if [ -f "$script" ]; then
        if [ -x "$script" ]; then
            check_pass "Script found: $script (executable)"
        else
            check_warn "Script found: $script (not executable - run: chmod +x $script)"
        fi
    else
        check_fail "Script missing: $script"
    fi
done

# ==================== PHASE 7: DOCUMENTATION ====================
print_header "PHASE 7: Documentation"

DOCS=("README.md" "MIGRATION_COMPLETE.md" "QUICK_REFERENCE.md" "SECURITY_FINAL_CHECK.md")
for doc in "${DOCS[@]}"; do
    if [ -f "$doc" ]; then
        LINES=$(wc -l < "$doc")
        check_pass "Documentation: $doc ($LINES lines)"
    else
        check_fail "Documentation missing: $doc"
    fi
done

# ==================== PHASE 8: BUILD TEST ====================
print_header "PHASE 8: Backend Build Test"

echo -e "\n  ${BLUE}Testing .NET build (this may take 1-2 minutes)...${NC}\n"

if cd backend-dotnet/StbBank.Api && dotnet build --configuration Debug > /tmp/dotnet-build.log 2>&1; then
    check_pass ".NET build succeeded (Debug)"
    cd - > /dev/null
else
    check_fail ".NET build FAILED (see /tmp/dotnet-build.log)"
    echo -e "\n${RED}Build error details:${NC}"
    tail -20 /tmp/dotnet-build.log
    cd - > /dev/null
fi

# ==================== SUMMARY ====================
print_header "FINAL RESULTS"

TOTAL=$((PASSED + FAILED + WARNINGS))

echo -e "\n${GREEN}✓ PASSED:${NC}  $PASSED/$TOTAL"
echo -e "${YELLOW}⚠ WARNINGS:${NC}  $WARNINGS/$TOTAL"
echo -e "${RED}✗ FAILED:${NC}  $FAILED/$TOTAL\n"

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}✅ ARCHITECTURE VALIDATION PASSED!${NC}"
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    if [ $WARNINGS -gt 0 ]; then
        echo -e "${YELLOW}⚠️  WARNINGS FOUND (review above for development mode)${NC}\n"
        echo "For PRODUCTION deployment, address all warnings in MIGRATION_COMPLETE.md\n"
    fi
    
    echo -e "${BLUE}Next steps:${NC}"
    echo "  1. Read MIGRATION_COMPLETE.md for production checklist"
    echo "  2. Run 'bash dev-start.sh' to start locally"
    echo "  3. Test login flow: https://localhost:4200"
    echo "  4. For production: 'bash deploy-production.sh'"
    echo ""
    
    exit 0
else
    echo -e "${RED}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${RED}❌ ARCHITECTURE VALIDATION FAILED${NC}"
    echo -e "${RED}Fix errors above and rerun: bash final-check.sh${NC}"
    echo -e "${RED}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
    
    exit 1
fi
