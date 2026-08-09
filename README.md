# Studio — a game-interface design studio site

A lightweight, dependency-free interactive front door for a design studio.
Visitors spawn in a small 2D room and walk over to one of three stations —
**Work**, **Words**, **Contact** — to open that section. No build step, no
frameworks, no installs: just static HTML/CSS/JS that runs anywhere.

## Structure

```
index.html      Interactive scene (canvas-based room + player)
work.html       Portfolio / selected work
words.html      Writing / notes
contact.html    Contact info + form
fallback.html   Plain, no-game version with direct links to every section
css/style.css   Shared styles (dark theme, no external fonts)
js/game.js      The scene: movement, input, rendering, navigation
```

## How the scene works

- **Move**: arrow keys / WASD, or tap-and-hold-free click/tap on the floor
  to walk there (mouse, touch, and pen all use the same pointer events).
- **Interact**: walk up to a station to see it highlight; press `Enter`,
  or tap the on-screen "Enter" button, to open that section. Tapping a
  station you're already standing next to opens it directly.
- The room is drawn entirely with Canvas 2D primitives (no image assets),
  and its proportions adapt to the screen's aspect ratio, so it fills a
  tall phone screen and a wide monitor equally well instead of using a
  single fixed shape.
- First-time visitors see a short instructions card (skipped on repeat
  visits via `localStorage`).

## Fallback & accessibility

- A persistent "Skip the scene — plain site" link sits in the top-right
  corner of the scene at all times.
- Browsers with JavaScript disabled are redirected to `fallback.html` via
  a `<noscript>` meta-refresh, which lists direct links to every section.
- If Canvas 2D isn't supported, `game.js` redirects to `fallback.html`
  itself.
- Every section is also a normal, fully-linked HTML page — `work.html`,
  `words.html`, and `contact.html` all have real navigation and work with
  the game entirely bypassed.
- `prefers-reduced-motion` disables animation/transition durations.

## Running locally

No build step — just serve the folder statically, e.g.:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Customizing

- Station positions/colors/icons: `js/game.js`, the `stations` array near
  the top (each uses fractional `fx`/`fy` coordinates, not pixels).
- Copy and content: edit `work.html`, `words.html`, `contact.html`
  directly — they're plain HTML with no templating.
- Contact form currently opens the visitor's email client (`mailto:`);
  swap the form's `action` for a real endpoint when ready.
- Colors/theme: CSS custom properties at the top of `css/style.css`.
