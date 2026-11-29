@echo off
setlocal enabledelayedexpansion

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js is not installed. Download Node.js 20+ from https://nodejs.org/
  pause
  exit /b 1
)

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Created .env from .env.example.
  echo Please open .env in Notepad, paste your GEMINI_API_KEY, save it, and run start.bat again.
  pause
  exit /b 0
)

findstr /C:"MY_GEMINI_API_KEY" ".env" >nul
if not errorlevel 1 (
  echo Please replace MY_GEMINI_API_KEY inside .env with your real Gemini API key first.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting HEY LABS at http://localhost:3000 ...
call npm run dev
pause
