#!/bin/bash
# STB Bank - Production Deployment Script
# Requires: .NET 8 SDK, Node.js 20+, MySQL 8+

set -e

echo "=== STB Bank Production Deployment ==="

# Backend setup
echo "📦 Building .NET API..."
cd backend-dotnet/StbBank.Api
dotnet build --configuration Release
dotnet publish --configuration Release --output ../../bin/api-release

# Frontend setup
echo "📦 Building Angular app..."
cd ../../frontend
npm install --legacy-peer-deps
npm run build -- --configuration production

echo "✅ Build complete!"
echo ""
echo "Next steps:"
echo "1. Set environment variables for production:"
echo "   - DB_CONNECTION_STRING"
echo "   - JWT_SECRET (min 32 chars, random)"
echo "   - RECAPTCHA_SECRET"
echo "   - SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM_EMAIL"
echo ""
echo "2. Run API: dotnet bin/api-release/StbBank.Api.dll"
echo "3. Frontend is in frontend/dist/"
