#!/usr/bin/env bash
set -euo pipefail

echo "[1/4] Verificando tipos e executando testes..."
npm run lint
npm test

echo "[2/4] Compilando frontend (Vite)..."
npm run build

echo "[3/4] Garantindo dependências de empacotamento Electron..."
if ! node -e "require.resolve('electron'); require.resolve('electron-builder');" >/dev/null 2>&1; then
  npm install --no-save --no-package-lock --legacy-peer-deps electron electron-builder
fi

echo "[4/4] Gerando AppImage Linux x86_64..."
npx electron-builder --linux AppImage --x64 --publish never

./scripts/generate-checksums.sh
echo "Concluído! Verifique a pasta release/."
