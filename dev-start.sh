#!/bin/bash
# Development startup script - clean restart for API + Angular with HTTPS

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend-dotnet/StbBank.Api"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_LOG="/tmp/stb-backend.log"
FRONTEND_LOG="/tmp/stb-frontend.log"

API_PID=""
FRONTEND_PID=""

require_cmd() {
    local cmd="$1"
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "✗ Missing required command: $cmd"
        exit 1
    fi
}

kill_port() {
    local port="$1"
    local pids
    pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
    if [ -n "$pids" ]; then
        echo "⚠ Port $port in use. Stopping process(es): $pids"
        kill -9 $pids 2>/dev/null || true
        sleep 1
    fi
}

wait_for_url() {
    local url="$1"
    local name="$2"
    local retries="${3:-40}"
    local delay="${4:-1}"
    local i

    for i in $(seq 1 "$retries"); do
        if curl -k -s -o /dev/null "$url"; then
            echo "✓ $name ready ($url)"
            return 0
        fi
        sleep "$delay"
    done

    echo "✗ $name failed to start in time"
    return 1
}

cleanup() {
    if [ -n "$API_PID" ] && ps -p "$API_PID" >/dev/null 2>&1; then
        kill "$API_PID" 2>/dev/null || true
    fi
    if [ -n "$FRONTEND_PID" ] && ps -p "$FRONTEND_PID" >/dev/null 2>&1; then
        kill "$FRONTEND_PID" 2>/dev/null || true
    fi
}

trap cleanup EXIT INT TERM

echo "🚀 STB Bank Development Environment"

require_cmd dotnet
require_cmd npm
require_cmd curl
require_cmd lsof

# Load SMTP environment variables if present.
if [ -f "$ROOT_DIR/.env.production" ]; then
    while IFS='=' read -r key value; do
        case "$key" in
            SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASSWORD|SMTP_FROM_EMAIL)
                # Trim optional surrounding quotes.
                value="${value%\"}"
                value="${value#\"}"
                export "$key=$value"
                ;;
        esac
    done < "$ROOT_DIR/.env.production"
    echo "ℹ Loaded SMTP settings from .env.production"
fi

# Kill stale processes and free ports first.
kill_port 8443
kill_port 4200
pkill -f "StbBank.Api" 2>/dev/null || true
pkill -f "ng serve" 2>/dev/null || true

# Generate SSL certificates if missing.
if [ ! -f "$FRONTEND_DIR/.angular/ssl/server.crt" ] || [ ! -f "$FRONTEND_DIR/.angular/ssl/server.key" ]; then
    echo "📋 Generating SSL certificates..."
    (cd "$FRONTEND_DIR" && bash generate-ssl-cert.sh)
fi

echo "🔵 Starting .NET API (https://localhost:8443)..."
(cd "$BACKEND_DIR" && ASPNETCORE_ENVIRONMENT=Development dotnet run --urls "https://localhost:8443" >"$BACKEND_LOG" 2>&1) &
API_PID=$!

echo "🟢 Starting Angular (https://localhost:4200)..."
(cd "$FRONTEND_DIR" && npm start >"$FRONTEND_LOG" 2>&1) &
FRONTEND_PID=$!

if ! wait_for_url "https://localhost:8443/api/login" "Backend API"; then
    echo "---- Backend logs ----"
    tail -n 80 "$BACKEND_LOG" || true
    exit 1
fi

if ! wait_for_url "https://localhost:4200" "Frontend"; then
    echo "---- Frontend logs ----"
    tail -n 80 "$FRONTEND_LOG" || true
    exit 1
fi

echo ""
echo "✅ Application started!"
echo "   API: https://localhost:8443"
echo "   Frontend: https://localhost:4200"
echo "   Logs: $BACKEND_LOG | $FRONTEND_LOG"
echo ""
echo "Press Ctrl+C to stop all services"

wait "$API_PID" "$FRONTEND_PID"
