from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

import pytesseract
import fitz  # PyMuPDF
import io, os, shutil, re
from pytesseract import TesseractNotFoundError
from PIL import Image, ImageOps, ImageFilter


app = FastAPI(title="AI Dyslexie - OCR")

# ---------- Détection/Config de Tesseract ----------
def resolve_tesseract_cmd() -> str | None:
    """
    Essaie de trouver le binaire Tesseract :
    1) variable d'env TESSERACT_CMD
    2) chemin Windows par défaut
    3) PATH système
    """
    # 1) Priorité à la variable d'env
    env_cmd = os.environ.get("TESSERACT_CMD")
    if env_cmd and os.path.exists(env_cmd):
        return env_cmd

    # 2) Chemin Windows standard
    default_win = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    if os.path.exists(default_win):
        return default_win

    # 3) Cherche dans le PATH
    which = shutil.which("tesseract")
    if which:
        return which

    return None


TESS_CMD = resolve_tesseract_cmd()
if TESS_CMD:
    pytesseract.pytesseract.tesseract_cmd = TESS_CMD

# ---------- CORS ----------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # pour dev local
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Utils image / OCR ----------

def load_image_from_bytes(data: bytes) -> Image.Image:
    """Charge une image à partir de bytes, en RGB."""
    img = Image.open(io.BytesIO(data))
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    return img


def preprocess_for_ocr(pil_img: Image.Image) -> Image.Image:
    # Corrige la rotation EXIF (photos smartphone)
    pil_img = ImageOps.exif_transpose(pil_img)

    # Convertit en niveaux de gris
    gray = pil_img.convert("L")

    # Si c'est petit, on agrandit (ça aide beaucoup Tesseract)
    w, h = gray.size
    max_side = max(w, h)
    if max_side < 1000:
        scale = 1000 / max_side
        new_size = (int(w * scale), int(h * scale))
        gray = gray.resize(new_size, Image.LANCZOS)

    # Augmente un peu le contraste
    gray = ImageOps.autocontrast(gray)

    # Binarisation simple (noir / blanc)
    bw = gray.point(lambda x: 0 if x < 160 else 255, "1")

    # Détection d’orientation avec Tesseract
    try:
        osd = pytesseract.image_to_osd(gray)
        match = re.search(r"Rotate: (\d+)", osd)
        if match:
            angle = int(match.group(1))
            if angle != 0:
                bw = bw.rotate(-angle, expand=True)
    except Exception:
        # si ça plante, on laisse tel quel
        pass

    return bw


def ocr_image_pil(pil_img: Image.Image) -> str:
    """
    OCR robuste : pré-traitement + orientation auto, fra+eng → fallback eng.
    """
    if pil_img.mode not in ("L", "RGB", "1"):
        pil_img = pil_img.convert("RGB")

    pre = preprocess_for_ocr(pil_img)

    try:
        return pytesseract.image_to_string(pre, lang="fra+eng", config="--psm 6")
    except Exception:
        return pytesseract.image_to_string(pre, lang="eng", config="--psm 6")


def deskew_with_tesseract(img: Image.Image) -> Image.Image:
    """
    Utilise Tesseract OSD (Orientation and Script Detection)
    pour détecter l’angle et corriger la rotation de l’image.
    """
    try:
        osd = pytesseract.image_to_osd(img)
        match = re.search(r"Rotate: (\d+)", osd)
        if not match:
            return img

        angle = int(match.group(1))
        if angle == 0:
            return img

        # On tourne dans le sens inverse pour corriger
        rotated = img.rotate(-angle, expand=True)
        return rotated
    except Exception as e:
        print("Erreur OSD / deskew:", e)
        return img


def run_ocr_pil(img: Image.Image) -> str:
    """
    Pipeline complet :
    - prétraitement
    - correction orientation
    - OCR Tesseract avec fra+eng, fallback sur eng si fra non dispo
    """
    # Prétraitement + orientation
    pre = preprocess_for_ocr(img)
    oriented = deskew_with_tesseract(pre)

    config = "--oem 3 --psm 6"  # 6 = bloc de texte

    # On tente fra+eng, sinon eng seul
    try:
        return pytesseract.image_to_string(oriented, lang="fra+eng", config=config)
    except Exception:
        return pytesseract.image_to_string(oriented, lang="eng", config=config)

def extract_page_text_with_layout(page):
    """
    Récupère le texte d'une page en respectant :
    - les colonnes (gauche / droite)
    - l'ordre top → bottom dans chaque colonne
    """
    blocks = page.get_text("blocks")
    if not blocks:
        return ""

    page_width = page.rect.width
    mid_x = page_width / 2

    left_blocks = []
    right_blocks = []

    for b in blocks:
        x0, y0, x1, y1, text, block_no, block_type = b
        if block_type != 0:
            continue
        if not text or not text.strip():
            continue

        center_x = (x0 + x1) / 2
        if center_x < mid_x:
            left_blocks.append(b)
        else:
            right_blocks.append(b)

    # tri dans chaque colonne : du haut vers le bas, puis de gauche à droite
    left_blocks.sort(key=lambda b: (b[1], b[0]))
    right_blocks.sort(key=lambda b: (b[1], b[0]))

    def col_score(col):
        # score "importance" d'une colonne (surface totale de texte)
        return sum((b[2] - b[0]) * (b[3] - b[1]) for b in col)

    # on classe les colonnes : la plus "grosse" d'abord (généralement la colonne principale)
    columns = [left_blocks, right_blocks]
    columns = [c for c in columns if c]  # on enlève les vides
    columns.sort(key=col_score, reverse=True)

    lines = []

    for col in columns:
        for b in col:
            text = b[4].strip()
            if text:
                # on garde les retours à la ligne internes au bloc
                for line in text.splitlines():
                    if line.strip():
                        lines.append(line.strip())
        # ligne vide entre colonnes
        if lines and lines[-1] != "":
            lines.append("")

    return "\n".join(lines)


def merge_lines_smart(text: str) -> str:
    """
    Fusionne les lignes qui appartiennent au même paragraphe.
    Idée simple :
    - si une ligne ne se termine pas par . ! ? : ; et que la suivante commence par une minuscule,
      on les colle sur la même ligne.
    """
    raw_lines = text.split("\n")
    merged = []
    buffer = ""

    def flush_buffer():
        nonlocal buffer
        if buffer.strip():
            merged.append(buffer.strip())
        buffer = ""

    for i, line in enumerate(raw_lines):
        l = line.strip()
        if not l:
            flush_buffer()
            merged.append("")
            continue

        if not buffer:
            buffer = l
            continue

        end_char = buffer[-1]
        next_is_lower = len(l) > 0 and l[0].islower()

        if end_char not in ".!?;:" and next_is_lower:
            buffer += " " + l
        else:
            flush_buffer()
            buffer = l

    flush_buffer()
    # on évite les multiples lignes vides successives
    clean = []
    for l in merged:
        if l == "" and (not clean or clean[-1] == ""):
            continue
        clean.append(l)

    return "\n".join(clean)

# ---------- Endpoints ----------
@app.get("/")
def home():
    return {"message": "Bienvenue sur l'API AI Dyslexie 🚀"}


@app.get("/health")
def health():
    """
    Vérifie la dispo de Tesseract et renvoie sa version/chemin.
    """
    info = {
        "tesseract_cmd": TESS_CMD,
        "in_path": bool(shutil.which("tesseract")),
    }
    try:
        ver = pytesseract.get_tesseract_version()
        info["version"] = str(ver)
        info["ok"] = True
    except TesseractNotFoundError:
        info["ok"] = False
        info["error"] = "Tesseract non trouvé. Installe-le ou indique le chemin."
    except Exception as e:
        info["ok"] = False
        info["error"] = str(e)
    return info


@app.post("/ocr_image")
async def ocr_image(file: UploadFile = File(...)):
    """
    Lis le texte contenu dans une image (jpg, png, ...),
    avec :
    - prétraitement
    - détection d'orientation
    - OCR fra+eng
    """
    try:
        if not TESS_CMD and not shutil.which("tesseract"):
            return {"error": "Tesseract non trouvé. Installe-le ou configure TESSERACT_CMD."}

        data = await file.read()
        img = load_image_from_bytes(data)
        text = run_ocr_pil(img)

        return {"filename": file.filename, "text": text}
    except Exception as e:
        return {"error": str(e)}


@app.post("/ocr_pdf")
async def ocr_pdf(file: UploadFile = File(...)):
    """
    OCR PDF avancé :
    - détecte les colonnes
    - respecte l'ordre visuel
    - fusionne les lignes en paragraphes quand c'est logique
    - utilise OCR seulement si la page n'a pas de texte exploitable
    """
    try:
        contents = await file.read()
        pdf = fitz.open(stream=contents, filetype="pdf")

        all_pages_text = []

        for page in pdf:
            # 1️⃣ On essaie d'abord d'extraire le texte avec la mise en page
            layout_text = extract_page_text_with_layout(page)

            if layout_text.strip():
                page_text = layout_text
            else:
                # 2️⃣ Fallback : page scannée → OCR sur image
                pix = page.get_pixmap(dpi=220)
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                page_text = run_ocr_pil(img)

            # 3️⃣ Post-traitement : fusion des lignes “cassées”
            page_text = merge_lines_smart(page_text)
            all_pages_text.append(page_text.strip())

        pdf.close()

        final_text = "\n\n".join(all_pages_text)
        return {"text": final_text}

    except Exception as e:
        return {"error": str(e)}

