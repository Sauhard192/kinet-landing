# Kinet landing page

The marketing site for [Kinet](https://github.com/Sauhard192/kinet). Every animated preview on the page is drawn live by Kinet's own render engine, so the page always shows the real templates.

## Run it

```sh
npm install
npm run dev        # http://127.0.0.1:4321
npm run build      # static site in dist/
npm run preview    # serve dist/ at http://127.0.0.1:4322
```

## Deploy

`dist/` is a plain static site with relative paths, so it works at a domain root or in a sub-folder (GitHub Pages, Netlify, Vercel, Cloudflare Pages, any static host). There is no server code.

## Keeping it in sync with Kinet

The engine is copied into `src/engine/` so the site builds without the Kinet repo. After changing templates in Kinet:

```sh
npm run sync-engine            # expects ../Kinet
npm run sync-engine -- /path/to/Kinet
```

This also copies the placeholder images and shrinks them to 960px wide (needs `cwebp`: `brew install webp`).

## Two versions

The site has two landing page designs, kept side by side while we iterate:

| Page | Path | Design |
| --- | --- | --- |
| Chooser | `/` | Links to both, with a preview of each |
| A · Editorial | `/a/` | Calm and ruled, after ElevenLabs. Live template carousel in the hero |
| B · Bold | `/b/` | Big type and warm cards, after Notion. Editor video in the hero |

A switch in the bottom-left corner of each version jumps to the same section in the other.

## Files

- `index.html`: the version chooser
- `a/index.html`, `src/a/main.js`, `src/a/styles.css`: version A
- `b/index.html`, `src/b/main.js`, `src/b/styles.css`: version B
- `src/shared/engine.js`: shared by both: engine setup, the canvas animation loop, the video loader, editor links and the A/B switch
- `src/shared/fonts.css`, `src/shared/fonts/`: Inter, self-hosted
- `src/engine/`: vendored Kinet engine (don't edit here, edit Kinet and re-sync)
- `public/`: favicons, robots.txt, placeholder images, the editor video, chooser previews

To move a section from one version to the other, copy its `<section>` markup, its block in the stylesheet, and its block in `main.js` (each is marked with a `// ---------- name ----------` comment).
