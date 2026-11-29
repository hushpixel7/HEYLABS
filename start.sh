#!/usr/bin/env bash
set -e

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed. Download Node.js 20+ from https://nodejs.org/"
  exit 1
fi

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "Created .env from .env.example."
  echo "Please open .env and set your GEMINI_API_KEY, then run ./start.sh again."
  exit 0
fi

if grep -q 'MY_GEMINI_API_KEY' .env; then
  echo "Please replace MY_GEMINI_API_KEY inside .env with your real Gemini API key first."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

echo "Starting HEY LABS at http://localhost:3000 ..."
npm run dev
