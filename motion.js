// Motion layer for aashish110.github.io
// Uses the Motion library (https://motion.dev) from the jsDelivr CDN, so there
// is no build step: GitHub Pages serves this file as-is.
// If the library cannot load, or the visitor prefers reduced motion, the page
// stays fully visible (see the small inline script in <head>).

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const EASE = [0.22, 1, 0.36, 1];

// Elements that slide in as they reach the screen. Keep in sync with the
// ".motion :is(...)" list in styles.css.
const REVEAL = [
  ".proof-strip > div",
  ".section-head",
  ".theme",
  ".feature-video-copy",
  ".feature-video-frame",
  ".news-list li",
  ".filters",
  ".pub",
  ".patent-group",
  ".project",
  ".proto",
  ".video-card",
  ".timeline-col",
  ".cv-block",
  ".more-cv",
  ".contact-inner",
].join(",");

// These work with or without the animation library.
highlightActiveNav();
autoHideHeader();
spotlightCards();

if (!reduceMotion) {
  start();
}

async function start() {
  let M;
  try {
    M = await import("https://cdn.jsdelivr.net/npm/motion@12/+esm");
  } catch (error) {
    root.classList.remove("motion");
    return;
  }

  window.__motionReady = true;
  const { animate, inView, scroll, stagger } = M;

  scrollProgressBar(animate, scroll);
  heroIntro(animate, stagger);
  portraitParallax(animate, scroll);
  revealOnScroll(animate, inView, stagger);
  countUpStats(animate, inView);
  statementWordSweep(scroll);
  magneticButtons(animate);
}

/* ---------- Progress bar along the top ---------- */
function scrollProgressBar(animate, scroll) {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.prepend(bar);
  scroll(animate(bar, { scaleX: [0, 1] }, { ease: "linear" }));
}

/* ---------- Hero: name letter by letter, then the rest ---------- */
function heroIntro(animate, stagger) {
  const title = document.querySelector("#hero-title");
  if (title) {
    const text = title.textContent.trim();
    title.setAttribute("aria-label", text);
    title.textContent = "";
    text.split(" ").forEach((word, index, words) => {
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      wordEl.setAttribute("aria-hidden", "true");
      [...word].forEach((letter) => {
        const charEl = document.createElement("span");
        charEl.className = "char";
        charEl.textContent = letter;
        wordEl.append(charEl);
      });
      title.append(wordEl);
      if (index < words.length - 1) title.append(" ");
    });
    title.classList.add("is-split");
    animate(
      title.querySelectorAll(".char"),
      { y: ["110%", "0%"], opacity: [0, 1] },
      { duration: 0.9, delay: stagger(0.04, { startDelay: 0.15 }), ease: EASE },
    );
  }

  [
    [".hero .kicker", 0.05],
    [".hero .intro", 0.55],
    [".hero-facts", 0.7],
    [".hero-links", 0.82],
    [".id-links", 0.92],
  ].forEach(([selector, delay]) => {
    const el = document.querySelector(selector);
    if (el) animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.9, delay, ease: EASE });
  });

  const portrait = document.querySelector(".portrait");
  const frame = document.querySelector(".portrait-frame");
  if (portrait) animate(portrait, { opacity: [0, 1] }, { duration: 0.4, delay: 0.3 });
  if (frame) {
    animate(
      frame,
      { clipPath: ["inset(100% 0% 0% 0% round 8px)", "inset(0% 0% 0% 0% round 8px)"] },
      { duration: 1.2, delay: 0.3, ease: EASE },
    );
  }
}

/* ---------- Portrait drifts as the hero scrolls away ---------- */
function portraitParallax(animate, scroll) {
  const hero = document.querySelector(".hero");
  const img = document.querySelector(".portrait-frame img");
  if (!hero || !img) return;
  scroll(animate(img, { y: ["0%", "7%"], scale: [1.06, 1.12] }, { ease: "linear" }), {
    target: hero,
    offset: ["start start", "end start"],
  });
}

/* ---------- Slide in on scroll; things arriving together are staggered ---------- */
function revealOnScroll(animate, inView, stagger) {
  let batch = [];
  const flush = () => {
    const items = batch;
    batch = [];
    animate(items, { opacity: [0, 1], y: [30, 0] }, { duration: 0.8, delay: stagger(0.07), ease: EASE });
  };

  document.querySelectorAll(REVEAL).forEach((el) => {
    inView(
      el,
      () => {
        batch.push(el);
        if (batch.length === 1) window.requestAnimationFrame(flush);
      },
      { amount: 0.12 },
    );
  });
}

/* ---------- Numbers count up ---------- */
function countUpStats(animate, inView) {
  document.querySelectorAll(".proof-strip strong").forEach((el) => {
    const match = el.textContent.trim().match(/^(\d+)(.*)$/);
    if (!match) return;
    const target = parseInt(match[1], 10);
    const suffix = match[2];
    if (target < 5) return;

    el.setAttribute("aria-label", el.textContent.trim());
    el.textContent = `0${suffix}`;
    inView(
      el,
      () => {
        animate(0, target, {
          duration: 1.6,
          ease: EASE,
          onUpdate: (value) => {
            el.textContent = `${Math.round(value)}${suffix}`;
          },
        });
      },
      { amount: 0.6 },
    );
  });
}

/* ---------- Statement band lights up word by word ---------- */
function statementWordSweep(scroll) {
  const section = document.querySelector(".statement");
  const paragraph = section && section.querySelector("p");
  if (!paragraph) return;

  const words = paragraph.textContent.trim().split(/\s+/);
  paragraph.textContent = "";
  const spans = words.map((word, index) => {
    const span = document.createElement("span");
    span.className = "sweep-word";
    span.textContent = word;
    paragraph.append(span);
    if (index < words.length - 1) paragraph.append(" ");
    return span;
  });

  scroll(
    (progress) => {
      const lit = progress * spans.length * 1.15;
      spans.forEach((span, index) => {
        const amount = Math.min(Math.max(lit - index, 0), 1);
        span.style.opacity = (0.18 + amount * 0.82).toFixed(3);
      });
    },
    { target: section, offset: ["start 0.85", "end 0.45"] },
  );
}

/* ---------- Buttons lean toward the cursor ---------- */
function magneticButtons(animate) {
  if (!finePointer) return;
  document.querySelectorAll(".button, .chip").forEach((button) => {
    button.addEventListener("pointermove", (event) => {
      const rect = button.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) * 0.2;
      const y = (event.clientY - rect.top - rect.height / 2) * 0.3;
      animate(button, { x, y }, { duration: 0.25, ease: "easeOut" });
    });
    button.addEventListener("pointerleave", () => {
      animate(button, { x: 0, y: 0 }, { type: "spring", stiffness: 320, damping: 14 });
    });
  });
}

/* ---------- Soft light follows the cursor across cards ---------- */
function spotlightCards() {
  if (!finePointer) return;
  document.querySelectorAll(".theme, .proto, .cv-block").forEach((card) => {
    card.classList.add("has-spotlight");
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });
}

/* ---------- Header: frosted after scrolling, hides going down ---------- */
function autoHideHeader() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  let lastY = window.scrollY;
  let ticking = false;

  const update = () => {
    const y = window.scrollY;
    const menuOpen = header.classList.contains("menu-open");
    header.classList.toggle("is-scrolled", y > 12);
    header.classList.toggle("is-hidden", !menuOpen && y > lastY && y > 240);
    lastY = y;
    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    },
    { passive: true },
  );
  header.addEventListener("focusin", () => header.classList.remove("is-hidden"));
  update();
}

/* ---------- Underline the menu link for the section on screen ---------- */
function highlightActiveNav() {
  const links = [...document.querySelectorAll(".nav a[href^='#']")];
  const sections = links.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
  if (!sections.length || !("IntersectionObserver" in window)) return;

  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => {
          const active = link.getAttribute("href") === `#${entry.target.id}`;
          link.classList.toggle("is-active", active);
          if (active) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      });
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  sections.forEach((section) => navObserver.observe(section));
}
