@echo off
setlocal
cd /d "%~dp0"

if not exist "backend\.venv\Scripts\python.exe" (
    echo Backend virtual environment not found.
    echo Follow the one-time setup instructions in README.md first.
    pause
    exit /b 1
)

if not exist "frontend\node_modules\vite\bin\vite.js" (
    echo Frontend dependencies not found. Run "npm install --prefix frontend" first.
    pause
    exit /b 1
)

if not exist "node_modules\concurrently\dist\bin\concurrently.js" (
    echo Root dependencies not found. Run "npm install" in this directory first.
    pause
    exit /b 1
)

call npm start
if errorlevel 1 (
    echo.
    echo One or more servers stopped with an error.
    pause
)

endlocal