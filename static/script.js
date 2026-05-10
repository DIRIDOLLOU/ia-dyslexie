// ==== CONFIG ====
const API_BASE = "http://127.0.0.1:8000";  // ton API FastAPI
// =================
// 🔤 Liste des mots difficiles + définitions simples
const WORD_DEFINITIONS = {
  "algorithme": "Suite d’étapes logiques pour résoudre un problème.",
  "algorithmes": "Plusieurs suites d’étapes logiques pour résoudre des problèmes.",
  "fonctionnalité": "Fonction précise d’un logiciel ou d’une application.",
  "fonctionnalités": "Ensemble des fonctions proposées par un logiciel.",
  "synchronisation": "Action de mettre plusieurs choses au même moment.",
  "complexe": "Qui est compliqué, avec beaucoup d’éléments.",
  "complexité": "Niveau de difficulté ou de complication.",
  "système": "Ensemble d’éléments qui fonctionnent ensemble.",
  "systèmes": "Plusieurs ensembles d’éléments qui fonctionnent ensemble.",
  "programmation": "Action d’écrire du code pour dire à l’ordinateur quoi faire.",
  "intelligence": "Capacité à comprendre, apprendre et s’adapter.",
  "artificielle": "Qui est créé par l’humain (et pas naturel).",
  "application": "Programme que tu utilises, par exemple sur téléphone ou ordinateur.",
  "interface": "La partie visible avec laquelle l’utilisateur interagit.",
  "catégoriser": "Ranger des éléments par groupe ou catégorie.",
  "automatiquement": "Qui se fait tout seul, sans action manuelle."
};

// RÉFÉRENCES AUX ÉLÉMENTS HTML
const fileInput    = document.getElementById("fileInput");
const fileButton   = document.getElementById("fileButton");
const fileName     = document.getElementById("fileName");
const analyzeBtn   = document.getElementById("analyzeBtn");
const statusEl     = document.getElementById("status");
const resultEl     = document.getElementById("result");       // textarea
const copyBtn      = document.getElementById("copyBtn");
const speakBtn     = document.getElementById("speakBtn");
const stopBtn      = document.getElementById("stopBtn");
const exportPdfBtn = document.getElementById("exportPdfBtn");
const toggleDys    = document.getElementById("toggleDys");
const pedagoText   = document.getElementById("pedagoText");
const togglePrefsBtn = document.getElementById("togglePrefsBtn");
const readingPrefs   = document.getElementById("readingPrefs");
const fontSizeRange  = document.getElementById("fontSizeRange");
const spacingToggle  = document.getElementById("spacingToggle");
const fontRadios     = document.querySelectorAll("input[name='fontChoice']");
const themeButtons   = document.querySelectorAll(".theme-btn");


// Ouvrir / fermer le panneau
togglePrefsBtn?.addEventListener("click", () => {
  readingPrefs.classList.toggle("hidden");
});

// Taille du texte
fontSizeRange?.addEventListener("input", () => {
  if (pedagoText) {
    pedagoText.style.fontSize = fontSizeRange.value + "px";
  }
});

// Espacement des lignes
spacingToggle?.addEventListener("change", () => {
  if (pedagoText) {
    pedagoText.style.lineHeight = spacingToggle.checked ? "2" : "1.6";
  }
});

// Choix de la police
fontRadios.forEach(radio => {
  radio.addEventListener("change", () => {
    if (!pedagoText) return;
    pedagoText.classList.remove("font-default", "font-lexend", "font-comic");
    if (radio.value === "default") pedagoText.classList.add("font-default");
    if (radio.value === "lexend")  pedagoText.classList.add("font-lexend");
    if (radio.value === "comic")   pedagoText.classList.add("font-comic");
  });
});

// Thèmes (fond + couleur texte)
themeButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const bg = btn.getAttribute("data-bg");
    const color = btn.getAttribute("data-color");
    const block = document.getElementById("pedagoBlock");
    if (block) {
      block.style.backgroundColor = bg;
      block.style.color = color;
    }
  });
});
// =========================
//  LISTE DES MOTS DIFFICILES
// =========================
const DIFFICULT_WORDS = [
  "algorithme",
  "algorithmes",
  "fonctionnalité",
  "fonctionnalités",
  "synchronisation",
  "complexe",
  "complexité",
  "système",
  "systèmes",
  "programmation",
  "intelligence",
  "artificielle",
  "application",
  "interface"
];

// 👉 Mise en forme dyslexie (espacement + paragraphes)
function formatForDyslexia(text) {
  if (!text) return "";
  let t = text.replace(/\s+/g, " ").trim();      // nettoie les espaces multiples
  t = t.replace(/([\.!?])\s+/g, "$1\n\n");       // double saut de ligne après . ! ?
  return t;
}
// Retourne true si une ligne "ressemble" à un titre
function isLikelyHeading(str) {
  let s = str.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  s = s.trim();
  if (!s) return false;

  // ❌ Si la ligne contient des chiffres (adresses, dates, etc.) → pas un titre
  if (/\d/.test(s)) return false;

  if (s.length > 40) return false;
  if (/[.:;]/.test(s)) return false;

  const lettersOnly = s.replace(/[^A-Za-z ]/g, "");
  if (lettersOnly.length < 3) return false;

  const upperCount = (lettersOnly.match(/[A-Z]/g) || []).length;
  const ratio = upperCount / lettersOnly.length;

  return ratio >= 0.7;
}


// Affiche le texte brut en respectant les lignes
// et en détectant automatiquement les titres
function renderPedagoFromLines(container, rawText) {
  if (!container) return;

  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  container.innerHTML = "";

  lines.forEach(line => {
    const trimmed = line.trim();

    if (!trimmed) {
      // ligne vide → séparateur
      const br = document.createElement("br");
      container.appendChild(br);
      return;
    }

    const p = document.createElement("p");
    p.className = "pedago-line";
    p.innerHTML = enhanceForReading(trimmed); // garde les mots longs / difficiles
    container.appendChild(p);
  });
}





// 👉 Mise en forme pédagogique : mots longs + mots difficiles
// ✅ Mots considérés comme "difficiles" (techniques)


// Transforme le texte brut en HTML pédagogique (mots longs / difficiles)
function enhanceForReading(text) {
  if (!text) return "";

  // On garde les espaces séparés pour ne pas casser la mise en forme
  const tokens = text.split(/(\s+)/);
  let html = "";

  tokens.forEach(token => {
    // Si c'est juste des espaces, on les laisse
    if (/^\s+$/.test(token)) {
      html += token;
      return;
    }

    // Mot “nettoyé” (sans accents ni ponctuation pour comparaison)
    const clean = token
      .normalize("NFD").replace(/\p{Diacritic}/gu, "") // enlève accents
      .toLowerCase()
      .replace(/[.,;:!?()«»"'”“]/g, "");

    let classes = [];
    let extraAttrs = "";

    // Est-ce un mot difficile (liste + dico) ?
    const isDifficult = DIFFICULT_WORDS.includes(clean) || WORD_DEFINITIONS[clean];

    if (isDifficult) {
      classes.push("word-hard");
      const def = WORD_DEFINITIONS[clean];
      if (def) {
        // Tooltip natif du navigateur
        const safeDef = def.replace(/"/g, "&quot;");
        extraAttrs += ` title="${safeDef}"`;
      }
    } else if (clean.length >= 8) {
      // Mot long (>= 8 lettres)
      classes.push("word-long");
    }

    if (classes.length > 0) {
      html += `<span class="${classes.join(" ")}"${extraAttrs}>${token}</span>`;
    } else {
      html += token;
    }
  });

  return html;
}


// 👉 Toggle mode dyslexie
toggleDys?.addEventListener("change", () => {
  document.body.classList.toggle("dyslexic-mode", toggleDys.checked);
});

// 👉 Bouton "Choisir un fichier"
fileButton?.addEventListener("click", () => {
  fileInput?.click();
});

// Quand un fichier est choisi, on affiche son nom
fileInput?.addEventListener("change", () => {
  if (fileInput.files && fileInput.files.length > 0) {
    fileName.textContent = fileInput.files[0].name;
  } else {
    fileName.textContent = "Aucun fichier choisi";
  }
});

analyzeBtn?.addEventListener("click", async () => {
  if (!fileInput.files || fileInput.files.length === 0) {
    alert("Choisis d'abord un fichier.");
    return;
  }

  const file = fileInput.files[0];
  let url = `${API_BASE}/ocr_image`;

  // Si c'est un PDF → autre endpoint
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    url = `${API_BASE}/ocr_pdf`;
  }

  const formData = new FormData();
  formData.append("file", file);

  statusEl.textContent = "Analyse en cours...";

  try {
    const response = await fetch(url, {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error("HTTP " + response.status + " - " + errorText);
    }

    const data    = await response.json();
    const rawText = typeof data === "string" ? data : (data.text || "");

    // Texte adapté pour la dyslexie (sauts de lignes, etc.)
    const formatted = formatForDyslexia(rawText);

    // 📝 On remplit le textarea caché (pour copier, lire à voix haute, PDF)
    resultEl.value = formatted;

    // 🎯 Version affichée dans "Version pédagogique du texte"
    // 🎯 Version affichée + définitions au survol, en lignes avec tirets
    if (pedagoText) {
      renderPedagoFromLines(pedagoText, rawText);
    }

    statusEl.textContent = "Analyse terminée ✅";
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Erreur pendant l'analyse : " + err.message;
  }
});


// 👉 Bouton "Copier"
copyBtn?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultEl.value);
    alert("Texte copié dans le presse-papiers.");
  } catch (err) {
    alert("Impossible de copier : " + err.message);
  }
});

// 👉 Lecture à voix haute
speakBtn?.addEventListener("click", () => {
  const text = resultEl.value;
  if (!text.trim()) {
    alert("Il n'y a pas de texte à lire.");
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
});

// 👉 Stop lecture
stopBtn?.addEventListener("click", () => {
  window.speechSynthesis.cancel();
});

// 👉 Exporter en PDF
exportPdfBtn?.addEventListener("click", () => {
  const { jsPDF } = window.jspdf;
  const doc  = new jsPDF();
  const text = resultEl.value || "";
  const lines = doc.splitTextToSize(text, 180); // 180 mm de large
  doc.text(lines, 10, 10);
  doc.save("texte_dyslexie.pdf");
});

// Découpe le texte d'un élément en mots, chaque mot dans un <span>
function wrapWordsInSpans(element) {
  const text = element.textContent;
  const tokens = text.split(/(\s+)/); // garde les espaces

  element.innerHTML = "";

  tokens.forEach(token => {
    // si c'est juste des espaces / retours à la ligne → on laisse tel quel
    if (/^\s+$/.test(token)) {
      element.append(token);
      return;
    }

    // Mot nettoyé pour tester (comme dans enhanceForReading)
    const clean = token
      .normalize("NFD").replace(/\p{Diacritic}/gu, "") // enlève les accents
      .toLowerCase()
      .replace(/[.,;:!?()«»"'”“]/g, "");

    // classes CSS à appliquer
    const classes = ["word-with-def"]; // pour les définitions au survol

    // mot difficile ?
    const isDifficult = DIFFICULT_WORDS.includes(clean) || WORD_DEFINITIONS[clean];

    if (isDifficult) {
      classes.push("word-hard");
    } else if (clean.length >= 8) {
      // sinon : mot long (>= 8 lettres)
      classes.push("word-long");
    }

    const span = document.createElement("span");
    span.className = classes.join(" ");
    span.textContent = token;
    element.append(span);
  });
}

 

const tooltip = document.getElementById("wordTooltip");
const definitionCache = {};
let currentWord = null;

// Nettoie un mot (enlève ponctuation autour)
function cleanWord(raw) {
  return raw
    .toLowerCase()
    .replace(/^[^a-zà-ÿ0-9]+|[^a-zà-ÿ0-9]+$/gi, "");
}

// Récupère une définition courte via l'API Wikipédia FR
async function fetchDefinition(word) {
  const url = `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(word)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    if (!data.extract) return null;

    // On garde 1 à 2 phrases max
    const sentences = data.extract.split(". ");
    return sentences.slice(0, 2).join(". ") + ".";
  } catch (err) {
    console.error("Erreur définition :", err);
    return null;
  }
}

function showDefinitionInSidebar(word, def) {
  tooltip.style.display = "block";
  tooltip.innerHTML = `<strong>${word}</strong><br>${def}`;
}
document.addEventListener("mouseover", async (e) => {
  const target = e.target;

  if (!target.classList.contains("word-with-def")) return;

  const rawWord = target.textContent;
  const word = cleanWord(rawWord);
  if (!word) return;

  currentWord = word;

  // Si on a déjà la définition en cache → on l'affiche direct
  if (definitionCache[word]) {
    showDefinitionInSidebar(rawWord, definitionCache[word]);
    return;
  }

  // Sinon on affiche "Recherche..." le temps de l'appel
  tooltip.style.display = "block";
  tooltip.innerHTML = `<strong>${rawWord}</strong><br>Recherche de la définition...`;

  const def = await fetchDefinition(word);

  // Si entre temps on a survolé un autre mot → on ignore la réponse
  if (currentWord !== word) return;

  if (def) {
    definitionCache[word] = def;
    showDefinitionInSidebar(rawWord, def);
  } else {
    definitionCache[word] = "Aucune définition trouvée.";
    showDefinitionInSidebar(rawWord, "Aucune définition trouvée.");
  }
});

// Quand la souris quitte le mot → on peut cacher le bloc (ou le laisser, comme tu veux)
document.addEventListener("mouseout", (e) => {
  // Quand on quitte un mot → on masque le panneau de définition
  if (e.target.classList.contains("word-with-def")) {
    tooltip.style.display = "none";
  }
});


function renderPedagoFromLines(container, rawText) {
    const lines = rawText.split("\n");

    container.innerHTML = "";

    for (let line of lines) {
        line = line.trim();

        if (!line) {
            container.append(document.createElement("br"));
            continue;
        }

        // On n'ajoute PAS de tirets
        // On respecte EXACTEMENT le PDF

        const p = document.createElement("p");
        p.innerHTML = enhanceForReading(line);
        container.appendChild(p);
    }
}

function renderPedagoFromLines(container, rawText) {
  if (!container) return;

  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  container.innerHTML = "";

  lines.forEach(line => {
    const trimmed = line.trim();

    if (!trimmed) {
      const br = document.createElement("br");
      container.appendChild(br);
      return;
    }

    const p = document.createElement("p");
    p.className = "pedago-line";
    p.innerHTML = enhanceForReading(trimmed);
    container.appendChild(p);
  });
}


const root = document.documentElement;

fontRadios.forEach(radio => {
  radio.addEventListener('change', () => {
    root.classList.remove('font-standard', 'font-lexend', 'font-opendys', 'font-dyslexie');

    if (radio.value === "lexend") root.classList.add('font-lexend');
    if (radio.value === "opendys") root.classList.add('font-opendys');
    if (radio.value === "dyslexie") root.classList.add('font-dyslexie');
    if (radio.value === "standard") root.classList.add('font-standard');
  });
});