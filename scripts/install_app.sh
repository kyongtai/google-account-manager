#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/dist/Google Account Manager.app"
TARGET="/Applications/Google Account Manager.app"

if [[ ! -d "$APP" ]]; then
  echo "먼저 scripts/build_app.sh 를 실행하세요."
  exit 1
fi

echo "기존 앱 종료"
osascript -e 'tell application "Google Account Manager" to quit' >/dev/null 2>&1 || true
sleep 1

echo "Applications에 설치"
sudo rm -rf "$TARGET"
sudo ditto "$APP" "$TARGET"

echo "설치 완료"
open "$TARGET"
