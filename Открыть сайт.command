#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  printf '%s\n' 'Для локального запуска нужен Node.js. Подробности есть в README.md.'
  exit 1
fi
exec node scripts/demo.mjs --open
