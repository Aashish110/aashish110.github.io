// Core site behaviour (works without the Motion library).

const year = document.querySelector("#year");
if (year) {
  year.textContent = new Date().getFullYear();
}

/* ---------- Scroll-driven drone ----------
   The page scroll sets a target point along a flight path. The drone follows
   it with spring physics, turns its nose toward where it is going, pitches
   forward with speed, rolls into turns, climbs and descends (size and shadow),
   and leaves a fading contrail. It flies in from the right on page load. */
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const drone = document.querySelector("[data-scroll-drone]");
const droneYaw = drone && drone.querySelector(".drone-yaw");
const droneBank = drone && drone.querySelector(".drone-bank");
const droneShadow = drone && drone.querySelector(".drone-shadow");
const trailCanvas = document.querySelector(".flight-canvas");
const trailCtx = trailCanvas && trailCanvas.getContext("2d");

const droneWaypoints = [
  { x: 0.965, y: 0.075 },
  { x: 0.14, y: 0.3 },
  { x: 0.78, y: 0.46 },
  { x: 0.24, y: 0.62 },
  { x: 0.86, y: 0.74 },
  { x: 0.5, y: 0.36 },
  { x: 0.16, y: 0.22 },
];

const flight = {
  x: 0, y: 0, vx: 0, vy: 0,
  heading: -90, roll: 0, pitch: 0,
  last: 0, running: false, started: false,
  trail: [], width: 0, height: 0,
};

const smoothstep = (t) => t * t * (3 - 2 * t);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function flightTarget() {
  const root = document.documentElement;
  const range = root.scrollHeight - window.innerHeight;
  const progress = range > 0 ? clamp(window.scrollY / range, 0, 1) : 0;
  const segments = droneWaypoints.length - 1;
  const raw = Math.min(progress * segments, segments - 0.0001);
  const i = Math.floor(raw);
  const t = smoothstep(raw - i);
  const a = droneWaypoints[i];
  const b = droneWaypoints[i + 1];
  // A gentle S-weave on top of the waypoint path.
  const weave = Math.sin(progress * Math.PI * 10) * 0.025;
  let x = (a.x + (b.x - a.x) * t + weave) * flight.width;
  let y = (a.y + (b.y - a.y) * t) * flight.height;
  // Idle life: a slow figure-eight drift so the drone never sits frozen.
  const clock = performance.now() / 1000;
  const small = flight.width < 680;
  const drift = small ? 10 : 22;
  x += Math.sin(clock * 0.55) * drift;
  y += Math.sin(clock * 1.1) * drift * 0.45;
  // Curious about the cursor: lean toward it when it comes near.
  if (pointer.active) {
    const dx = pointer.x - x;
    const dy = pointer.y - y;
    const dist = Math.hypot(dx, dy);
    const reach = 340;
    if (dist < reach && dist > 1) {
      const pull = (1 - dist / reach) * 70;
      x += (dx / dist) * pull;
      y += (dy / dist) * pull;
    }
  }
  return {
    x,
    y,
    altitude: 0.5 + 0.5 * Math.sin(progress * Math.PI * 3), // 0 low, 1 high
  };
}

const pointer = { x: 0, y: 0, active: false };
window.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  wakeFlight();
}, { passive: true });
document.addEventListener("pointerleave", () => { pointer.active = false; });

function sizeFlightCanvas() {
  flight.width = window.innerWidth;
  flight.height = window.innerHeight;
  if (!trailCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  trailCanvas.width = Math.round(flight.width * dpr);
  trailCanvas.height = Math.round(flight.height * dpr);
  trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawTrail() {
  if (!trailCtx) return;
  trailCtx.clearRect(0, 0, flight.width, flight.height);
  const points = flight.trail;
  const n = points.length;
  if (n < 2) return;
  trailCtx.lineCap = "round";
  trailCtx.lineJoin = "round";
  // Soft outer glow, then a bright core: a light-trail ribbon (teal to cyan).
  for (const pass of [{ w: 7, a: 0.16, blur: 14 }, { w: 2.2, a: 0.75, blur: 6 }]) {
    trailCtx.shadowColor = "rgba(34, 211, 238, 0.8)";
    trailCtx.shadowBlur = pass.blur;
    for (let i = 1; i < n; i += 1) {
      const f = i / (n - 1); // 0 = oldest, 1 = newest
      const r = Math.round(35 + (34 - 35) * f);
      const g = Math.round(150 + (211 - 150) * f);
      const bl = Math.round(130 + (238 - 130) * f);
      trailCtx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(f ** 1.4 * pass.a).toFixed(3)})`;
      trailCtx.lineWidth = pass.w * (0.25 + 0.75 * f);
      trailCtx.beginPath();
      trailCtx.moveTo(points[i - 1].x, points[i - 1].y);
      trailCtx.lineTo(points[i].x, points[i].y);
      trailCtx.stroke();
    }
  }
  trailCtx.shadowBlur = 0;
  // Sparkles drifting off the trail.
  for (let i = n - 1; i >= 0; i -= 5) {
    const f = i / (n - 1);
    const p = points[i];
    const jitter = Math.sin(i * 12.9898) * 6 * (1 - f);
    trailCtx.fillStyle = i % 10 === 0 ? `rgba(251, 146, 60, ${(f * 0.7).toFixed(3)})` : `rgba(236, 254, 255, ${(f * 0.8).toFixed(3)})`;
    trailCtx.beginPath();
    trailCtx.arc(p.x + jitter, p.y - jitter, 0.8 + f * 1.6, 0, Math.PI * 2);
    trailCtx.fill();
  }
}

function flightStep(now) {
  const dt = flight.last ? Math.min(0.05, (now - flight.last) / 1000) : 1 / 60;
  flight.last = now;

  const target = flightTarget();
  const stiffness = 34;
  const damping = 9.5; // slightly under critical: a soft overshoot, like a real multirotor
  flight.vx += (stiffness * (target.x - flight.x) - damping * flight.vx) * dt;
  flight.vy += (stiffness * (target.y - flight.y) - damping * flight.vy) * dt;
  flight.x += flight.vx * dt;
  flight.y += flight.vy * dt;

  const speed = Math.hypot(flight.vx, flight.vy);
  const previousHeading = flight.heading;
  if (speed > 30) {
    const desired = (Math.atan2(flight.vy, flight.vx) * 180) / Math.PI + 90;
    let delta = ((desired - flight.heading + 540) % 360) - 180;
    flight.heading += delta * Math.min(1, dt * 5);
  }
  const turnRate = (((flight.heading - previousHeading + 540) % 360) - 180) / dt;
  flight.roll += (clamp(turnRate * 0.12, -28, 28) - flight.roll) * Math.min(1, dt * 6);
  flight.pitch += (clamp(speed * 0.045, 0, 26) - flight.pitch) * Math.min(1, dt * 6);

  const small = flight.width < 680;
  const scale = (0.9 + target.altitude * 0.2) * (1 + Math.min(speed, 900) / 9000);
  drone.style.transform = `translate3d(${flight.x.toFixed(1)}px, ${flight.y.toFixed(1)}px, 0)`;
  droneYaw.style.transform = `rotate(${flight.heading.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  droneBank.style.transform = `perspective(420px) rotateX(${flight.pitch.toFixed(2)}deg) rotateY(${flight.roll.toFixed(2)}deg)`;
  const lift = small ? 0.6 : 1;
  const sx = (12 + target.altitude * 22) * lift;
  const sy = (20 + target.altitude * 30) * lift;
  droneShadow.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${(1 - target.altitude * 0.2).toFixed(3)})`;
  droneShadow.style.opacity = (0.95 - target.altitude * 0.45).toFixed(2);

  // Contrail: grow while moving, shrink away when hovering.
  if (speed > 40) {
    flight.trail.push({ x: flight.x, y: flight.y });
    if (flight.trail.length > 90) flight.trail.shift();
  } else if (flight.trail.length) {
    flight.trail.splice(0, 2);
  }
  drawTrail();

  // Keep flying (idle drift) while the tab is visible; stop when hidden.
  if (document.hidden) {
    flight.running = false;
    flight.last = 0;
    return;
  }
  window.requestAnimationFrame(flightStep);
}

function wakeFlight() {
  if (!drone || motionQuery.matches || flight.running) return;
  flight.running = true;
  window.requestAnimationFrame(flightStep);
}

function startFlight() {
  if (!drone || !droneYaw || motionQuery.matches) return;
  sizeFlightCanvas();
  if (!flight.started) {
    // Enter from beyond the right edge.
    const target = flightTarget();
    flight.x = flight.width + 120;
    flight.y = target.y - 80;
    flight.started = true;
  }
  wakeFlight();
}

if (drone) {
  startFlight();
  window.addEventListener("scroll", wakeFlight, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wakeFlight(); });
  window.addEventListener("resize", () => {
    sizeFlightCanvas();
    wakeFlight();
  });
  motionQuery.addEventListener("change", () => {
    if (!motionQuery.matches) startFlight();
    else if (trailCtx) trailCtx.clearRect(0, 0, flight.width, flight.height);
  });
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

/* ---------- Click a research photo to enlarge it ---------- */
const lightbox = document.querySelector(".lightbox");
if (lightbox && typeof lightbox.showModal === "function") {
  const lightboxImg = lightbox.querySelector("img");
  const lightboxCaption = lightbox.querySelector(".lightbox-caption");

  document.querySelectorAll("[data-zoom]").forEach((button) => {
    button.addEventListener("click", () => {
      const img = button.querySelector("img");
      const caption = button.closest("figure")?.querySelector("figcaption");
      lightboxImg.src = img.currentSrc || img.src;
      lightboxImg.alt = img.alt;
      lightboxCaption.textContent = caption ? caption.textContent : img.alt;
      lightbox.showModal();
    });
  });

  lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) lightbox.close();
  });
}

/* ---------- Hero showreel ----------
   The reel starts as soon as the page opens and keeps playing (looping) until
   the visitor pauses it; it does not pause when scrolled out of view. It tries
   to start with sound. Browsers only allow sound for visitors who have already
   interacted with the site, so if sound is refused it plays silently and the
   sound switches on at the visitor's first click, tap or key press anywhere.
   That first click never pauses the video, even if it lands on the video. */
const reel = document.querySelector("[data-reel]");
let reelWasPlaying = false;
if (reel) {
  const chapterButtons = [...document.querySelectorAll("[data-chapter]")];
  const unmuteEvents = ["pointerdown", "keydown", "touchstart"];
  let wantsSound = true;
  let guardUntil = 0;

  const keepPlaying = () => reel.play().catch(() => {});

  const unmuteOnInteraction = () => {
    unmuteEvents.forEach((type) => document.removeEventListener(type, unmuteOnInteraction, true));
    if (!wantsSound) return;
    // The click that turns sound on must not also toggle the video to paused.
    guardUntil = performance.now() + 700;
    reel.muted = false;
    keepPlaying();
  };

  reel.addEventListener("pause", () => {
    if (performance.now() < guardUntil) keepPlaying();
  });

  const start = () => {
    reel.muted = false;
    reel.play().catch(() => {
      // Sound was blocked by the browser: play silently, unmute on first interaction.
      reel.muted = true;
      keepPlaying();
      unmuteEvents.forEach((type) => document.addEventListener(type, unmuteOnInteraction, { capture: true, passive: true }));
    });
  };

  // If the visitor mutes it themselves, respect that.
  reel.addEventListener("volumechange", () => {
    if (reel.muted && performance.now() > guardUntil && document.userActivation && document.userActivation.hasBeenActive) {
      wantsSound = false;
    }
  });

  if (reel.readyState >= 2) start();
  else reel.addEventListener("loadeddata", start, { once: true });
  // Some browsers fire autoplay before scripts run; make sure it is going.
  window.addEventListener("load", () => { if (reel.paused && !reel.dataset.userPaused) keepPlaying(); });
  reel.addEventListener("pause", () => {
    if (performance.now() >= guardUntil && document.userActivation && document.userActivation.hasBeenActive) {
      reel.dataset.userPaused = "1";
    }
  });
  reel.addEventListener("play", () => { delete reel.dataset.userPaused; });

  chapterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      guardUntil = performance.now() + 700;
      reel.currentTime = parseFloat(button.dataset.chapter);
      keepPlaying();
    });
  });

  reel.addEventListener("timeupdate", () => {
    const t = reel.currentTime;
    let current = -1;
    chapterButtons.forEach((button, index) => {
      if (t >= parseFloat(button.dataset.chapter) - 0.05) current = index;
    });
    chapterButtons.forEach((button, index) => {
      button.classList.toggle("is-current", index === current);
      if (index === current) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
  });
}

/* ---------- Experiment videos open in a full-screen player ----------
   The MP4 is only requested when a visitor clicks, so the page stays light. */
const player = document.querySelector("dialog.player");
if (player && typeof player.showModal === "function") {
  const playerVideo = player.querySelector("video");
  const playerTitle = player.querySelector(".player-title");

  const openPlayer = (src, title, poster) => {
    reelWasPlaying = !!(reel && !reel.paused);
    if (reelWasPlaying) reel.pause();
    playerTitle.textContent = title || "";
    playerVideo.setAttribute("aria-label", title || "Research video");
    if (poster) playerVideo.poster = poster;
    playerVideo.src = src;
    player.showModal();
    playerVideo.play().catch(() => {});
  };

  document.querySelectorAll("[data-play]").forEach((button) => {
    button.addEventListener("click", () => {
      const img = button.querySelector("img");
      openPlayer(button.dataset.play, button.dataset.playTitle, img && img.getAttribute("src"));
    });
  });

  document.querySelectorAll("[data-play-ref]").forEach((link) => {
    link.addEventListener("click", () => {
      const target = document.getElementById(link.dataset.playRef);
      const thumb = target && target.querySelector("[data-play]");
      if (thumb) thumb.click();
    });
  });

  const closePlayer = () => player.close();
  player.querySelector(".player-close").addEventListener("click", closePlayer);
  player.addEventListener("click", (event) => {
    if (event.target === player) closePlayer();
  });
  player.addEventListener("close", () => {
    playerVideo.pause();
    playerVideo.removeAttribute("src");
    playerVideo.load();
    // Resume the showreel where it left off.
    if (reel && reelWasPlaying) reel.play().catch(() => {});
  });
} else {
  // Very old browsers: open the file directly.
  document.querySelectorAll("[data-play]").forEach((button) => {
    button.addEventListener("click", () => window.open(button.dataset.play, "_blank"));
  });
}
