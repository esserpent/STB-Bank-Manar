#!/bin/bash
# STB Bank - Pre-Production Validation Checklist
# Run this to verify the entire setup before going live

set +e

echo "🔍 STB Bank - Pre-Production Validation"
echo "=========================================="
echo ""

# Colors
SUCCESS='\033[0;32m'
ERROR='\033[0;31m'
WARNING='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0

check() {
    if [ $? -eq 0 ]; then
        echo -e "${SUCCESS}✓${NC} $1"
        ((PASS++))
    else
        echo -e "${ERROR}✗${NC} $1"
        ((FAIL++))
    fi
}

# 1. Check .NET backend
echo -e "\n${WARNING}[1/8] Checking .NET Backend${NC}"
cd backend-dotnet/StbBank.Api 2>/dev/null
dotnet build -q 2>/dev/null
check ".NET project builds successfully"

[ -f "appsettings.json" ]
check "appsettings.json exists"

[ -f "appsettings.Production.json" ]
check "appsettings.Production.json exists"

[ -f "Program.cs" ]
check "Program.cs exists"

grep -q "JWT_SECRET" appsettings.json
grep -q '"Jwt"' appsettings.json
check "JWT configuration exists"

# 2. Check Migrations
echo -e "\n${WARNING}[2/8] Checking EF Core Migrations${NC}"
[ -d "Migrations" ]
check "Migrations folder exists"

[ -f "Migrations/20260331000000_InitialCreate.cs" ]
check "InitialCreate migration exists"

# 3. Check Controllers
echo -e "\n${WARNING}[3/8] Checking API Controllers${NC}"
[ -f "Controllers/AuthController.cs" ]
check "AuthController exists"

[ -f "Controllers/ProfileController.cs" ]
check "ProfileController exists"

[ -f "Controllers/AccountController.cs" ]
check "AccountController exists"

[ -f "Controllers/TransactionController.cs" ]
check "TransactionController exists"

[ -f "Controllers/AdminUserController.cs" ]
check "AdminUserController exists"

# 4. Check Frontend
echo -e "\n${WARNING}[4/8] Checking Angular Frontend${NC}"
cd ../../frontend 2>/dev/null

[ -f "angular.json" ]
check "angular.json exists"

[ -f "src/environments/environment.ts" ]
check "environment.ts exists"

[ -f "src/environments/environment.prod.ts" ]
check "environment.prod.ts exists"

grep -q "https://localhost:8443" src/environments/environment.ts
check "Development environment points to HTTPS API"

grep -q "https://" src/environments/environment.prod.ts
check "Production environment configured"

# 5. Check Services
echo -e "\n${WARNING}[5/8] Checking API Services${NC}"
[ -f "src/app/services/auth.service.ts" ]
check "auth.service.ts exists"

[ -f "src/app/services/account.service.ts" ]
check "account.service.ts exists"

[ -f "src/app/services/transaction.service.ts" ]
check "transaction.service.ts exists"

# 6. Check Docker & Config
echo -e "\n${WARNING}[6/8] Checking Docker & Configuration${NC}"
cd .. 2>/dev/null

[ -f "docker-compose.yml" ]
check "docker-compose.yml exists"

[ -f ".env.production.example" ]
check ".env.production.example exists"

[ -f "backend-dotnet/StbBank.Api/Dockerfile" ]
check "Dockerfile for .NET exists"

# 7. Check Documentation
echo -e "\n${WARNING}[7/8] Checking Documentation${NC}"
[ -f "MIGRATION_COMPLETE.md" ]
check "MIGRATION_COMPLETE.md exists"

[ -f "QUICK_REFERENCE.md" ]
check "QUICK_REFERENCE.md exists"

[ -f "backend-dotnet/README.md" ]
check "Backend README exists"

# 8. Security Checks
echo -e "\n${WARNING}[8/8] Checking Security Configuration${NC}"

[ -f ".env.production.example" ] && grep -q "JWT_SECRET" .env.production.example
check "JWT_SECRET documented in .env.example"

grep -q "SMTP_" .env.production.example
check "SMTP configuration documented"

grep -qi "https" backend-dotnet/StbBank.Api/Program.cs
check "HTTPS configured in Program.cs"

grep -qi "hsts" backend-dotnet/StbBank.Api/Program.cs
check "HSTS security header configured"

# Summary
echo -e "\n=========================================="
echo -e "Results: ${SUCCESS}$PASS passed${NC}, ${ERROR}$FAIL failed${NC}"

if [ $FAIL -eq 0 ]; then
    echo -e "${SUCCESS}✓ All checks passed! Ready for production.${NC}"
    exit 0
else
    echo -e "${ERROR}✗ $FAIL check(s) failed. Please review above.${NC}"
    exit 1
fi
