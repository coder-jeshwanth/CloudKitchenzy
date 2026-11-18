#!/bin/bash
set -e

# ========================================================
# CloudKitchenzy Automated Deployment Script
# Repo: https://github.com/coder-jeshwanth/CloudKitchenzy.git
# ========================================================

APP_DIR="/root/CloudKitchenzy"
BRANCH="master"

echo "========================================="
echo "🚀 Starting Deployment for CloudKitchenzy"
echo "========================================="

# 1. Pull latest code from GitHub
echo "📥 [1/4] Pulling latest code from origin/$BRANCH..."
cd "$APP_DIR"
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

# 2. Build Backend (Spring Boot JAR)
echo "☕ [2/4] Building Backend JAR..."
cd "$APP_DIR/backend"
mvn clean package -DskipTests

# 3. Build Frontend (Vite / React)
echo "⚛️  [3/4] Building Frontend..."
cd "$APP_DIR/frontend"
rm -rf node_modules/.[!.]* 2>/dev/null || true
npm ci || (echo "⚠️  Clean retrying frontend dependencies..." && rm -rf node_modules && npm install)
npm run build

# 4. Restart Systemd Services
echo "🔄 [4/4] Restarting Services..."
systemctl daemon-reload
systemctl restart cloudkitchenzy-backend
systemctl restart cloudkitchenzy-frontend

echo "========================================="
echo "✅ Deployment Finished Successfully!"
echo "========================================="

echo ""
echo "--- Service Status ---"
systemctl status cloudkitchenzy-backend --no-pager -n 5 || true
echo ""
systemctl status cloudkitchenzy-frontend --no-pager -n 5 || true
