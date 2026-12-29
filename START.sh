#!/bin/sh
# Installs, builds and starts SeattleSocial at http://localhost:3001
set -e
cd "$(dirname "$0")"
npm run setup
npm run build
npm start
