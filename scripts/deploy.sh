#!/usr/bin/env bash
# รันบนเซิร์ฟเวอร์ prod หลังจากดึงโค้ดล่าสุดมาแล้ว (GitHub Actions เรียกไฟล์นี้)
# รันเองก็ได้: cd ~/dilokpan-backoffice && git pull --ff-only && bash scripts/deploy.sh
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/dilokpan-backoffice}"
cd "$APP_DIR"

# ssh แบบ non-interactive ไม่โหลด .bashrc จึงต้องโหลด nvm เอง (ถ้ามี)
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
fi

# กันไม่ให้ deploy สองรอบซ้อนกัน
exec 9>/tmp/dilokpan-backoffice-deploy.lock
if ! flock -n 9; then
  echo "มี deploy อื่นกำลังรันอยู่" >&2
  exit 1
fi

echo "==> deploy $(git rev-parse --short HEAD)"

echo "==> ติดตั้ง dependencies"
npm ci --no-audit --no-fund

echo "==> prisma generate + migrate deploy"
npx prisma generate
npx prisma migrate deploy

echo "==> build"
npm run build:server

echo "==> reload pm2"
pm2 reload ecosystem.config.js --update-env
pm2 save

echo "==> เสร็จแล้ว"
