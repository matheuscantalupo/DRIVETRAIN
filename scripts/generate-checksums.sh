#!/usr/bin/env bash
set -euo pipefail

VERSION=$(node -p "require('./package.json').version")
CHECKSUM_FILE="Drivetrain-${VERSION}-SHA256SUMS.txt"

mkdir -p release
cd release

rm -f SHA256SUMS SHA256SUMS.txt Drivetrain-*-SHA256SUMS.txt
FILES=()
shopt -s nullglob
for f in Drivetrain-${VERSION}-x86_64.AppImage Drivetrain-${VERSION}-source.zip *.AppImage; do
  if [[ -f "$f" ]]; then
    # Deduplicate
    skip=0
    for existing in "${FILES[@]+"${FILES[@]}"}"; do
      [[ "$existing" == "$f" ]] && skip=1 && break
    done
    [[ $skip -eq 0 ]] && FILES+=("$f")
  fi
done
shopt -u nullglob

if [[ ${#FILES[@]} -eq 0 ]]; then
  echo "Nenhum arquivo de distribuição encontrado em release/." >&2
  exit 1
fi

sha256sum "${FILES[@]}" > "${CHECKSUM_FILE}"
cat "${CHECKSUM_FILE}"
