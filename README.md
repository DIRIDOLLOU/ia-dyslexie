# AI Dyslexie — Lecteur intelligent pour personnes dyslexiques

Une application web qui extrait le texte d'un PDF ou d'une image via OCR, puis l'affiche dans une interface adaptée aux personnes dyslexiques : polices spécialisées, espacement réglable, lecture à voix haute, et mise en évidence des mots difficiles.

## Fonctionnalités

- Upload de PDF ou d'image (JPG, PNG)
- Extraction de texte par OCR (Tesseract) avec détection de colonnes et correction d'orientation
- Affichage adapté avec polices dyslexie-friendly (Lexend, OpenDyslexic, Dyslexie Font)
- Réglage de la taille du texte et de l'espacement des lignes
- Soulignement des mots longs et des mots techniques
- Lecture à voix haute (Text-to-Speech natif)
- Export du texte en PDF
- Thèmes de couleur (clair, blanc, sombre)

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | Python, FastAPI, Uvicorn |
| OCR | Tesseract, pytesseract, PyMuPDF (fitz), Pillow |
| Frontend | HTML / CSS / JavaScript (vanilla) |

## Prérequis

- Python 3.10+
- [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) installé sur la machine
  - Windows : `C:\Program Files\Tesseract-OCR\tesseract.exe`
  - Langues requises : `fra` + `eng`

## Installation

```bash
# Cloner le projet
git clone https://github.com/DIRIDOLLOU/ia-dyslexie.git
cd ia-dyslexie

# Créer et activer l'environnement virtuel
python -m venv .venv
.venv\Scripts\activate      # Windows
source .venv/bin/activate   # macOS/Linux

# Installer les dépendances
pip install fastapi uvicorn pytesseract pymupdf pillow
```

## Lancement

**Windows (méthode rapide) :**
```
double-cliquer sur start.bat
```

**Manuel :**
```bash
# Activer le venv
.venv\Scripts\activate

# Lancer l'API
python -m uvicorn apps.api.main:app --reload

# Ouvrir index.html dans le navigateur
```

L'API est disponible sur `http://127.0.0.1:8000`  
La doc Swagger est sur `http://127.0.0.1:8000/docs`

## Structure du projet

```
ia-dyslexie/
├── apps/
│   └── api/
│       └── main.py        # API FastAPI (OCR, endpoints)
├── static/
│   ├── script.js          # Logique frontend
│   └── style.css          # Styles
├── index.html             # Interface utilisateur
├── start.bat              # Script de lancement Windows
└── README.md
```

## Auteur

**DIRIDOLLOU** — [github.com/DIRIDOLLOU](https://github.com/DIRIDOLLOU)
