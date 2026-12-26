#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 업데이트 시작"
sleep 2

echo "[1/4] GitHub 최신 소스 확인"
git fetch origin main
git pull --ff-only origin main

echo "[2/4] 최신 버전 빌드"
bash "$ROOT/scripts/build_app.sh"

echo "[3/4] 앱 설치"
bash "$ROOT/scripts/install_app.sh"

echo "[4/4] 업데이트 완료"
echo "로그: ~/Library/Logs/GoogleAccountManager-update.log"
