# Studio — a game-interface design studio site

An interactive front door for a design studio: a small walled garden,
rendered in real 3D, that visitors walk around. Bushes, flower beds, a
fountain, and wandering fireflies fill it out; walking up to one of three
stations — **Work**, **Words**, **Contact** — opens that section. No
build step, no framework, no bundler: static HTML/CSS/JS that runs
anywhere, plus one vendored (not CDN-loaded) copy of Three.js for the
WebGL rendering.

## Structure

```
index.html               Interactive 3D garden scene (player + stations + decor)
work.html                Portfolio / selected work
words.html                Writing / notes
contact.html              Contact info + form
fallback.html             Plain, no-game version with direct links to every section
css/style.css             Shared styles (dark theme, no external fonts)
js/game.js                The scene: movement, collision, camera, rendering, navigation
js/vendor/three.module.min.js   Vendored Three.js ES module build (r155, self-contained)
```

## How the scene works

- **Move**: arrow keys / WASD, or click/tap the ground to walk there
  (mouse, touch, and pen all use the same pointer events, raycast against
  the ground plane to find a 3D world position).
- **Interact**: walk up to a station to see its floor ring glow and its
  label light up; press `Enter`, or tap the on-screen "Enter" button, to
  open that section. Tapping a station you're already standing next to
  opens it directly.
- The camera is a third-person follow-cam — it stays behind and above the
  player rather than requiring mouse-look, so it works the same way on a
  touchscreen as a desktop. FOV and follow distance widen automatically
  on narrow/portrait screens so the whole garden stays in frame instead
  of cropping at the edges.
- **Solid obstacles**: the fountain and a handful of freestanding bushes
  are physically solid — the player walks around them, not through them
  (simple circle-vs-circle collision, resolved in `js/game.js`). The
  perimeter hedge sits in a margin strip outside the walkable bounds, so
  it doesn't need collision at all.
- **Fireflies** wander the garden on independent sine-wave paths —
  purely decorative, no collision, negligible cost.
- **Progress tracker**: three dots in the bottom-left corner light up as
  you open each section, persisted in `localStorage` so it survives
  return visits. Opening all three once triggers a small one-time
  confetti-style burst over the fountain and a toast message; it won't
  repeat on later visits.
- First-time visitors see a short instructions card (skipped on repeat
  visits via `localStorage`).

## Fallback & accessibility

- A persistent "Skip the scene — plain site" link sits in the top-right
  corner of the scene at all times.
- Browsers with JavaScript disabled are redirected to `fallback.html` via
  a `<noscript>` meta-refresh.
- `index.html` loads `game.js` as an ES module; browsers too old to
  support `type="module"` (and therefore too old for the WebGL path) get
  a `<script nomodule>` redirect to `fallback.html`.
- Inside the module, a WebGL feature check redirects to `fallback.html`
  if a `webgl`/`experimental-webgl` context can't be created.
- Every section is also a normal, fully-linked HTML page — `work.html`,
  `words.html`, and `contact.html` all have real navigation and work with
  the game entirely bypassed.
- `prefers-reduced-motion` disables CSS animation/transition durations
  (the WebGL scene's own motion is unaffected).

## Payload

No CDN requests, no images, no external fonts — everything ships from
this repo. Initial load of the scene:

| File | Raw | Gzipped |
|---|---|---|
| index.html | 2.7 KB | 1.2 KB |
| css/style.css | 11.2 KB | 2.8 KB |
| js/game.js | 29.0 KB | 8.0 KB |
| js/vendor/three.module.min.js | 631 KB | 156 KB |
| **Total** | **~674 KB** | **~168 KB** |

Three.js is the overwhelming majority of that and is the deliberate
tradeoff for real 3D (lighting, shadows, perspective) over hand-rolled
WebGL. It's vendored at a version (r155) chosen specifically because its
`three.module.min.js` is self-contained — no chained import to a separate
`three.core.min.js` file, which newer releases require and which would
add a second request and more bytes for the same feature set used here.
~165 KB gzip is still light by modern web standards (a single uncompressed
photo often exceeds it) and it's a one-time cost — every other page on the
site (`work.html`, `words.html`, `contact.html`, `fallback.html`) is
plain HTML/CSS with no WebGL dependency at all.

## Deployment

Hosted on GitHub Pages, building from the `main` branch (`/ (root)`).
Merges to `main` trigger a fresh Pages build automatically.

## Running locally

No build step — just serve the folder statically, e.g.:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Customizing

- Station positions/colors/geometry: `js/game.js`, the `stations` array
  near the top of `init()` (world-unit `x`/`z` coordinates, not
  fractions) and the `if (s.shape === ...)` blocks that build each
  station's icon meshes.
- Garden size/camera framing: `bounds`, `ROOM_W`/`ROOM_D`, and the
  `FOLLOW_BACK`/`FOLLOW_HEIGHT`/`FOLLOW_LOOK_UP` constants in `js/game.js`.
- Decor: `makeBush`/`makeFlowerPatch` helpers and their call sites, the
  `buildFountain` IIFE, and the `fireflies` array setup, all in
  `js/game.js`. Anything that should block movement needs an entry
  pushed onto the `obstacles` array (`{x, z, r}`).
- Progress tracker copy/behavior: `VISITED_KEY`/`CELEBRATED_KEY` and the
  `checkCelebration` IIFE in `js/game.js`; pip markup/colors live in
  `index.html` (`.progress-pips`) and `css/style.css`.
- Copy and content: edit `work.html`, `words.html`, `contact.html`
  directly — they're plain HTML with no templating.
- Contact form currently opens the visitor's email client (`mailto:`);
  swap the form's `action` for a real endpoint when ready.
- Colors/theme (non-3D chrome): CSS custom properties at the top of
  `css/style.css`.
- Updating Three.js: download a version whose `build/three.module.min.js`
  has no `from"./three.core.min.js"` import (check with
  `grep -c 'from"' three.module.min.js` — `0` means self-contained), and
  replace `js/vendor/three.module.min.js`. `js/vendor/three.LICENSE` is
  its MIT license text.
