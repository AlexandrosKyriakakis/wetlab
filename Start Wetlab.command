#!/bin/zsh
set -e
cd -- "${0:A:h}"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v npm >/dev/null; then
  echo "Install Node.js 24 from https://nodejs.org/ and open this file again."
  read -r '?Press Return to close.'
  exit 1
fi
exec npm start -- --open
