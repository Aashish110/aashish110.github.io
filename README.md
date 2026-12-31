# aashish110.github.io

Research website of **Aashish Sahu**, robotics researcher at IIT Hyderabad.
Live at <https://aashish110.github.io/>. Plain HTML, CSS and JavaScript served
by GitHub Pages, with no build step.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | All page content: research, media, news, publications, patents, projects, CV, contact |
| `styles.css` | Look and layout |
| `script.js` | Flying drone, mobile menu, publication/patent filters, videos, copy-email |
| `motion.js` | Animations using the [Motion](https://motion.dev) library from the jsDelivr CDN |
| `assets/` | Photo, CV PDF, favicon, videos |
| `roboiitech/` | RoboIITech pages |

## Common updates

**Add a paper.** In `index.html`, copy one `<li class="pub">` block inside
`<ol class="pub-list">` and edit it. Set `data-tags` to `journal` or
`conference`, and add `review` while it is under review. Use the badges
`<span class="badge ok">Accepted</span>` or
`<span class="badge review">Under review</span>`. Then update the counts in the
filter buttons above the list and the number in the stats strip.

**Change a patent status.** Find the row in `<ul class="patent-list">` and change
both `data-tags` (`granted`, `published`, `filed`) and the badge text. Update
the counts in the filter buttons and the section note.

**Top-of-page showreel.** The hero plays `assets/videos/research-highlights.mp4`
on a loop and tries to start with sound. Browsers block sound until a visitor
has interacted with the site, so in that case it starts silently and the sound
switches on at the first click, tap or key press. The chapter buttons
under it use `data-chapter="SECONDS"`; change those numbers if you re-cut the reel.

**Add an experiment video.** Put the MP4 and a 1280×720 poster JPG in
`assets/videos/`, then copy one `<article class="exp-card">` block in the
`#videos` section of `index.html` and edit its `data-play`, poster `src`,
duration, venue, title, text and stats line. Videos open in a pop-up player and
are only downloaded when a visitor clicks. A research card can open one with
`<button class="watch-link" data-play-ref="video-ID">`. Keep each MP4 under
about 30 MB (encode at 1080p, about 2 Mbps); GitHub refuses files over 100 MB.

**New CV.** Replace `assets/cv-aashish-sahu-2026.pdf` (same name keeps every
link working).

## Motion and accessibility

Animations run only when the visitor's device allows motion. If the Motion
library cannot load, the page shows everything after at most 3 seconds, so the
content never depends on the CDN.
