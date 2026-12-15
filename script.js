// ---------- Theme ----------
const root = document.documentElement;
let isDark = localStorage.getItem("portfolio_theme") !== "light";

function applyTheme() {
  root.classList.toggle("dark", isDark);
  root.classList.toggle("light", !isDark);
  document.querySelectorAll("[data-theme-icon]").forEach((b) => {
    b.textContent = isDark ? "☀" : "☾";
  });
  localStorage.setItem("portfolio_theme", isDark ? "dark" : "light");
}

// ---------- Language ----------
let lang = localStorage.getItem("portfolio_lang") === "en" ? "en" : "fr";

function applyLang() {
  const attr = lang === "en" ? "data-en" : "data-fr";
  document.querySelectorAll(`[${attr}]`).forEach((el) => {
    const val = el.getAttribute(attr);
    if (val == null) return;
    if (val.includes("<")) el.innerHTML = val;
    else el.textContent = val;
  });
  document.querySelectorAll("[data-lang-label]").forEach((b) => {
    b.textContent = lang === "fr" ? "EN" : "FR";
  });
  document.documentElement.setAttribute("lang", lang);
  localStorage.setItem("portfolio_lang", lang);
}

document.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  if (t.closest("[data-theme-toggle]")) {
    isDark = !isDark;
    applyTheme();
  }
  if (t.closest("[data-lang-toggle]")) {
    lang = lang === "fr" ? "en" : "fr";
    applyLang();
  }
});

// ---------- Smooth scroll for hash links ----------
document.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const a = t.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute("href");
  if (!id || id.length <= 1) return;
  const el = document.querySelector(id);
  if (el) {
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth" });
  }
});

// ---------- Scroll reveal ----------
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        io.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// ---------- Active nav highlight ----------
const sections = ["accueil", "apropos", "productions", "contact"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

if (sections.length) {
  const navIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        document.querySelectorAll(".nav-links a").forEach((a) => {
          a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id);
        });
      });
    },
    { threshold: 0.4 }
  );
  sections.forEach((s) => navIO.observe(s));
}

// ---------- Année ----------
const y = document.getElementById("year");
if (y) y.textContent = new Date().getFullYear();

// Initialisation au chargement
applyTheme();
applyLang();

// ---------- PDF (lecteur intégré, basé sur PDF.js) ----------
const PDFJS_VER = "3.11.174";
let pdfjsPromise = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfjsPromise) return pdfjsPromise;
  pdfjsPromise = new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VER}/pdf.min.js`;
    sc.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VER}/pdf.worker.min.js`;
      resolve(window.pdfjsLib);
    };
    sc.onerror = () => { pdfjsPromise = null; reject(new Error("PDF.js indisponible")); };
    document.head.appendChild(sc);
  });
  return pdfjsPromise;
}

// Chemin normalisé (les "\\" de Windows deviennent des "/") et document partagé : un PDF n'est téléchargé qu'une fois
const pdfUrl = (p) => encodeURI(p.replace(/\\/g, "/"));
const pdfDocs = new Map();
function getPdfDoc(url) {
  if (!pdfDocs.has(url)) {
    const p = loadPdfJs().then((lib) => lib.getDocument(url).promise);
    p.catch(() => pdfDocs.delete(url));
    pdfDocs.set(url, p);
  }
  return pdfDocs.get(url);
}

// Aperçu (page 1) dans les tuiles : <div class="img-wrap" data-pdf-thumb="chemin.pdf">, chargé quand la tuile approche de l'écran
async function renderPdfThumb(wrap) {
  try {
    const doc = await getPdfDoc(pdfUrl(wrap.dataset.pdfThumb));
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(2, 600 / base.width) });
    const canvas = document.createElement("canvas");
    canvas.className = "pdf-thumb";
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    wrap.insertBefore(canvas, wrap.firstChild);
    wrap.classList.add("has-pdf-thumb");
  } catch (err) {
    wrap.classList.add("pdf-thumb-failed");
    console.warn("Aperçu PDF impossible :", wrap.dataset.pdfThumb, err);
  }
}
const thumbIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    thumbIO.unobserve(en.target);
    renderPdfThumb(en.target);
  });
}, { rootMargin: "400px 0px" });
document.querySelectorAll("[data-pdf-thumb]").forEach((w) => thumbIO.observe(w));

// Lecteur dans le pop-up
let pdfToken = 0;
function openPdf(container, src) {
  const token = ++pdfToken;
  const url = pdfUrl(src);
  const fr = lang !== "en";
  container.innerHTML = `
    <div class="pdf-viewer">
      <div class="pdf-scroll"><div class="pdf-pages"></div><p class="pdf-status">${fr ? "Chargement du document…" : "Loading document…"}</p></div>
      <div class="pdf-bar">
        <button type="button" class="pdf-btn" data-pdf="prev" aria-label="${fr ? "Page précédente" : "Previous page"}">‹</button>
        <span class="pdf-count"><span data-pdf-cur>1</span> / <span data-pdf-total>–</span></span>
        <button type="button" class="pdf-btn" data-pdf="next" aria-label="${fr ? "Page suivante" : "Next page"}">›</button>
        <span class="pdf-sep"></span>
        <button type="button" class="pdf-btn" data-pdf="out" aria-label="Zoom −">−</button>
        <span class="pdf-count" data-pdf-zoom>100%</span>
        <button type="button" class="pdf-btn" data-pdf="in" aria-label="Zoom +">+</button>
        <span class="pdf-sep"></span>
        <a class="pdf-btn" href="${url}" target="_blank" rel="noreferrer" aria-label="${fr ? "Ouvrir dans un nouvel onglet" : "Open in a new tab"}">↗</a>
      </div>
    </div>`;
  const scroll = container.querySelector(".pdf-scroll");
  const pagesEl = container.querySelector(".pdf-pages");
  const status = container.querySelector(".pdf-status");
  const curEl = container.querySelector("[data-pdf-cur]");
  const totalEl = container.querySelector("[data-pdf-total]");
  const zoomEl = container.querySelector("[data-pdf-zoom]");
  let doc = null, sizes = [], wraps = [], zoom = 1, gen = 0, current = 0;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) renderPage(en.target); });
  }, { root: scroll, rootMargin: "700px 0px" });

  async function renderPage(w) {
    if (token !== pdfToken || w.dataset.done === "1") return;
    w.dataset.done = "1";
    const myGen = gen;
    const page = await doc.getPage(+w.dataset.i + 1);
    const cssW = parseFloat(w.style.width);
    const base = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: (cssW / base.width) * dpr });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    if (token !== pdfToken || myGen !== gen) return;
    w.innerHTML = "";
    w.appendChild(canvas);
  }

  function layout() {
    gen++;
    const avail = Math.max(240, scroll.clientWidth - 32);
    wraps.forEach((w, i) => {
      const { w: pw, h: ph } = sizes[i];
      const baseW = ph > pw ? Math.min(avail, 640) : avail; // pages portrait : largeur plafonnée
      const cssW = baseW * zoom;
      w.style.width = cssW + "px";
      w.style.height = (cssW * ph) / pw + "px";
      w.dataset.done = "";
      w.innerHTML = "";
      io.unobserve(w);
      io.observe(w);
    });
    zoomEl.textContent = Math.round(zoom * 100) + "%";
  }

  function goTo(i) {
    i = Math.max(0, Math.min(wraps.length - 1, i));
    scroll.scrollTo({ top: wraps[i].offsetTop - 12, behavior: "smooth" });
  }

  scroll.addEventListener("scroll", () => {
    const mid = scroll.scrollTop + scroll.clientHeight * 0.35;
    let idx = 0;
    wraps.forEach((w, i) => { if (w.offsetTop <= mid) idx = i; });
    current = idx;
    curEl.textContent = idx + 1;
  });

  container.querySelector(".pdf-bar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pdf]");
    if (!b) return;
    const act = b.dataset.pdf;
    if (act === "prev") goTo(current - 1);
    if (act === "next") goTo(current + 1);
    if (act === "in" || act === "out") {
      const keep = current;
      zoom = Math.max(0.5, Math.min(3, zoom + (act === "in" ? 0.25 : -0.25)));
      layout();
      scroll.scrollTop = wraps[keep].offsetTop - 12;
    }
  });

  getPdfDoc(url)
    .then(async (d) => {
      if (token !== pdfToken) return;
      doc = d;
      sizes = await Promise.all(
        Array.from({ length: d.numPages }, async (_, i) => {
          const v = (await d.getPage(i + 1)).getViewport({ scale: 1 });
          return { w: v.width, h: v.height };
        })
      );
      if (token !== pdfToken) return;
      totalEl.textContent = d.numPages;
      sizes.forEach((_, i) => {
        const w = document.createElement("div");
        w.className = "pdf-page";
        w.dataset.i = i;
        pagesEl.appendChild(w);
        wraps.push(w);
      });
      status.remove();
      layout();
    })
    .catch((err) => {
      console.warn("Lecteur PDF indisponible, affichage de secours :", err);
      if (token !== pdfToken) return;
      container.innerHTML = `<iframe src="${url}"></iframe>`;
    });
}

// ---------- Project Lightbox ----------
const lightbox = document.getElementById("lightbox");
if (lightbox) {
  const lbMedia = document.getElementById("lightboxMedia");
  const lbCat = document.getElementById("lightboxCat");
  const lbTitle = document.getElementById("lightboxTitle");
  const lbDesc = document.getElementById("lightboxDesc");
  const lbYear = document.getElementById("lightboxYear");

function openLightbox(card) {
    const d = card.dataset;
    const isPhoto = d.type === "photo";
    
    // Active le mode photo minimaliste si c'est une photo
    lightbox.classList.toggle("is-photo", isPhoto);

    if (isPhoto) {
      // Pour les photos : juste le titre et l'image
      const title = d.title || d.titleFr || "";
      lbTitle.setAttribute("data-fr", title);
      lbTitle.setAttribute("data-en", d.titleEn || title);
      lbMedia.innerHTML = `<img src="${d.src}" alt="${title}" />`;
      lbMedia.classList.remove("is-pending", "is-portrait");
    } else {
      // Pour les autres projets (vidéos, design, DA) : affichage complet
      lbCat.setAttribute("data-fr", d.catFr || "");
      lbCat.setAttribute("data-en", d.catEn || "");
      lbTitle.setAttribute("data-fr", d.titleFr || "");
      lbTitle.setAttribute("data-en", d.titleEn || "");
      lbDesc.setAttribute("data-fr", d.descFr || "");
      lbDesc.setAttribute("data-en", d.descEn || "");
      lbYear.textContent = d.year || "";

      if (d.type === "video") {
        lbMedia.innerHTML = `<iframe src="${d.src}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
        lbMedia.classList.remove("is-pending");
      } else if (d.type === "pdf" && d.src) {
        lbMedia.classList.remove("is-pending");
        openPdf(lbMedia, d.src);
      } else if (d.type === "pending" || d.type === "pdf") {
        lbMedia.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 12h6M12 9v6"/></svg><span data-fr="Média à venir" data-en="Media coming soon">Média à venir</span>`;
        lbMedia.classList.add("is-pending");
      } else {
        lbMedia.innerHTML = `<img src="${d.src}" alt="${d.titleFr || ""}" />`;
        lbMedia.classList.remove("is-pending");
      }
      lbMedia.classList.toggle("is-portrait", d.aspect === "portrait");
    }

    lbMedia.classList.toggle("is-pdf", d.type === "pdf");
    lbMedia.classList.toggle("is-contain", d.fit === "contain");
    lbMedia.classList.toggle("is-light", d.bg === "light");

    applyLang();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-open");
  }

  function closeLightbox() {
    pdfToken++;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lightbox-open");
    setTimeout(() => {
      lbMedia.innerHTML = "";
    }, 350);
  }

  document.querySelectorAll(".js-project").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target instanceof Element && e.target.closest("a")) return;
      e.preventDefault();
      openLightbox(card);
    });
  });

  document.querySelectorAll("[data-lightbox-close]").forEach((el) => {
    el.addEventListener("click", closeLightbox);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox.classList.contains("is-open")) closeLightbox();
  });
}

// ---------- Vision ScrollSpy (Highlight active section on scroll) ----------
const visionSections = document.querySelectorAll(".vision-sections section");
const visionLinks = document.querySelectorAll(".vision-link");

if (visionSections.length > 0 && visionLinks.length > 0) {
  const visionIO = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      
      // Récupère l'ID de la section visible
      const id = entry.target.getAttribute("id");
      
      // Met à jour la classe "active" sur tous les liens du menu vision
      visionLinks.forEach((link) => {
        link.classList.toggle("active", link.getAttribute("href") === "#" + id);
      });
    });
  }, { 
    threshold: 0.15, 
    rootMargin: "-20% 0px -40% 0px" // Déclenche le changement un peu avant le milieu de l'écran
  });

  visionSections.forEach((section) => visionIO.observe(section));
}