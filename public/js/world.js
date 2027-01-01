// World data and layout for PITFALL: JUNGLE RELIC.
// 24 handcrafted screens laid out left-to-right in a looping world.
// Coordinates inside a screen are local (0..SCREEN_W).

export const SCREEN_W = 960;
export const SCREEN_H = 540;
export const SCREEN_COUNT = 24;
export const WORLD_W = SCREEN_W * SCREEN_COUNT;

export const GROUND_Y = 404;      // top of the jungle floor (surface feet level)
export const CAVE_FLOOR_Y = 506;  // underground feet level
export const CAVE_CEIL_Y = 444;   // underside of the surface crust

export const TREASURE_INFO = {
  bag:     { name: "Money Bag",    value: 2000, color: "#c9a36a" },
  silver:  { name: "Silver Bar",   value: 3000, color: "#dfe6ee" },
  gold:    { name: "Gold Bar",     value: 4000, color: "#ffd24a" },
  ring:    { name: "Diamond Ring", value: 5000, color: "#bff4ff" },
  idol:    { name: "Emerald Idol", value: 5000, color: "#3dff9a" },
};

// Pit types: hole (drop to cavern, -100), water (lethal), croc (lethal when jaws open),
// tar / quicksand (sink, lethal if fully sunk), ladder (shaft with ladder).
// x,w are local to the screen.
export const SCREENS = [
  { name: "Camp Clearing",     pits: [{ x: 470, w: 46, type: "ladder" }], logs: [{ x: 250, kind: "still" }], hazards: [], treasure: { type: "bag", x: 800, layer: "surface" } },
  { name: "Rolling Timber",    pits: [], logs: [{ x: 620, kind: "roll", speed: 120 }, { x: 860, kind: "roll", speed: 150 }], hazards: [], treasure: { type: "silver", x: 420, layer: "surface" } },
  { name: "The Three Pits",    pits: [{ x: 200, w: 60, type: "hole" }, { x: 450, w: 60, type: "hole" }, { x: 700, w: 60, type: "hole" }], logs: [], hazards: [], treasure: { type: "silver", x: 575, layer: "surface" }, wall: 480 },
  { name: "Vinewater Gully",   pits: [{ x: 360, w: 240, type: "water" }], logs: [], hazards: [], vine: true, treasure: { type: "bag", x: 820, layer: "surface" } },
  { name: "Crocodile Run",     pits: [{ x: 150, w: 46, type: "ladder" }, { x: 330, w: 300, type: "croc" }], logs: [], hazards: [], ladderNear: true, treasure: { type: "gold", x: 860, layer: "surface" }, ladder: 150 },
  { name: "Tar Hollow",        pits: [{ x: 120, w: 46, type: "ladder" }, { x: 380, w: 210, type: "tar" }], logs: [], hazards: [], treasure: { type: "gold", x: 200, layer: "underground" } },
  { name: "Cobra Path",        pits: [{ x: 700, w: 46, type: "ladder" }], logs: [], hazards: [{ type: "cobra", x: 420 }], treasure: { type: "ring", x: 560, layer: "surface" } },
  { name: "Ember Grove",       pits: [{ x: 520, w: 70, type: "hole" }], logs: [{ x: 250, kind: "still" }], hazards: [{ type: "fire", x: 380 }], treasure: { type: "ring", x: 820, layer: "surface" } },
  { name: "Quicksand Bend",    pits: [{ x: 370, w: 230, type: "quicksand" }], logs: [], hazards: [], vine: true, treasure: { type: "idol", x: 820, layer: "surface" }, wall: 300 },
  { name: "Log Jam",           pits: [{ x: 120, w: 46, type: "ladder" }, { x: 640, w: 64, type: "hole" }], logs: [{ x: 300, kind: "roll", speed: 140 }, { x: 820, kind: "still" }], hazards: [], treasure: { type: "bag", x: 500, layer: "underground" }, ladder: 120 },
  { name: "Emerald Falls",     pits: [{ x: 320, w: 320, type: "croc" }], logs: [], hazards: [], vine: true, treasure: { type: "silver", x: 850, layer: "surface" } },
  { name: "Serpent Steps",     pits: [{ x: 250, w: 60, type: "hole" }, { x: 640, w: 60, type: "hole" }], logs: [], hazards: [{ type: "cobra", x: 450 }, { type: "fire", x: 820 }], treasure: { type: "idol", x: 820, layer: "surface" } },
  { name: "Twin Falls Camp",   pits: [{ x: 480, w: 46, type: "ladder" }], logs: [{ x: 760, kind: "roll", speed: 130 }], hazards: [], treasure: { type: "gold", x: 300, layer: "underground" } },
  { name: "Blackwater Pool",   pits: [{ x: 860, w: 46, type: "ladder" }, { x: 350, w: 260, type: "water" }], logs: [], hazards: [], vine: true, treasure: { type: "silver", x: 160, layer: "surface" } },
  { name: "Tar & Timber",      pits: [{ x: 560, w: 200, type: "tar" }], logs: [{ x: 260, kind: "roll", speed: 160 }], hazards: [], treasure: { type: "bag", x: 880, layer: "surface" }, wall: 470 },
  { name: "Ruined Causeway",   pits: [{ x: 90, w: 46, type: "ladder" }, { x: 220, w: 58, type: "hole" }, { x: 470, w: 58, type: "hole" }, { x: 720, w: 58, type: "hole" }], logs: [], hazards: [{ type: "cobra", x: 600 }], treasure: { type: "gold", x: 860, layer: "surface" }, ladder: 90 },
  { name: "Idol of the Sun",   pits: [{ x: 340, w: 300, type: "croc" }], logs: [], hazards: [], vine: true, treasure: { type: "idol", x: 820, layer: "surface" } },
  { name: "Sinking Sands",     pits: [{ x: 360, w: 240, type: "quicksand" }], logs: [], hazards: [{ type: "fire", x: 780 }], vine: true, treasure: { type: "bag", x: 140, layer: "surface" } },
  { name: "Drum Canyon",       pits: [{ x: 690, w: 46, type: "ladder" }], logs: [{ x: 240, kind: "roll", speed: 150 }, { x: 470, kind: "roll", speed: 180 }], hazards: [], treasure: { type: "ring", x: 600, layer: "underground" } },
  { name: "Cobra Court",       pits: [{ x: 300, w: 64, type: "hole" }, { x: 660, w: 64, type: "hole" }], logs: [], hazards: [{ type: "cobra", x: 200 }, { type: "cobra", x: 520 }], treasure: { type: "gold", x: 850, layer: "surface" } },
  { name: "Flooded Temple",    pits: [{ x: 330, w: 320, type: "croc" }], logs: [], hazards: [], vine: true, treasure: { type: "silver", x: 180, layer: "underground" }, wall: 520 },
  { name: "Ashen Trail",       pits: [{ x: 100, w: 46, type: "ladder" }, { x: 600, w: 210, type: "tar" }], logs: [{ x: 220, kind: "still" }], hazards: [{ type: "fire", x: 400 }], treasure: { type: "silver", x: 880, layer: "surface" }, ladder: 100 },
  { name: "Last Vine",         pits: [{ x: 120, w: 46, type: "ladder" }, { x: 340, w: 280, type: "water" }], logs: [], hazards: [], vine: true, treasure: { type: "ring", x: 840, layer: "surface" } },
  { name: "Relic Gate",        pits: [{ x: 250, w: 60, type: "hole" }, { x: 560, w: 60, type: "hole" }], logs: [{ x: 760, kind: "roll", speed: 170 }], hazards: [{ type: "cobra", x: 430 }], treasure: { type: "idol", x: 880, layer: "surface" } },
];

// Underground scorpions patrol these screens (local ranges).
export const SCORPIONS = [
  { screen: 1, x0: 200, x1: 760, speed: 70 },
  { screen: 5, x0: 150, x1: 820, speed: 80 },
  { screen: 7, x0: 180, x1: 800, speed: 90 },
  { screen: 11, x0: 120, x1: 840, speed: 85 },
  { screen: 13, x0: 200, x1: 760, speed: 95 },
  { screen: 16, x0: 160, x1: 800, speed: 100 },
  { screen: 19, x0: 140, x1: 820, speed: 105 },
  { screen: 22, x0: 180, x1: 780, speed: 110 },
  { screen: 23, x0: 200, x1: 700, speed: 90 },
];

export function wrapX(x) {
  return ((x % WORLD_W) + WORLD_W) % WORLD_W;
}

export function screenOf(x) {
  return Math.floor(wrapX(x) / SCREEN_W) % SCREEN_COUNT;
}

export function localOf(x) {
  return wrapX(x) - screenOf(x) * SCREEN_W;
}

// Shortest signed distance from a to b on the looping world.
export function deltaX(a, b) {
  let d = wrapX(b) - wrapX(a);
  if (d > WORLD_W / 2) d -= WORLD_W;
  if (d < -WORLD_W / 2) d += WORLD_W;
  return d;
}

// Build runtime lists from the handcrafted screens.
export function buildWorld() {
  const pits = [];
  const ladders = [];
  const logs = [];
  const hazards = [];
  const vines = [];
  const treasures = [];
  const walls = [];
  SCREENS.forEach((s, i) => {
    const base = i * SCREEN_W;
    for (const p of s.pits || []) {
      const pit = { screen: i, x: base + p.x, w: p.w, type: p.type, phase: (i * 1.7) % (Math.PI * 2) };
      pits.push(pit);
      if (p.type === "ladder") ladders.push({ screen: i, x: pit.x + pit.w / 2, w: pit.w });
    }
    for (const l of s.logs || []) {
      logs.push({ screen: i, x: base + l.x, kind: l.kind, speed: l.speed || 0, dir: -1, r: l.kind === "roll" ? 17 : 15, spin: 0 });
    }
    for (const h of s.hazards || []) {
      hazards.push({ screen: i, x: base + h.x, type: h.type, phase: i });
    }
    if (s.vine) vines.push({ screen: i, x: base + SCREEN_W / 2, anchorY: 62, length: 292 });
    if (s.treasure) {
      treasures.push({
        screen: i,
        x: base + s.treasure.x,
        layer: s.treasure.layer,
        type: s.treasure.type,
        value: TREASURE_INFO[s.treasure.type].value,
        taken: false,
        bob: i * 0.9,
      });
    }
    if (s.wall != null) walls.push({ screen: i, x: base + s.wall, w: 34 });
  });
  const scorpions = SCORPIONS.map((s, k) => ({
    screen: s.screen,
    x: s.screen * SCREEN_W + (s.x0 + s.x1) / 2,
    min: s.screen * SCREEN_W + s.x0,
    max: s.screen * SCREEN_W + s.x1,
    speed: s.speed,
    dir: k % 2 ? 1 : -1,
    phase: k,
  }));
  return { pits, ladders, logs, hazards, vines, treasures, walls, scorpions };
}

export function validateWorld() {
  const errors = [];
  if (SCREENS.length !== SCREEN_COUNT) errors.push("expected 24 screens, got " + SCREENS.length);
  const w = buildWorld();
  if (w.treasures.length < 16) errors.push("expected 16+ treasures, got " + w.treasures.length);
  const types = new Set(["hole", "water", "croc", "tar", "quicksand", "ladder"]);
  for (const p of w.pits) {
    if (!types.has(p.type)) errors.push("bad pit type " + p.type);
    const lx = p.x - p.screen * SCREEN_W;
    if (lx < 0 || lx + p.w > SCREEN_W) errors.push("pit out of screen " + p.screen);
  }
  for (const t of w.treasures) {
    const lx = t.x - t.screen * SCREEN_W;
    if (lx < 20 || lx > SCREEN_W - 20) errors.push("treasure near edge on screen " + t.screen);
    if (!TREASURE_INFO[t.type]) errors.push("bad treasure " + t.type);
    // surface treasures must not sit inside a pit
    if (t.layer === "surface") {
      for (const p of w.pits) {
        if (t.x > p.x - 10 && t.x < p.x + p.w + 10) errors.push("treasure inside pit on screen " + t.screen);
      }
    }
  }
  // ladder shafts must be wide enough for the hero
  for (const l of w.ladders) if (l.w < 36) errors.push("ladder too narrow");
  // spawn point (screen 0, x 120) must be safe ground
  const spawn = 120;
  for (const p of w.pits) if (spawn > p.x - 20 && spawn < p.x + p.w + 20) errors.push("spawn inside pit");
  return { ok: errors.length === 0, errors, treasures: w.treasures.length, screens: SCREENS.length, ladders: w.ladders.length, vines: w.vines.length, walls: w.walls.length };
}
