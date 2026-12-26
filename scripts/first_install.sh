#!/bin/bash
set -euo pipefail

ROOT="$HOME/google-account-manager"
REPO="https://github.com/kyongtai/google-account-manager.git"

if ! command -v swift >/dev/null 2>&1; then
  echo "Swift/Xcode Command Line Tools가 필요합니다."
  xcode-select --install
  exit 1
fi

if [[ -d "$ROOT/.git" ]]; then
  echo "기존 프로젝트 업데이트"
  git -C "$ROOT" pull --ff-only origin main
else
  echo "프로젝트 다운로드"
  git clone "$REPO" "$ROOT"
fi

echo "앱 빌드 및 설치"
bash "$ROOT/scripts/build_app.sh"
bash "$ROOT/scripts/install_app.sh"
