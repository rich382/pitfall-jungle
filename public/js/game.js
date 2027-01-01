// Simulation for PITFALL: JUNGLE RELIC. Fixed-step friendly, no DOM dependencies.
import {
  SCREEN_W, SCREEN_H, SCREEN_COUNT, WORLD_W, GROUND_Y, CAVE_FLOOR_Y, CAVE_CEIL_Y,
  SCREENS, TREASURE_INFO, buildWorld, wrapX, screenOf, deltaX,
} from "./world.js";

export const START_TIME = 20 * 60;
const GRAVITY = 1500;
const RUN_SPEED = 230;
const UNDER_MULT = 3; // underground shortcut: 3x distance
const JUMP_V = -610;
const PW = 24, PH = 46;

export class Game {
  constructor(audio) {
    this.audio = audio;
    this.highScore = 0;
    try { this.highScore = Number(localStorage.getItem("pitfall-jungle-high") || 0) || 0; } catch (e) {}
    this.state = "title";
    this.time = 0;
    this.resetWorld();
    this.player = this.makePlayer();
    this.particles = [];
    this.popups = [];
    this.discovered = new Set([0]);
    this.camX = 0;
    this.shake = 0;
    this.message = null;
  }

  resetWorld() {
    this.world = buildWorld();
    this.totalTreasures = this.world.treasures.length;
  }

  makePlayer() {
    return {
      x: 120, y: GROUND_Y, vx: 0, vy: 0, w: PW, h: PH,
      facing: 1, onGround: true, layer: "surface", mode: "ground", // ground | air | climb | swing | sink | dead
      anim: 0, runPhase: 0, invuln: 0, sink: 0, vine: null, climbLadder: null,
      coyote: 0, jumpBuf: 0, stepTimer: 0, deadTimer: 0,
    };
  }

  start() {
    this.resetWorld();
    this.score = 2000;
    this.lives = 3;
    this.timeLeft = START_TIME;
    this.collected = 0;
    this.discovered = new Set([0]);
    this.particles = [];
    this.popups = [];
    this.player = this.makePlayer();
    this.camX = this.player.x - SCREEN_W * 0.38;
    this.state = "play";
    this.elapsed = 0;
    this.endStats = null;
    this.audio && this.audio.start();
  }

  togglePause() {
    if (this.state === "play") this.state = "pause";
    else if (this.state === "pause") this.state = "play";
  }

  // ---------- helpers ----------
  pitsAt(x, margin = 0) {
    const out = [];
    for (const p of this.world.pits) {
      const rel = deltaX(p.x, x); // x - p.x (signed)
      if (rel >= -margin && rel <= p.w + margin) out.push(p);
    }
    return out;
  }

  groundPitUnder(x) {
    const ps = this.pitsAt(x, 0);
    return ps.length ? ps[0] : null;
  }

  ladderNear(x, range = 16) {
    for (const l of this.world.ladders) if (Math.abs(deltaX(l.x, x)) < range) return l;
    return null;
  }

  crocOpen(pit, t = this.time) {
    // readable rhythm: closed ~2.2s, opening warning, open ~1.6s. period 4.6s
    const period = 4.6;
    const ph = ((t + pit.phase) % period) / period;
    return ph > 0.56;
  }

  crocMouth(pit, t = this.time) {
    const period = 4.6;
    const ph = ((t + pit.phase) % period) / period;
    if (ph < 0.5) return 0;
    if (ph < 0.56) return (ph - 0.5) / 0.06;
    if (ph < 0.9) return 1;
    return 1 - (ph - 0.9) / 0.1;
  }

  pitExtent(pit) {
    // tar/quicksand expand and contract
    if (pit.type === "tar" || pit.type === "quicksand") {
      const k = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(this.time * 0.9 + pit.phase));
      const cx = pit.x + pit.w / 2;
      return { x: cx - (pit.w * k) / 2, w: pit.w * k };
    }
    return { x: pit.x, w: pit.w };
  }

  inPitExtent(pit, x) {
    const e = this.pitExtent(pit);
    const rel = deltaX(e.x, x);
    return rel >= 0 && rel <= e.w;
  }

  addParticles(x, y, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1) : Math.random() * Math.PI * 2;
      const sp = (opts.speed || 80) * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
        life: opts.life || 0.6, max: opts.life || 0.6, size: (opts.size || 3) * (0.6 + Math.random() * 0.8),
        color: Array.isArray(opts.color) ? opts.color[i % opts.color.length] : (opts.color || "#d8c39a"),
        grav: opts.grav == null ? 300 : opts.grav, kind: opts.kind || "dot",
      });
    }
  }

  popup(x, y, text, color = "#ffe08a") {
    this.popups.push({ x, y, text, color, life: 1.4 });
  }

  // ---------- update ----------
  update(dt, input) {
    this.time += dt;
    this.updateAmbient(dt);
    if (this.state !== "play") return;
    this.elapsed += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.finish(false, "time"); return; }

    this.updateLogs(dt);
    this.updateScorpions(dt);
    this.updatePlayer(dt, input);
    this.checkPickups();
    this.checkHazards();
    this.discovered.add(screenOf(this.player.x));

    // camera
    const target = this.player.x - SCREEN_W * (this.player.facing > 0 ? 0.38 : 0.62);
    const cd = deltaX(this.camX + SCREEN_W * (this.player.facing > 0 ? 0.38 : 0.62), this.player.x);
    this.camX = wrapX(this.camX + cd * Math.min(1, dt * 6));
    void target;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    if (this.message) { this.message.life -= dt; if (this.message.life <= 0) this.message = null; }
  }

  updateAmbient(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) { p.life -= dt; p.y -= 28 * dt; }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  updateLogs(dt) {
    for (const l of this.world.logs) {
      if (l.kind !== "roll") continue;
      l.x = wrapX(l.x + l.dir * l.speed * dt);
      l.spin += (l.dir * l.speed * dt) / l.r;
      // keep rolling logs inside their home screen, bouncing at edges
      const home = l.screen * SCREEN_W;
      const lx = deltaX(home, l.x);
      if (lx < 30) { l.x = wrapX(home + 30); l.dir = 1; }
      if (lx > SCREEN_W - 30) { l.x = wrapX(home + SCREEN_W - 30); l.dir = -1; }
    }
  }

  updateScorpions(dt) {
    for (const s of this.world.scorpions) {
      s.x += s.dir * s.speed * dt;
      if (s.x < s.min) { s.x = s.min; s.dir = 1; }
      if (s.x > s.max) { s.x = s.max; s.dir = -1; }
      // walls block scorpions too
      for (const w of this.world.walls) {
        if (s.x > w.x - 14 && s.x < w.x + w.w + 14) { s.dir *= -1; s.x += s.dir * 4; }
      }
    }
  }

  vinePoint(v, t = this.time) {
    const ang = this.vineAngle(v, t);
    return { x: v.x + Math.sin(ang) * v.length, y: v.anchorY + Math.cos(ang) * v.length, ang };
  }

  vineAngle(v, t = this.time) {
    if (v.held) return v.ang;
    return 0.62 * Math.sin(t * 1.9 + v.screen);
  }

  updateVines(dt) {
    for (const v of this.world.vines) {
      if (v.held) {
        // pendulum
        const g = 1500, L = v.length;
        v.angVel += (-(g / L) * Math.sin(v.ang)) * dt * 60 * 0.0; // placeholder replaced below
      }
    }
  }

  updatePlayer(dt, input) {
    const p = this.player;
    p.anim += dt;
    if (p.invuln > 0) p.invuln -= dt;

    if (p.mode === "dead") {
      p.deadTimer -= dt;
      p.vy += GRAVITY * dt * 0.4;
      p.y += p.vy * dt;
      if (p.deadTimer <= 0) this.respawn();
      return;
    }

    const left = input.left, right = input.right, down = input.down, up = input.up;
    if (input.jumpPressed) p.jumpBuf = 0.12;
    p.jumpBuf -= dt;

    // held vine physics
    for (const v of this.world.vines) {
      if (!v.held) continue;
      const L = v.length;
      const pump = (right ? 1 : 0) - (left ? 1 : 0);
      v.angVel += (-(GRAVITY / L) * Math.sin(v.ang)) * dt;
      v.angVel += pump * 1.6 * dt;
      v.angVel *= 0.999;
      v.ang += v.angVel * dt;
      if (v.ang > 1.25) { v.ang = 1.25; v.angVel *= -0.3; }
      if (v.ang < -1.25) { v.ang = -1.25; v.angVel *= -0.3; }
      const vp = this.vinePoint(v);
      p.x = wrapX(vp.x);
      p.y = vp.y + 40;
      p.facing = v.angVel >= 0 ? 1 : -1;
      v.grace = (v.grace || 0) - dt;
      if (p.jumpBuf > 0 && v.grace <= 0 && !input.jumpHeld) {
        // release only on a fresh jump press, handled below
      }
      if (input.jumpPressed && v.grace <= 0) {
        // release with momentum
        v.held = false;
        p.mode = "air";
        const tang = v.angVel * L;
        p.vx = Math.cos(v.ang) * tang;
        p.vy = -Math.sin(v.ang) * tang - 260;
        if (Math.abs(p.vx) < 60) p.vx = p.facing * 120;
        p.vine = null;
        p.jumpBuf = 0;
        this.audio && this.audio.vineRelease();
      }
      return;
    }

    if (p.mode === "climb") {
      const l = p.climbLadder;
      p.x = l.x;
      const dir = (down ? 1 : 0) - (up ? 1 : 0);
      if (dir !== 0) {
        p.y += dir * 120 * dt;
        p.runPhase += dt * 8;
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) { this.audio && this.audio.climb(); p.stepTimer = 0.22; }
      }
      if (p.y <= GROUND_Y) {
        p.y = GROUND_Y; p.layer = "surface"; p.mode = "ground"; p.climbLadder = null; p.onGround = true;
      } else if (p.y >= CAVE_FLOOR_Y) {
        p.y = CAVE_FLOOR_Y; p.layer = "underground"; p.mode = "ground"; p.climbLadder = null; p.onGround = true;
        if (!this.toldShortcut) { this.toldShortcut = true; this.message = { text: "Underground shortcut! Travel is 3x faster down here", life: 3 }; }
      } else {
        p.layer = "shaft";
      }
      if (p.jumpBuf > 0 && p.layer !== "shaft") { p.climbLadder = null; }
      return;
    }

    if (p.mode === "sink") {
      p.sink += dt;
      p.y += 22 * dt;
      if (Math.random() < dt * 12) this.addParticles(p.x, GROUND_Y, 1, { color: p.sinkType === "tar" ? "#2a2118" : "#c2a46b", up: 40, life: 0.7, grav: 200 });
      if (p.jumpBuf > 0 && p.sink < 0.45) {
        p.mode = "air"; p.vy = JUMP_V * 0.9; p.sink = 0; p.y = GROUND_Y; this.audio && this.audio.jump(); p.jumpBuf = 0;
        return;
      }
      const mv = (right ? 1 : 0) - (left ? 1 : 0);
      p.x = wrapX(p.x + mv * 40 * dt);
      if (p.sink > 1.25) { this.die(p.sinkType === "tar" ? "Swallowed by the tar pit!" : "Lost in the quicksand!"); this.audio && this.audio.sink(); }
      return;
    }

    // horizontal movement
    let mv = (right ? 1 : 0) - (left ? 1 : 0);
    const speed = RUN_SPEED * (p.layer === "underground" ? UNDER_MULT : 1);
    if (p.mode === "ground" || p.mode === "air") {
      const accel = p.mode === "ground" ? 14 : 8;
      const targetV = mv * speed;
      p.vx += (targetV - p.vx) * Math.min(1, accel * dt);
      if (mv !== 0) p.facing = mv;
    }
    const prevX = p.x;
    p.x = wrapX(p.x + p.vx * dt);

    // underground walls
    if (p.layer === "underground") {
      for (const w of this.world.walls) {
        const rel = deltaX(w.x, p.x); // p.x - w.x
        if (rel > -p.w / 2 && rel < w.w + p.w / 2 && p.y > CAVE_CEIL_Y) {
          const prevRel = deltaX(w.x, prevX);
          if (prevRel <= -p.w / 2 + 1) p.x = wrapX(w.x - p.w / 2);
          else if (prevRel >= w.w + p.w / 2 - 1) p.x = wrapX(w.x + w.w + p.w / 2);
          else p.x = wrapX(rel < w.w / 2 ? w.x - p.w / 2 : w.x + w.w + p.w / 2);
          p.vx = 0;
        }
      }
    }

    // ladder: down to climb down, up to climb up
    const lad = this.ladderNear(p.x, 18);
    if (lad && p.mode === "ground") {
      if (down && p.layer === "surface") { p.mode = "climb"; p.climbLadder = lad; p.vx = 0; p.x = lad.x; return; }
      if (up && p.layer === "underground") { p.mode = "climb"; p.climbLadder = lad; p.vx = 0; p.x = lad.x; return; }
    }

    // vertical
    if (p.mode === "air") {
      p.vy += GRAVITY * dt;
      if (p.vy > 900) p.vy = 900;
      p.y += p.vy * dt;
    }

    if (p.layer === "surface") {
      // grab vine
      if (p.mode === "air") {
        for (const v of this.world.vines) {
          const vp = this.vinePoint(v);
          const dx = deltaX(vp.x, p.x);
          const dy = (vp.y + 30) - (p.y - p.h * 0.8);
          if (Math.abs(dx) < 38 && dy > -70 && dy < 60) {
            v.held = true;
            // inherit momentum
            const ang = Math.atan2(deltaX(v.x, p.x), Math.max(40, (p.y - 40) - v.anchorY));
            v.ang = Math.max(-1.2, Math.min(1.2, ang));
            v.angVel = (p.vx / v.length) * Math.cos(v.ang) * 0.8 + (v.angVel || 0) * 0.2;
            if (Math.abs(v.angVel) < 0.6) v.angVel = (p.facing >= 0 ? 1 : -1) * 1.2;
            p.mode = "swing"; p.vine = v; p.vy = 0; p.vx = 0; v.grace = 0.25; p.jumpBuf = 0;
            this.audio && this.audio.vineGrab();
            break;
          }
        }
        if (p.mode === "swing") return;
      }

      if (p.mode === "ground") {
        p.coyote = 0.09;
        // footsteps
        if (Math.abs(p.vx) > 30) {
          p.runPhase += dt * Math.abs(p.vx) * 0.055;
          p.stepTimer -= dt;
          if (p.stepTimer <= 0) { this.audio && this.audio.step(); p.stepTimer = 0.26; }
          if (Math.random() < dt * 6) this.addParticles(p.x - p.facing * 8, GROUND_Y, 1, { color: "#b59a6a", up: 20, speed: 30, life: 0.4, size: 2.5 });
        }
        // jump
        if (p.jumpBuf > 0) {
          p.mode = "air"; p.vy = JUMP_V; p.onGround = false; p.jumpBuf = 0; p.coyote = 0;
          this.audio && this.audio.jump();
          this.addParticles(p.x, GROUND_Y, 5, { color: "#cbb58a", up: 30, speed: 60, life: 0.45 });
          return;
        }
        // support check
        this.surfaceSupport();
      } else if (p.mode === "air") {
        // landing
        if (p.vy >= 0 && p.y >= GROUND_Y && p.y < GROUND_Y + 40) {
          const support = this.surfaceSupportAt(p.x);
          if (support === "solid" || support === "croc") {
            p.y = GROUND_Y; p.vy = 0; p.mode = "ground"; p.onGround = true;
            this.audio && this.audio.land();
            this.addParticles(p.x, GROUND_Y, 6, { color: "#cbb58a", up: 20, speed: 70, life: 0.45 });
          } else if (support === "croc-open") {
            this.die("Snapped up by a crocodile!"); this.audio && this.audio.crocSnap();
          } else if (support === "sink") {
            const pit = this.pitUnderExtent(p.x);
            p.mode = "sink"; p.sink = 0; p.sinkType = pit ? pit.type : "tar"; p.y = GROUND_Y; p.vy = 0;
            this.audio && this.audio.sink();
          }
          // otherwise continue falling into pit
        }
        if (p.y > GROUND_Y + 30) {
          const pit = this.groundPitUnder(p.x) || this.pitUnderExtent(p.x);
          if (pit && (pit.type === "water" || pit.type === "croc")) {
            if (p.y > GROUND_Y + 46) { this.die(pit.type === "croc" ? "Snapped up by a crocodile!" : "Splashed into the water!"); this.audio && this.audio.splash(); }
          } else if (pit && (pit.type === "tar" || pit.type === "quicksand")) {
            if (p.y > GROUND_Y + 20) { p.mode = "sink"; p.sink = 0.5; p.sinkType = pit.type; p.vy = 0; }
          } else if (p.y > GROUND_Y + 60) {
            // fell into a hole: drop to cavern
            p.layer = "falling-hole";
          }
        }
      }
      if (p.layer === "falling-hole") {
        p.layer = "underground";
        // continue falling
      }
    }

    if (p.layer === "underground") {
      if (p.mode === "air" || p.vy !== 0 || p.y < CAVE_FLOOR_Y) {
        if (p.mode !== "air") { p.mode = "air"; }
        // ceiling
        if (p.y - p.h < CAVE_CEIL_Y && !this.ladderNear(p.x, 22)) { p.y = CAVE_CEIL_Y + p.h; if (p.vy < 0) p.vy = 0; }
        if (p.vy >= 0 && p.y >= CAVE_FLOOR_Y) {
          const wasAir = p.y > CAVE_FLOOR_Y + 2 || true;
          p.y = CAVE_FLOOR_Y; p.vy = 0;
          if (p.mode === "air") {
            p.mode = "ground";
            if (!p.fellNotified) {
              // fell through a hole
            }
            this.audio && this.audio.land();
            this.addParticles(p.x, CAVE_FLOOR_Y, 5, { color: "#8a7560", up: 20, speed: 60, life: 0.4 });
          }
          void wasAir;
        }
      }
      if (p.mode === "ground") {
        if (Math.abs(p.vx) > 30) {
          p.runPhase += dt * Math.abs(p.vx) * 0.03;
          p.stepTimer -= dt;
          if (p.stepTimer <= 0) { this.audio && this.audio.step(); p.stepTimer = 0.2; }
        }
        if (p.jumpBuf > 0) {
          p.mode = "air"; p.vy = JUMP_V * 0.72; p.jumpBuf = 0;
          this.audio && this.audio.jump();
        }
      }
    }
  }

  pitUnderExtent(x) {
    for (const p of this.world.pits) if ((p.type === "tar" || p.type === "quicksand") && this.inPitExtent(p, x)) return p;
    for (const p of this.world.pits) {
      const rel = deltaX(p.x, x);
      if (rel >= 0 && rel <= p.w) return p;
    }
    return null;
  }

  surfaceSupportAt(x) {
    for (const p of this.world.pits) {
      if (p.type === "tar" || p.type === "quicksand") {
        if (this.inPitExtent(p, x)) return "sink";
        continue;
      }
      const rel = deltaX(p.x, x);
      if (rel >= 0 && rel <= p.w) {
        if (p.type === "ladder") return "solid";
        if (p.type === "croc") {
          // croc heads are platforms when jaws are closed; gaps between crocs are water
          const heads = this.crocHeads(p);
          for (const h of heads) {
            if (Math.abs(deltaX(h.cx, x)) < (h.x1 - h.x0) / 2 + 2) {
              return this.crocOpen(p) ? "croc-open" : "croc";
            }
          }
          return "water";
        }
        return "pit";
      }
    }
    return "solid";
  }

  crocHeads(pit) {
    const heads = [];
    const n = 3;
    const seg = pit.w / n;
    for (let i = 0; i < n; i++) {
      const cx = pit.x + seg * i + seg * 0.5;
      heads.push({ cx, x0: cx - seg * 0.36, x1: cx + seg * 0.36, i });
    }
    return heads;
  }

  surfaceSupport() {
    const p = this.player;
    const s = this.surfaceSupportAt(p.x);
    if (s === "solid") return;
    if (s === "croc") return;
    if (s === "croc-open") { this.die("Snapped up by a crocodile!"); this.audio && this.audio.crocSnap(); return; }
    if (s === "sink") {
      const pit = this.pitUnderExtent(p.x);
      p.mode = "sink"; p.sink = 0; p.sinkType = pit ? pit.type : "tar";
      this.audio && this.audio.sink();
      return;
    }
    // walked into a pit
    p.mode = "air"; p.vy = 40; p.onGround = false;
  }

  overlap(ax, ay, aw, ah, bx, by, bw, bh) {
    const dx = Math.abs(deltaX(ax, bx));
    return dx < (aw + bw) / 2 && ay < by + bh && ay + ah > by;
  }

  checkPickups() {
    const p = this.player;
    if (p.mode === "dead") return;
    for (const t of this.world.treasures) {
      if (t.taken) continue;
      const ty = t.layer === "underground" ? CAVE_FLOOR_Y - 16 : GROUND_Y - 16;
      const playerLayer = p.layer === "shaft" ? null : p.layer;
      if (t.layer === "underground" && playerLayer !== "underground") continue;
      if (t.layer === "surface" && playerLayer !== "surface") continue;
      if (Math.abs(deltaX(t.x, p.x)) < 26 && Math.abs((p.y - p.h / 2) - ty) < 40) {
        t.taken = true;
        this.collected++;
        this.score += t.value;
        this.popup(t.x, ty - 20, "+" + t.value, TREASURE_INFO[t.type].color);
        this.addParticles(t.x, ty, 22, { color: ["#fff6c8", TREASURE_INFO[t.type].color, "#ffffff"], speed: 160, life: 0.8, grav: 120, kind: "spark" });
        this.audio && this.audio.treasure(t.value);
        if (this.collected >= this.totalTreasures) this.finish(true);
      }
    }
  }

  hurtbox() {
    const p = this.player;
    return { x: p.x, top: p.y - p.h, bottom: p.y };
  }

  checkHazards() {
    const p = this.player;
    if (p.mode === "dead" || p.invuln > 0 || p.mode === "climb") return;
    if (p.layer === "surface") {
      for (const l of this.world.logs) {
        if (Math.abs(deltaX(l.x, p.x)) < l.r + p.w / 2 - 2 && p.y > GROUND_Y - l.r * 2 + 6 && p.y - p.h < GROUND_Y) {
          this.hit("Knocked out by a rolling log!"); return;
        }
      }
      for (const h of this.world.hazards) {
        const hw = h.type === "cobra" ? 22 : 26;
        if (Math.abs(deltaX(h.x, p.x)) < hw / 2 + p.w / 2 - 3 && p.y > GROUND_Y - 26 && p.y - p.h < GROUND_Y) {
          this.hit(h.type === "cobra" ? "Bitten by a cobra!" : "Burned by a campfire!"); return;
        }
      }
    } else if (p.layer === "underground") {
      for (const s of this.world.scorpions) {
        if (Math.abs(deltaX(s.x, p.x)) < 18 + p.w / 2 - 3 && p.y > CAVE_FLOOR_Y - 18 && p.y - p.h < CAVE_FLOOR_Y) {
          this.hit("Stung by a scorpion!"); return;
        }
      }
    }
  }

  hit(reason) {
    this.die(reason);
  }

  die(reason) {
    const p = this.player;
    if (p.mode === "dead" || this.state !== "play") return;
    for (const v of this.world.vines) v.held = false;
    p.mode = "dead";
    p.deadTimer = 1.3;
    p.vy = -260;
    p.vine = null;
    this.lives--;
    this.shake = 1;
    this.message = { text: reason, life: 1.6 };
    this.addParticles(p.x, p.y - 20, 14, { color: ["#ff6b4a", "#ffd27a"], speed: 140, life: 0.6 });
    if (!(reason.includes("crocodile") || reason.includes("water") || reason.includes("tar") || reason.includes("quicksand"))) this.audio && this.audio.hurt();
  }

  respawn() {
    const p = this.player;
    if (this.lives <= 0) { this.finish(false, "lives"); return; }
    // respawn at a safe spot on the surface of the current screen
    const s = screenOf(p.x);
    let rx = s * SCREEN_W + 60;
    for (let attempt = 0; attempt < 20; attempt++) {
      const cand = s * SCREEN_W + 50 + attempt * 40;
      if (this.surfaceSupportAt(cand) === "solid" && !this.world.logs.some((l) => Math.abs(deltaX(l.x, cand)) < 50) && !this.world.hazards.some((h) => Math.abs(deltaX(h.x, cand)) < 50)) { rx = cand; break; }
    }
    p.x = wrapX(rx); p.y = GROUND_Y; p.vx = 0; p.vy = 0;
    p.layer = "surface"; p.mode = "ground"; p.onGround = true; p.invuln = 2; p.sink = 0;
    p.facing = 1;
  }

  finish(won, cause) {
    if (this.state !== "play") return;
    const timeBonus = won ? Math.floor(this.timeLeft) * 10 : 0;
    this.score += timeBonus;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try { localStorage.setItem("pitfall-jungle-high", String(this.highScore)); } catch (e) {}
    }
    this.endStats = {
      won, cause, score: this.score, timeBonus, treasures: this.collected, total: this.totalTreasures,
      timeLeft: this.timeLeft, elapsed: this.elapsed, screens: this.discovered.size, highScore: this.highScore,
    };
    this.state = won ? "victory" : "gameover";
    if (won) this.audio && this.audio.victory(); else this.audio && this.audio.gameOver();
  }
}

export const CONSTS = { SCREEN_W, SCREEN_H, SCREEN_COUNT, WORLD_W, GROUND_Y, CAVE_FLOOR_Y, CAVE_CEIL_Y, PW, PH };
