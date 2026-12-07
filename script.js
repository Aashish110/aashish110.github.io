// Core site behaviour (works without the Motion library).

const year = document.querySelector("#year");
if (year) {
  year.textContent = new Date().getFullYear();
}

/* ---------- Scroll-driven drone ---------- */
const scrollDrone = document.querySelector("[data-scroll-drone]");
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const droneWaypoints = [
  { x: 0.82, y: 0.18, tilt: -7 },
  { x: 0.16, y: 0.28, tilt: -14 },
  { x: 0.74, y: 0.43, tilt: 12 },
  { x: 0.28, y: 0.58, tilt: -10 },
  { x: 0.86, y: 0.72, tilt: 9 },
  { x: 0.2, y: 0.24, tilt: -8 },
];
let droneTicking = false;

const lerp = (start, end, amount) => start + (end - start) * amount;
const smoothstep = (amount) => amount * amount * (3 - 2 * amount);

function updateDroneFlight() {
  droneTicking = false;
  if (!scrollDrone || motionQuery.matches) return;

  const root = document.documentElement;
  const scrollRange = root.scrollHeight - window.innerHeight;
  const progress = scrollRange > 0 ? window.scrollY / scrollRange : 0;
  const segmentCount = droneWaypoints.length - 1;
  const rawSegment = Math.min(progress * segmentCount, segmentCount - 0.001);
  const segmentIndex = Math.floor(rawSegment);
  const localProgress = smoothstep(rawSegment - segmentIndex);
  const current = droneWaypoints[segmentIndex];
  const next = droneWaypoints[segmentIndex + 1];
  const drift = Math.sin(progress * Math.PI * 8) * 0.035;
  const x = lerp(current.x, next.x, localProgress);
  const y = lerp(current.y, next.y, localProgress) + drift;
  const tilt = lerp(current.tilt, next.tilt, localProgress);
  const scale = window.innerWidth < 680 ? 0.68 : 1;

  root.style.setProperty("--drone-x", `${Math.round(x * 100)}vw`);
  root.style.setProperty("--drone-y", `${Math.round(y * 100)}vh`);
  root.style.setProperty("--drone-tilt", `${tilt.toFixed(1)}deg`);
  root.style.setProperty("--drone-scale", scale.toString());
  root.style.setProperty("--trail-opacity", `${0.38 + Math.abs(Math.sin(progress * Math.PI * 4)) * 0.36}`);
}

function requestDroneFlightUpdate() {
  if (droneTicking) return;
  droneTicking = true;
  window.requestAnimationFrame(updateDroneFlight);
}

if (scrollDrone) {
  updateDroneFlight();
  window.addEventListener("scroll", requestDroneFlightUpdate, { passive: true });
  window.addEventListener("resize", requestDroneFlightUpdate);
  motionQuery.addEventListener("change", updateDroneFlight);
}

/* ---------- Mobile menu ---------- */
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
const header = document.querySelector(".site-header");

function setMenu(open) {
  if (!menuToggle || !nav) return;
  menuToggle.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
  header.classList.toggle("menu-open", open);
}

if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenu(false);
  });
}

/* ---------- Copy email ---------- */
const copyButton = document.querySelector("[data-copy-email]");
if (copyButton) {
  const originalText = copyButton.textContent.trim();
  copyButton.addEventListener("click", async () => {
    const email = copyButton.dataset.copyEmail;
    try {
      await navigator.clipboard.writeText(email);
      copyButton.textContent = "Copied";
      window.setTimeout(() => {
        copyButton.textContent = originalText;
      }, 1600);
    } catch {
      copyButton.textContent = email;
    }
  });
}

/* ---------- Filters (publications, patents) ---------- */
document.querySelectorAll(".filters[data-filter-target]").forEach((group) => {
  const target = document.querySelector(group.dataset.filterTarget);
  if (!target) return;
  const items = target.querySelectorAll("[data-tags]");
  const chips = group.querySelectorAll(".chip");

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const filter = chip.dataset.filter;
      chips.forEach((other) => {
        const on = other === chip;
        other.classList.toggle("is-on", on);
        other.setAttribute("aria-pressed", String(on));
      });
      items.forEach((item) => {
        const tags = item.dataset.tags.split(" ");
        item.classList.toggle("is-filtered-out", filter !== "all" && !tags.includes(filter));
      });
      // Hide a whole patent group when none of its rows match.
      target.querySelectorAll(".patent-group").forEach((patentGroup) => {
        const visible = patentGroup.querySelectorAll("[data-tags]:not(.is-filtered-out)").length;
        patentGroup.classList.toggle("is-empty", visible === 0);
      });
    });
  });
});

/* ---------- Videos ----------
   A card shows only when its video exists. To add one, put the MP4 in
   assets/videos/ with the name used in data-video-src, or paste a YouTube
   embed URL (https://www.youtube.com/embed/ID) into data-youtube. */
function mountYoutube(frame, url) {
  const iframe = document.createElement("iframe");
  iframe.src = url;
  iframe.title = frame.dataset.videoLabel || "Research video";
  iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.loading = "lazy";
  frame.replaceChildren(iframe);
}

function mountMp4(frame, videoSrc, card) {
  fetch(videoSrc, { method: "HEAD" })
    .then((response) => {
      if (!response.ok) throw new Error("missing");
      const video = document.createElement("video");
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      if (frame.dataset.videoPoster) video.poster = frame.dataset.videoPoster;
      video.setAttribute("aria-label", frame.dataset.videoLabel || "Research video");
      video.src = videoSrc;
      frame.replaceChildren(video);
    })
    .catch(() => {
      if (card) card.classList.add("is-missing");
    });
}

document.querySelectorAll(".video-frame").forEach((frame) => {
  const card = frame.closest(".video-card");
  const youtubeUrl = frame.dataset.youtube;
  const videoSrc = frame.dataset.videoSrc;

  if (youtubeUrl) {
    mountYoutube(frame, youtubeUrl);
  } else if (videoSrc) {
    mountMp4(frame, videoSrc, card);
  } else if (card) {
    card.classList.add("is-missing");
  }
});

/* Featured video plays silently while on screen (not for reduced-motion users). */
const autoVideos = document.querySelectorAll("video[data-autoplay-in-view]");
if (autoVideos.length && "IntersectionObserver" in window && !motionQuery.matches) {
  const videoObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    },
    { threshold: 0.4 },
  );
  autoVideos.forEach((video) => videoObserver.observe(video));
}
