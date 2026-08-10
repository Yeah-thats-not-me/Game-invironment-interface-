# Studio — a game-interface design studio site

An interactive front door for a design studio, rendered in real 3D.
Visitors spawn in a small room and walk over to one of three stations —
**Work**, **Words**, **Contact** — to open that section. No build step,
no framework, no bundler: static HTML/CSS/JS that runs anywhere, plus one
vendored (not CDN-loaded) copy of Three.js for the WebGL rendering.

## Structure

```
index.html               Interactive 3D scene (room + player + stations)
work.html                Portfolio / selected work
words.html                Writing / notes
contact.html              Contact info + form
fallback.html             Plain, no-game version with direct links to every section
css/style.css             Shared styles (dark theme, no external fonts)
js/game.js                The scene: movement, input, camera, rendering, navigation
js/vendor/three.module.min.js   Vendored Three.js ES module build (r155, self-contained)
```

## How the scene works

- **Move**: arrow keys / WASD, or click/tap the floor to walk there (mouse,
  touch, and pen all use the same pointer events, raycast against the
  floor plane to find a 3D world position).
- **Interact**: walk up to a station to see its floor ring glow and its
  label light up; press `Enter`, or tap the on-screen "Enter" button, to
  open that section. Tapping a station you're already standing next to
  opens it directly.
- The camera is a third-person follow-cam (same controls as before, now
  rendered in 3D with real lighting/shadows) — it stays behind and above
  the player rather than requiring mouse-look, so it works the same way
  on a touchscreen as a desktop.
- Camera FOV and follow distance widen automatically on narrow/portrait
  screens so the whole room stays in frame instead of cropping at the
  edges.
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
| index.html | 2.4 KB | 1.1 KB |
| css/style.css | 10.1 KB | 2.6 KB |
| js/game.js | 17.6 KB | 5.0 KB |
| js/vendor/three.module.min.js | 631 KB | 156 KB |
| **Total** | **~661 KB** | **~165 KB** |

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
- Room size/camera framing: `bounds`, `ROOM_W`/`ROOM_D`, and the
  `FOLLOW_BACK`/`FOLLOW_HEIGHT`/`FOLLOW_LOOK_UP` constants in `js/game.js`.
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
