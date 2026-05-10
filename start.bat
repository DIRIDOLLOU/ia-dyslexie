@echo off
REM --- Se placer dans le dossier du projet ---
cd /d "%~dp0"

REM --- Activer le venv ---
call .\.venv\Scripts\activate.bat

REM (optionnel) préciser le chemin de Tesseract si besoin
set TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe

REM --- Lancer l'API FastAPI dans une nouvelle fenêtre ---
start "API AI Dyslexie" cmd /k ".\.venv\Scripts\activate.bat && python -m uvicorn apps.api.main:app --reload"

REM --- Ouvrir la doc Swagger (utile pour test direct) ---
start "" http://127.0.0.1:8000/docs

REM --- Ouvrir ton site (index.html) ---
start "" "%cd%\index.html"
