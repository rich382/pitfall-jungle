# Pitfall: Jungle Relic

A modern-graphics, Pitfall-inspired jungle adventure that runs in any desktop or mobile browser. Rendered entirely with HTML5 Canvas (HiDPI / DPR-aware, 16:9 responsive viewport) and with all sound synthesized by the Web Audio API — no images, audio files, or external libraries.

## Gameplay

You are an explorer searching a looping jungle of **24 handcrafted screens** for **24 lost treasures** (Money Bags, Silver Bars, Gold Bars, Diamond Rings, Emerald Idols). You start with a score of 2000, 3 lives, and 20:00 on the clock.

- **Rolling and stationary logs** — jump over them.
- **Holes** — fall through into the underground cavern.
- **Water holes** — deadly.
- **Crocodile pits** — three crocs snap their jaws on a readable rhythm. Stand on closed jaws; open jaws are deadly.
- **Tar pits and quicksand** — they expand and contract. A quick jump escapes a sink; staying sunk costs a life.
- **Swinging vines** — jump into a vine to grab it, swing, and jump again to leap off with momentum.
- **Ladders** — climb down (Down / S) into torch-lit caverns and back up (Up / W). Underground travel is **3x faster**, but brick walls block some tunnels and scorpions patrol them.
- **Cobras and campfires** on the surface cost a life on contact.

Collect every treasure to win and earn a time bonus (10 points per second remaining). The high score is saved in `localStorage`.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Left / Right arrows or A / D | Left / right buttons |
| Jump, grab / release vine | Space, Up or W | JUMP |
| Climb down ladder | Down or S | Down button |
| Climb up ladder | Up or W | Up button |
| Pause | P or Esc | II button |
| Restart | R | — |
| Mute | M | Speaker icon |

Music can be toggled with the note icon.

## Project layout

```
pitfall-jungle/
  public/
    index.html        Page, HUD overlays, title / pause / end screens, touch controls
    style.css         UI styling
    js/
      world.js        24 screen definitions, constants, world builder + validator
      game.js         Simulation: movement, pits, vines, ladders, hazards, scoring
      renderer.js     Procedural parallax jungle, cavern, entities, HUD
      audio.js        Procedural Web Audio sound effects and marimba groove
      main.js         Canvas setup, input, overlays, main loop
  scripts/
    build-worker.mjs  Inlines HTML/CSS/JS into dist/worker.js
    verify.mjs        Syntax, world, simulation and Worker handler checks
  dist/
    worker.js         Self-contained Cloudflare Worker (generated)
  wrangler.jsonc      Workers Static Assets config (serves ./public)
```

## Local development

```bash
npm run dev        # serves public/ at http://localhost:8080
npm run build      # generates dist/worker.js
npm run check      # build + verification
```

ES modules require an HTTP server; opening `index.html` directly from disk will not load them.

## Deploy to Cloudflare

### Option A — Wrangler with static assets

```bash
npm run build
npx wrangler deploy
```

`wrangler.jsonc` serves the `public/` directory as Workers Static Assets.

### Option B — Single Worker script

`dist/worker.js` is a self-contained ES module Worker. Upload it directly (Wrangler with `"main": "dist/worker.js"` and no assets block, the Cloudflare dashboard, or the Workers API multipart upload with `main_module: "worker.js"`). It serves the full game at `/` with `Content-Type: text/html; charset=utf-8`.

After uploading, enable the workers.dev route:

```
POST /accounts/{account_id}/workers/scripts/pitfall-jungle/subdomain
{ "enabled": true }
```
