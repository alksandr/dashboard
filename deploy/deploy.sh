#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
SERVICE_NAME="dashboard"
PORT=3000

cd "$PROJECT_DIR"

echo "🔨 Building Dashboard..."
npx next build

if [ -d ".next/standalone" ]; then
  cp -r .next/static .next/standalone/.next/static 2>/dev/null || true
  cp -r public .next/standalone/public 2>/dev/null || true
fi

echo "📋 Installing systemd service..."
sudo cp "$SCRIPT_DIR/$SERVICE_NAME.service" /etc/systemd/system/
sudo systemctl daemon-reload

echo "🔄 Restarting service..."
sudo systemctl enable "$SERVICE_NAME"
sudo systemctl restart "$SERVICE_NAME"

sleep 2
if systemctl is-active --quiet "$SERVICE_NAME"; then
  LOCAL_IP=$(hostname -I | awk '{print $1}')
  echo ""
  echo "✅ Dashboard deployed!"
  echo "   Local:   http://localhost:$PORT"
  echo "   Network: http://$LOCAL_IP:$PORT"
else
  echo "❌ Failed. Check: journalctl -u $SERVICE_NAME -n 20"
  exit 1
fi
