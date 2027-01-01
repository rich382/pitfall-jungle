// Procedural renderer: parallax jungle, cavern cross-section, entities, HUD-free world.
import {
  SCREEN_W, SCREEN_H, SCREEN_COUNT, WORLD_W, GROUND_Y, CAVE_FLOOR_Y, CAVE_CEIL_Y, SCREENS, TREASURE_INFO, wrapX, deltaX,
} from "./world.js";

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.viewW = SCREEN_W;
    this.viewH = SCREEN_H;
    this.fireflies = Array.from({ length: 46 }, (_, i) => ({
      x: hash(i) * WORLD_W, y: 80 + hash(i + 50) * 300, p: hash(i + 99) * 6.28, s: 0.6 + hash(i + 7) * 1.2,
    }));
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(cw * dpr));
    this.canvas.height = Math.max(1, Math.floor(ch * dpr));
    // fit 16:9 logical view inside canvas
    const scale = Math.min(this.canvas.width / SCREEN_W, this.canvas.height / SCREEN_H);
    this.scale = scale;
    this.offX = (this.canvas.width - SCREEN_W * scale) / 2;
    this.offY = (this.canvas.height - SCREEN_H * scale) / 2;
    this.dpr = dpr;
  }

  // screen-space x for a world x relative to camera
  sx(worldX, camX, parallax = 1) {
    let d = worldX - camX * parallax;
    // wrap into a window around the view
    d = ((d % WORLD_W) + WORLD_W) % WORLD_W;
    if (d > WORLD_W - SCREEN_W) d -= WORLD_W;
    return d;
  }

  draw(game, t) {
    const ctx = this.ctx;
    const c = this.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0b1410";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(this.offX, this.offY);
    ctx.scale(this.scale, this.scale);
    ctx.beginPath();
    ctx.rect(0, 0, SCREEN_W, SCREEN_H);
    ctx.clip();

    let camX = game.camX;
    if (game.shake > 0) camX += (Math.random() - 0.5) * 10 * game.shake;
    const titleDrift = game.state === "title" ? t * 28 : 0;
    if (game.state === "title") camX = wrapX(titleDrift);

    this.drawSky(ctx, t);
    this.drawGodRays(ctx, t);
    this.drawDistant(ctx, camX, t);
    this.drawMidground(ctx, camX, t);
    this.drawGround(ctx, game, camX, t);
    this.drawCavern(ctx, game, camX, t);
    this.drawLadders(ctx, game, camX);
    this.drawPits(ctx, game, camX, t);
    this.drawVines(ctx, game, camX, t);
    this.drawLogs(ctx, game, camX, t);
    this.drawHazards(ctx, game, camX, t);
    this.drawScorpions(ctx, game, camX, t);
    this.drawTreasures(ctx, game, camX, t);
    this.drawPlayer(ctx, game, camX, t);
    this.drawParticles(ctx, game, camX);
    this.drawForeground(ctx, camX, t);
    this.drawFireflies(ctx, camX, t, game);
    if (game.state !== "title") this.drawHUD(ctx, game, t);
    ctx.restore();
  }

  drawSky(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, "#1d4e6b");
    g.addColorStop(0.35, "#3f8a8a");
    g.addColorStop(0.62, "#e9a85a");
    g.addColorStop(0.85, "#f6cf7a");
    g.addColorStop(1, "#f3b95f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCREEN_W, 420);

    // sun
    const sx = 700, sy = 150;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 220);
    glow.addColorStop(0, "rgba(255,244,200,0.95)");
    glow.addColorStop(0.18, "rgba(255,214,120,0.55)");
    glow.addColorStop(0.5, "rgba(255,170,80,0.18)");
    glow.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 230, sy - 230, 460, 460);
    ctx.beginPath();
    ctx.arc(sx, sy, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#fff4c8";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe7a0";
    ctx.fill();

    // soft clouds
    ctx.fillStyle = "rgba(255,236,200,0.28)";
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 230 + t * 6) % (SCREEN_W + 200)) - 100;
      const cy = 50 + (i % 3) * 28;
      this.cloud(ctx, cx, cy, 60 + (i % 3) * 20);
    }
  }

  cloud(ctx, x, y, w) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.4, y - 8, w * 0.5, w * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(x - w * 0.35, y - 4, w * 0.45, w * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGodRays(ctx, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const sway = Math.sin(t * 0.25 + i) * 18;
      const x0 = 640 + i * 18;
      const x1 = 180 + i * 130 + sway;
      const grad = ctx.createLinearGradient(x0, 120, x1, 420);
      grad.addColorStop(0, "rgba(255,230,160,0.16)");
      grad.addColorStop(1, "rgba(255,220,140,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x0 - 8, 110);
      ctx.lineTo(x0 + 14, 110);
      ctx.lineTo(x1 + 46, 430);
      ctx.lineTo(x1 - 30, 430);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawDistant(ctx, camX, t) {
    // mountains
    ctx.fillStyle = "rgba(70, 96, 92, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, 300);
    for (let x = 0; x <= SCREEN_W; x += 20) {
      const wx = x + camX * 0.08;
      const y = 230 + Math.sin(wx * 0.006) * 28 + Math.sin(wx * 0.017) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(SCREEN_W, 320);
    ctx.lineTo(0, 320);
    ctx.fill();

    // misty pyramids
    for (let i = 0; i < 6; i++) {
      const wx = i * 380 + 140;
      const x = this.sx(wx, camX, 0.15);
      if (x < -160 || x > SCREEN_W + 160) continue;
      this.pyramid(ctx, x, 292, 120 + (i % 3) * 18, 78 + (i % 2) * 16);
    }

    // mist band
    const mist = ctx.createLinearGradient(0, 250, 0, 330);
    mist.addColorStop(0, "rgba(230,220,190,0)");
    mist.addColorStop(0.6, "rgba(236,226,196,0.28)");
    mist.addColorStop(1, "rgba(220,210,180,0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 240, SCREEN_W, 100);

    // waterfalls on distant cliffs
    for (let i = 0; i < 4; i++) {
      const x = this.sx(i * 560 + 300, camX, 0.22);
      if (x < -40 || x > SCREEN_W + 40) continue;
      ctx.fillStyle = "rgba(60,90,80,0.45)";
      ctx.fillRect(x - 26, 236, 52, 70);
      const wg = ctx.createLinearGradient(x, 240, x, 310);
      wg.addColorStop(0, "rgba(220,245,255,0.85)");
      wg.addColorStop(1, "rgba(160,220,230,0.25)");
      ctx.fillStyle = wg;
      ctx.fillRect(x - 6, 240, 12, 68);
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const yy = 242 + ((t * 60 + k * 22) % 64);
        ctx.beginPath();
        ctx.moveTo(x - 4 + k * 3, yy);
        ctx.lineTo(x - 4 + k * 3, yy + 8);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(230,250,255,0.35)";
      ctx.beginPath();
      ctx.ellipse(x, 308, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  pyramid(ctx, x, baseY, w, h) {
    ctx.fillStyle = "rgba(92, 104, 86, 0.62)";
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.lineTo(x - w * 0.12, baseY - h);
    ctx.lineTo(x + w * 0.12, baseY - h);
    ctx.lineTo(x + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(60, 72, 62, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, baseY - h);
    ctx.lineTo(x + w / 2, baseY);
    ctx.lineTo(x, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(40,50,42,0.35)";
    ctx.lineWidth = 1;
    const steps = 6;
    for (let s = 1; s < steps; s++) {
      const yy = baseY - (h * s) / steps;
      const half = (w / 2) * (1 - s / steps) + (w * 0.12) * (s / steps);
      ctx.beginPath();
      ctx.moveTo(x - half, yy);
      ctx.lineTo(x + half, yy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(70,80,68,0.7)";
    ctx.fillRect(x - w * 0.14, baseY - h - 8, w * 0.28, 8);
  }

  drawMidground(ctx, camX, t) {
    // distant tree line
    for (let i = 0; i < 40; i++) {
      const wx = i * 150 + hash(i) * 60;
      const x = this.sx(wx, camX, 0.35);
      if (x < -80 || x > SCREEN_W + 80) continue;
      const h = 90 + hash(i + 3) * 70;
      this.palm(ctx, x, 392, h, "rgba(18, 58, 40, 0.72)", t, i);
    }
    // ruins
    for (let i = 0; i < 12; i++) {
      const wx = i * 760 + 420;
      const x = this.sx(wx, camX, 0.5);
      if (x < -120 || x > SCREEN_W + 120) continue;
      this.ruin(ctx, x, 396, i);
    }
    // hanging vines from canopy
    ctx.strokeStyle = "rgba(30, 70, 36, 0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const wx = i * 190 + 40;
      const x = this.sx(wx, camX, 0.6);
      if (x < -20 || x > SCREEN_W + 20) continue;
      const len = 40 + hash(i + 20) * 80;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + Math.sin(t * 0.7 + i) * 8, len * 0.5, x + Math.sin(t + i) * 6, len);
      ctx.stroke();
    }
  }

  palm(ctx, x, base, h, color, t, seed) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + 8, base - h * 0.5, x + 16, base - h);
    ctx.stroke();
    const tx = x + 16, ty = base - h;
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * 0.95 + (k / 6) * Math.PI * 0.95 + Math.sin(t * 0.8 + seed) * 0.04;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 34, ty + Math.sin(a) * 22 - 8, tx + Math.cos(a) * 62, ty + Math.sin(a) * 30 + 16);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 30, ty + Math.sin(a) * 16 + 6, tx, ty);
      ctx.fill();
    }
  }

  ruin(ctx, x, base, i) {
    ctx.fillStyle = "rgba(78, 86, 70, 0.78)";
    ctx.fillRect(x - 34, base - 70, 18, 70);
    ctx.fillRect(x + 20, base - 58, 18, 58);
    ctx.fillRect(x - 42, base - 84, 88, 16);
    ctx.fillStyle = "rgba(58, 66, 54, 0.8)";
    ctx.fillRect(x - 10, base - 40, 24, 40);
    // carved marks
    ctx.fillStyle = "rgba(30, 36, 28, 0.5)";
    for (let k = 0; k < 3; k++) ctx.fillRect(x - 30, base - 60 + k * 14, 10, 4);
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(70, 80, 64, 0.8)";
      ctx.beginPath();
      ctx.moveTo(x - 46, base - 84);
      ctx.lineTo(x + 2, base - 108);
      ctx.lineTo(x + 50, base - 84);
      ctx.fill();
    }
  }

  drawGround(ctx, game, camX, t) {
    // jungle floor slab
    const g = ctx.createLinearGradient(0, GROUND_Y, 0, CAVE_CEIL_Y);
    g.addColorStop(0, "#5aa338");
    g.addColorStop(0.35, "#3f7429");
    g.addColorStop(0.6, "#6b4a2a");
    g.addColorStop(1, "#4a3220");
    ctx.fillStyle = g;
    ctx.fillRect(0, GROUND_Y, SCREEN_W, CAVE_CEIL_Y - GROUND_Y);

    // grass lip
    ctx.fillStyle = "#6fbf45";
    ctx.fillRect(0, GROUND_Y - 4, SCREEN_W, 8);

    // soil texture
    for (let i = 0; i < 80; i++) {
      const wx = i * 37;
      const x = this.sx(wx, camX, 1);
      if (x < -10 || x > SCREEN_W + 10) continue;
      const y = GROUND_Y + 12 + hash(i) * 22;
      ctx.fillStyle = hash(i + 2) > 0.5 ? "rgba(40,28,16,0.35)" : "rgba(150,110,60,0.25)";
      ctx.beginPath();
      ctx.ellipse(x, y, 6 + hash(i + 4) * 8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // roots
    ctx.strokeStyle = "rgba(62, 40, 22, 0.7)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const x = this.sx(i * 80 + 20, camX, 1);
      if (x < -20 || x > SCREEN_W + 20) continue;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 8);
      ctx.quadraticCurveTo(x + 10, GROUND_Y + 22, x - 4, CAVE_CEIL_Y - 2);
      ctx.stroke();
    }
    // grass tufts
    for (let i = 0; i < 120; i++) {
      const wx = i * 24 + hash(i) * 10;
      const x = this.sx(wx, camX, 1);
      if (x < -10 || x > SCREEN_W + 10) continue;
      const sway = Math.sin(t * 1.5 + i) * 2;
      ctx.strokeStyle = i % 3 ? "#7ed957" : "#a4e86a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 3 + sway, GROUND_Y - 8 - hash(i) * 6);
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 2 + sway, GROUND_Y - 10 - hash(i + 1) * 5);
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 5 + sway, GROUND_Y - 6);
      ctx.stroke();
    }
  }

  drawCavern(ctx, game, camX, t) {
    const top = CAVE_CEIL_Y;
    const g = ctx.createLinearGradient(0, top, 0, SCREEN_H);
    g.addColorStop(0, "#2a1c14");
    g.addColorStop(0.4, "#1a120e");
    g.addColorStop(1, "#0e0a08");
    ctx.fillStyle = g;
    ctx.fillRect(0, top, SCREEN_W, SCREEN_H - top);

    // brick / stone wall
    const bw = 46, bh = 16;
    const scroll = ((camX % bw) + bw) % bw;
    for (let row = 0; row < 6; row++) {
      const y = top + 6 + row * bh;
      const off = (row % 2) * (bw / 2) - scroll;
      for (let x = off - bw; x < SCREEN_W + bw; x += bw) {
        const shade = 0.08 + hash(Math.floor((x + camX) / bw) + row * 13) * 0.08;
        ctx.fillStyle = "rgba(" + Math.floor(90 + shade * 200) + "," + Math.floor(62 + shade * 120) + "," + Math.floor(42 + shade * 60) + ",0.55)";
        ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;

    // cave floor
    ctx.fillStyle = "#3a2a1c";
    ctx.fillRect(0, CAVE_FLOOR_Y, SCREEN_W, SCREEN_H - CAVE_FLOOR_Y);
    ctx.fillStyle = "#5a4330";
    ctx.fillRect(0, CAVE_FLOOR_Y, SCREEN_W, 4);

    // stalactites
    for (let i = 0; i < 50; i++) {
      const x = this.sx(i * 58 + 10, camX, 1);
      if (x < -20 || x > SCREEN_W + 20) continue;
      const h = 8 + hash(i + 9) * 16;
      ctx.fillStyle = "#4a3828";
      ctx.beginPath();
      ctx.moveTo(x - 6, top);
      ctx.lineTo(x + 6, top);
      ctx.lineTo(x, top + h);
      ctx.closePath();
      ctx.fill();
    }

    // torches
    for (let i = 0; i < SCREEN_COUNT; i++) {
      const x = this.sx(i * SCREEN_W + 300, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      this.torch(ctx, x, top + 28, t, i);
      const x2 = this.sx(i * SCREEN_W + 760, camX, 1);
      if (x2 > -40 && x2 < SCREEN_W + 40) this.torch(ctx, x2, top + 28, t, i + 3);
    }

    // blocking brick walls
    for (const w of game.world.walls) {
      const x = this.sx(w.x, camX, 1);
      if (x < -60 || x > SCREEN_W + 20) continue;
      ctx.fillStyle = "#8a4a32";
      ctx.fillRect(x, top, w.w, CAVE_FLOOR_Y - top);
      ctx.strokeStyle = "rgba(30,16,10,0.7)";
      ctx.lineWidth = 1;
      for (let y = top; y < CAVE_FLOOR_Y; y += 10) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w.w, y); ctx.stroke();
      }
      for (let y = top, r = 0; y < CAVE_FLOOR_Y; y += 10, r++) {
        const xx = x + (r % 2) * (w.w / 2);
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + 10); ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,200,120,0.12)";
      ctx.fillRect(x, top, 4, CAVE_FLOOR_Y - top);
    }
  }

  torch(ctx, x, y, t, seed) {
    ctx.fillStyle = "#3b2a1c";
    ctx.fillRect(x - 3, y, 6, 22);
    ctx.fillStyle = "#6b4a2a";
    ctx.fillRect(x - 6, y - 2, 12, 5);
    const flick = Math.sin(t * 12 + seed) * 2 + Math.sin(t * 23 + seed * 2) * 1.5;
    const glow = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 70);
    glow.addColorStop(0, "rgba(255,180,70,0.45)");
    glow.addColorStop(1, "rgba(255,120,30,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, y - 78, 140, 140);
    ctx.fillStyle = "#ff9a2e";
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 2);
    ctx.quadraticCurveTo(x - 7, y - 14, x + flick * 0.4, y - 22 - flick);
    ctx.quadraticCurveTo(x + 8, y - 12, x + 6, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 2);
    ctx.quadraticCurveTo(x, y - 12 - flick * 0.5, x + 3, y - 2);
    ctx.fill();
  }

  drawLadders(ctx, game, camX) {
    for (const l of game.world.ladders) {
      const x = this.sx(l.x, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      const top = GROUND_Y - 2;
      const bot = CAVE_FLOOR_Y;
      ctx.strokeStyle = "#c9a066";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 12, top); ctx.lineTo(x - 12, bot);
      ctx.moveTo(x + 12, top); ctx.lineTo(x + 12, bot);
      ctx.stroke();
      ctx.strokeStyle = "#e6c48a";
      ctx.lineWidth = 3;
      for (let y = top + 8; y < bot; y += 12) {
        ctx.beginPath();
        ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y);
        ctx.stroke();
      }
      // shaft opening shadow
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(x - l.w / 2, GROUND_Y - 2, l.w, 4);
    }
  }

  drawPits(ctx, game, camX, t) {
    for (const p of game.world.pits) {
      if (p.type === "ladder") continue;
      const e = game.pitExtent(p);
      const x = this.sx(e.x, camX, 1);
      if (x + e.w < -20 || x > SCREEN_W + 20) continue;
      if (p.type === "hole") {
        ctx.fillStyle = "#120c09";
        ctx.fillRect(x, GROUND_Y - 2, e.w, CAVE_FLOOR_Y - GROUND_Y + 2);
        ctx.fillStyle = "#2a1c12";
        ctx.fillRect(x, GROUND_Y - 3, 4, 8);
        ctx.fillRect(x + e.w - 4, GROUND_Y - 3, 4, 8);
        // depth shading
        const dg = ctx.createLinearGradient(0, GROUND_Y, 0, CAVE_CEIL_Y);
        dg.addColorStop(0, "rgba(0,0,0,0.55)");
        dg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = dg;
        ctx.fillRect(x, GROUND_Y, e.w, 40);
      } else if (p.type === "water" || p.type === "croc") {
        const wg = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 36);
        wg.addColorStop(0, "#0d4a3c");
        wg.addColorStop(1, "#062820");
        ctx.fillStyle = wg;
        ctx.fillRect(x, GROUND_Y - 1, e.w, 38);
        ctx.fillStyle = "#0a1a14";
        ctx.fillRect(x, GROUND_Y + 36, e.w, CAVE_CEIL_Y - GROUND_Y - 36);
        // ripples
        ctx.strokeStyle = "rgba(140, 230, 200, 0.45)";
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          for (let px = 0; px <= e.w; px += 6) {
            const yy = GROUND_Y + 6 + k * 6 + Math.sin(px * 0.08 + t * 2.2 + k + p.phase) * 1.6;
            if (px === 0) ctx.moveTo(x + px, yy); else ctx.lineTo(x + px, yy);
          }
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(180,255,230,0.25)";
        ctx.fillRect(x, GROUND_Y - 1, e.w, 2);
        if (p.type === "croc") this.drawCrocs(ctx, game, p, camX, t);
      } else if (p.type === "tar" || p.type === "quicksand") {
        const tar = p.type === "tar";
        const tg = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 28);
        tg.addColorStop(0, tar ? "#1a1410" : "#b08948");
        tg.addColorStop(1, tar ? "#070605" : "#7a5a2c");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.ellipse(x + e.w / 2, GROUND_Y + 4, e.w / 2, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x, GROUND_Y + 2, e.w, 16);
        // bubbles
        for (let k = 0; k < 5; k++) {
          const bp = (t * 0.6 + k * 0.37 + p.phase) % 1;
          const bx = x + 12 + ((k * 47) % Math.max(10, e.w - 24));
          const by = GROUND_Y + 6 - bp * 6;
          const br = 2 + bp * 4;
          ctx.strokeStyle = tar ? "rgba(120,100,70," + (1 - bp) + ")" : "rgba(255,230,170," + (0.8 - bp * 0.6) + ")";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  drawCrocs(ctx, game, pit, camX, t) {
    const heads = game.crocHeads(pit);
    const mouth = game.crocMouth(pit, t);
    heads.forEach((h, i) => {
      const x = this.sx(h.cx, camX, 1);
      if (x < -90 || x > SCREEN_W + 90) return;
      const bob = Math.sin(t * 1.6 + i + pit.phase) * 1.2;
      const y = GROUND_Y + bob;
      const jaw = mouth * 0.42;
      ctx.save();
      ctx.translate(x, y);
      // tail trailing left in the water
      ctx.fillStyle = "#1d6a38";
      ctx.beginPath();
      ctx.moveTo(-30, 6);
      ctx.quadraticCurveTo(-58, 2 + Math.sin(t * 3 + i) * 3, -74, 12);
      ctx.quadraticCurveTo(-52, 16, -28, 12);
      ctx.closePath();
      ctx.fill();
      // back
      const bg = ctx.createLinearGradient(0, -6, 0, 16);
      bg.addColorStop(0, "#3f9a4e");
      bg.addColorStop(1, "#1b5a30");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(-16, 8, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // scutes
      ctx.fillStyle = "#2a7a3c";
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const sx0 = -40 + sIdx * 9;
        ctx.beginPath();
        ctx.moveTo(sx0, 4);
        ctx.lineTo(sx0 + 4, -3);
        ctx.lineTo(sx0 + 8, 4);
        ctx.closePath();
        ctx.fill();
      }
      // lower jaw
      ctx.save();
      ctx.translate(6, 4);
      ctx.rotate(jaw * 0.55);
      ctx.fillStyle = "#c9b36a";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(46, 1);
      ctx.quadraticCurveTo(52, 4, 46, 7);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f7f1d8";
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(8 + k * 6.5, 0);
        ctx.lineTo(10.5 + k * 6.5, -4);
        ctx.lineTo(13 + k * 6.5, 0);
        ctx.fill();
      }
      ctx.restore();
      // mouth interior when open
      if (mouth > 0.05) {
        ctx.fillStyle = "#7a1e2a";
        ctx.beginPath();
        ctx.moveTo(8, 3);
        ctx.lineTo(50, 3 + jaw * 14);
        ctx.lineTo(50, 3 - jaw * 16);
        ctx.closePath();
        ctx.fill();
      }
      // upper jaw / snout
      ctx.save();
      ctx.translate(6, 0);
      ctx.rotate(-jaw);
      const hg = ctx.createLinearGradient(0, -10, 0, 4);
      hg.addColorStop(0, "#4fb35c");
      hg.addColorStop(1, "#2b7d3e");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.quadraticCurveTo(10, -8, 30, -6);
      ctx.lineTo(50, -2);
      ctx.quadraticCurveTo(54, 1, 48, 3);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f7f1d8";
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(8 + k * 6.5, 3);
        ctx.lineTo(10.5 + k * 6.5, 7);
        ctx.lineTo(13 + k * 6.5, 3);
        ctx.fill();
      }
      // nostril
      ctx.fillStyle = "#143d20";
      ctx.beginPath();
      ctx.arc(46, -2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // eye ridge
      ctx.fillStyle = "#3d9a4c";
      ctx.beginPath();
      ctx.ellipse(0, -7, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2d24a";
      ctx.beginPath();
      ctx.ellipse(1, -8, 3.4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.ellipse(1.6, -8, 1.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    });
  }

  drawVines(ctx, game, camX, t) {
    for (const v of game.world.vines) {
      const ang = game.vineAngle(v, t);
      const ax = this.sx(v.x, camX, 1);
      if (ax < -200 || ax > SCREEN_W + 200) continue;
      const ex = ax + Math.sin(ang) * v.length;
      const ey = v.anchorY + Math.cos(ang) * v.length;
      // anchor branch
      ctx.strokeStyle = "#3d2a18";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(ax - 40, 48);
      ctx.quadraticCurveTo(ax, 40, ax + 30, 52);
      ctx.stroke();
      // vine segments
      const segs = 14;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#3f7a32";
      ctx.beginPath();
      ctx.moveTo(ax, v.anchorY);
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const wob = Math.sin(f * 8 + t * 2) * 3 * (v.held ? 0.3 : 1);
        const px = ax + (ex - ax) * f + Math.cos(ang) * wob;
        const py = v.anchorY + (ey - v.anchorY) * f;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = "#6fbf4a";
      ctx.lineWidth = 2;
      ctx.stroke();
      // leaves
      for (let i = 1; i < segs; i += 2) {
        const f = i / segs;
        const px = ax + (ex - ax) * f;
        const py = v.anchorY + (ey - v.anchorY) * f;
        ctx.fillStyle = i % 4 === 1 ? "#4c9a3a" : "#2f7a30";
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang + (i % 4 === 1 ? 0.8 : -0.8));
        ctx.beginPath();
        ctx.ellipse(8, 0, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // grab cue
      const cue = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.strokeStyle = "rgba(255, 236, 150," + (0.25 + cue * 0.45) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey + 18, 16 + cue * 4, 0, Math.PI * 2);
      ctx.stroke();
      // leafy end
      ctx.fillStyle = "#3d8a34";
      ctx.beginPath();
      ctx.ellipse(ex, ey + 6, 7, 12, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawLogs(ctx, game, camX) {
    for (const l of game.world.logs) {
      const x = this.sx(l.x, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      const y = GROUND_Y - l.r;
      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y + 2, l.r + 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(l.spin);
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, l.r);
      g.addColorStop(0, "#c08a4a");
      g.addColorStop(0.7, "#8a5a2c");
      g.addColorStop(1, "#5a3818");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, l.r, 0, Math.PI * 2);
      ctx.fill();
      // end grain rings
      ctx.strokeStyle = "rgba(70,40,16,0.7)";
      ctx.lineWidth = 1.2;
      for (let r = 4; r < l.r - 1; r += 4) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(50,28,10,0.6)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(l.r - 2, 2);
      ctx.stroke();
      ctx.restore();
      // bark lines on side implied by outline
      ctx.strokeStyle = "rgba(40,22,8,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, l.r, 0, Math.PI * 2);
      ctx.stroke();
      if (l.kind === "roll") {
        ctx.fillStyle = "rgba(190,160,110,0.35)";
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(x - l.dir * (l.r + 6 + k * 6), GROUND_Y - 2 - k, 3 - k * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawHazards(ctx, game, camX, t) {
    for (const h of game.world.hazards) {
      const x = this.sx(h.x, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      if (h.type === "cobra") this.cobra(ctx, x, GROUND_Y, t, h.phase);
      else this.campfire(ctx, x, GROUND_Y, t, h.phase);
    }
  }

  cobra(ctx, x, base, t, seed) {
    const sway = Math.sin(t * 2.2 + seed) * 3;
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(x, base + 1, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // coil
    ctx.strokeStyle = "#3d6b2a";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, base - 5, 14, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#6aa03a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, base - 6, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // body up
    ctx.strokeStyle = "#4e8430";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, base - 8);
    ctx.quadraticCurveTo(x + sway, base - 22, x + sway * 0.5, base - 32);
    ctx.stroke();
    // hood
    ctx.fillStyle = "#5c9a36";
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.5, base - 34, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8c25a";
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.5, base - 34, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // head
    ctx.fillStyle = "#6fb040";
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.5 + 2, base - 40, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.fillRect(x + sway * 0.5 + 4, base - 42, 1.6, 1.6);
    // tongue
    if (Math.sin(t * 8 + seed) > 0.3) {
      ctx.strokeStyle = "#d23b3b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + sway * 0.5 + 8, base - 40);
      ctx.lineTo(x + sway * 0.5 + 14, base - 40);
      ctx.stroke();
    }
  }

  campfire(ctx, x, base, t, seed) {
    ctx.fillStyle = "#4a3422";
    ctx.save();
    ctx.translate(x, base - 3);
    ctx.rotate(0.4);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.rotate(-0.9);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();
    const flick = Math.sin(t * 14 + seed) * 3;
    const glow = ctx.createRadialGradient(x, base - 14, 2, x, base - 14, 46);
    glow.addColorStop(0, "rgba(255,170,60,0.45)");
    glow.addColorStop(1, "rgba(255,100,20,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 46, base - 60, 92, 70);
    ctx.fillStyle = "#ff7a1e";
    ctx.beginPath();
    ctx.moveTo(x - 10, base - 4);
    ctx.quadraticCurveTo(x - 12, base - 20, x + flick * 0.3, base - 34 - flick);
    ctx.quadraticCurveTo(x + 13, base - 18, x + 10, base - 4);
    ctx.fill();
    ctx.fillStyle = "#ffd36a";
    ctx.beginPath();
    ctx.moveTo(x - 5, base - 4);
    ctx.quadraticCurveTo(x, base - 18 - flick * 0.4, x + 5, base - 4);
    ctx.fill();
  }

  drawScorpions(ctx, game, camX, t) {
    for (const s of game.world.scorpions) {
      const x = this.sx(s.x, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      const y = CAVE_FLOOR_Y;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s.dir, 1);
      ctx.fillStyle = "#c46a2a";
      ctx.beginPath();
      ctx.ellipse(0, -6, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e08a3a";
      ctx.beginPath();
      ctx.ellipse(8, -7, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // tail
      ctx.strokeStyle = "#a85420";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.quadraticCurveTo(-20, -16, -14, -24);
      ctx.quadraticCurveTo(-8, -28, -4, -22);
      ctx.stroke();
      ctx.fillStyle = "#f0c060";
      ctx.beginPath();
      ctx.arc(-3, -21, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // claws
      ctx.strokeStyle = "#c46a2a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(10, -6); ctx.lineTo(18, -10);
      ctx.moveTo(10, -4); ctx.lineTo(18, -2);
      ctx.stroke();
      // legs
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const wig = Math.sin(t * 12 + k) * 2;
        ctx.beginPath();
        ctx.moveTo(-4 + k * 5, -3);
        ctx.lineTo(-8 + k * 5, 0 + wig * 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawTreasures(ctx, game, camX, t) {
    for (const tr of game.world.treasures) {
      if (tr.taken) continue;
      const x = this.sx(tr.x, camX, 1);
      if (x < -40 || x > SCREEN_W + 40) continue;
      const base = tr.layer === "underground" ? CAVE_FLOOR_Y : GROUND_Y;
      const bob = Math.sin(t * 2.4 + tr.bob) * 4;
      const y = base - 18 + bob;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 28);
      glow.addColorStop(0, "rgba(255,240,180,0.35)");
      glow.addColorStop(1, "rgba(255,220,120,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 28, y - 28, 56, 56);
      this.treasureShape(ctx, tr.type, x, y, t);
      // shimmer
      const sh = (Math.sin(t * 5 + tr.bob) + 1) / 2;
      ctx.fillStyle = "rgba(255,255,255," + (0.35 + sh * 0.5) + ")";
      ctx.beginPath();
      ctx.arc(x + 6, y - 6, 1.6 + sh, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  treasureShape(ctx, type, x, y, t) {
    if (type === "gold" || type === "silver") {
      const c1 = type === "gold" ? "#ffe27a" : "#f4f7fb";
      const c2 = type === "gold" ? "#c8921a" : "#8e9aaa";
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(x - 16, y + 6);
      ctx.lineTo(x - 12, y - 6);
      ctx.lineTo(x + 14, y - 6);
      ctx.lineTo(x + 18, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 6);
      ctx.lineTo(x - 8, y - 12);
      ctx.lineTo(x + 18, y - 12);
      ctx.lineTo(x + 14, y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x - 6, y - 10, 10, 2);
    } else if (type === "bag") {
      ctx.fillStyle = "#b8894a";
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 12, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8a6230";
      ctx.fillRect(x - 6, y - 12, 12, 6);
      ctx.strokeStyle = "#e6c27a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 7);
      ctx.lineTo(x + 7, y - 7);
      ctx.stroke();
      ctx.fillStyle = "#ffe08a";
      ctx.font = "bold 11px Georgia";
      ctx.textAlign = "center";
      ctx.fillText("$", x, y + 6);
    } else if (type === "ring") {
      ctx.strokeStyle = "#f0d060";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y + 3, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#bff4ff";
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 6, y - 8);
      ctx.lineTo(x, y - 3);
      ctx.lineTo(x - 6, y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(x - 1, y - 11, 2, 3);
    } else if (type === "idol") {
      ctx.fillStyle = "#1fbf72";
      ctx.fillRect(x - 8, y - 6, 16, 16);
      ctx.beginPath();
      ctx.arc(x, y - 8, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#0e7a48";
      ctx.fillRect(x - 5, y - 10, 3, 3);
      ctx.fillRect(x + 2, y - 10, 3, 3);
      ctx.fillStyle = "#7dffc0";
      ctx.fillRect(x - 10, y + 8, 20, 4);
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(x - 2, y - 1, 4, 6);
    }
    void t;
  }

  drawPlayer(ctx, game, camX, t) {
    const p = game.player;
    if (game.state === "title") {
      // idle hero on title, standing in camp
      this.hero(ctx, this.sx(160, camX, 1), GROUND_Y, { facing: 1, mode: "ground", runPhase: 0, anim: t, vx: 0, layer: "surface", invuln: 0 }, t);
      return;
    }
    if (p.invuln > 0 && Math.floor(t * 14) % 2 === 0) return;
    const x = this.sx(p.x, camX, 1);
    this.hero(ctx, x, p.y, p, t);
  }

  hero(ctx, x, feet, p, t) {
    const facing = p.facing || 1;
    const mode = p.mode;
    const running = mode === "ground" && Math.abs(p.vx) > 20;
    const phase = p.runPhase || 0;
    ctx.save();
    ctx.translate(x, feet);
    ctx.scale(facing * 1.35, 1.35);

    // shadow
    if (mode !== "swing") {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    let legA = 0, legB = 0, armA = 0, armB = 0, bob = 0, lean = 0;
    if (running) {
      legA = Math.sin(phase) * 0.7;
      legB = Math.sin(phase + Math.PI) * 0.7;
      armA = Math.sin(phase + Math.PI) * 0.6;
      armB = Math.sin(phase) * 0.6;
      bob = Math.abs(Math.sin(phase)) * 2;
    } else if (mode === "air") {
      legA = -0.5; legB = 0.6; armA = -1.1; armB = -0.6; lean = 0.08;
    } else if (mode === "climb") {
      legA = Math.sin(phase) * 0.5; legB = Math.sin(phase + Math.PI) * 0.5;
      armA = -2.4 + Math.sin(phase) * 0.3; armB = -2.4 + Math.sin(phase + Math.PI) * 0.3;
    } else if (mode === "swing") {
      armA = -2.8; armB = -2.6; legA = 0.3; legB = -0.2;
    } else if (mode === "dead") {
      ctx.rotate(Math.sin(t * 10) * 0.2);
      legA = 0.8; legB = -0.6;
    } else if (mode === "sink") {
      armA = -1.4; armB = -1.2;
    }

    ctx.translate(0, -bob);
    ctx.rotate(lean);

    const hipY = -20;
    const shoulderY = -34;

    // scarf flowing behind
    ctx.fillStyle = "#d6453a";
    ctx.beginPath();
    ctx.moveTo(-2, shoulderY + 2);
    const flow = Math.sin(t * 8 + phase) * 4;
    ctx.quadraticCurveTo(-16, shoulderY + 2 + flow, -28 - Math.abs(p.vx || 0) * 0.02, shoulderY + 10 + flow);
    ctx.quadraticCurveTo(-14, shoulderY + 8, -2, shoulderY + 8);
    ctx.fill();

    // back limbs
    this.limb(ctx, -2, hipY, legB, 16, "#3c4a2a", 5);
    this.limb(ctx, -1, shoulderY + 4, armB + 0.2, 13, "#d7a06a", 4);

    // torso
    ctx.fillStyle = "#c9a24a";
    ctx.beginPath();
    ctx.roundRect(-7, shoulderY, 15, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#8a6a2a";
    ctx.fillRect(-7, hipY - 2, 15, 3);
    // belt buckle
    ctx.fillStyle = "#f0d27a";
    ctx.fillRect(-1, hipY - 2, 3, 3);

    // front leg
    this.limb(ctx, 2, hipY, legA, 16, "#4a5a32", 5.5);
    // boots
    // front arm
    this.limb(ctx, 3, shoulderY + 4, armA, 13, "#e0b07a", 4.2);

    // head
    ctx.fillStyle = "#e8b888";
    ctx.beginPath();
    ctx.arc(1, shoulderY - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    // eye
    ctx.fillStyle = "#2a1a10";
    ctx.beginPath();
    ctx.arc(4, shoulderY - 9, 1.2, 0, Math.PI * 2);
    ctx.fill();
    // hat
    ctx.fillStyle = "#c2a15a";
    ctx.beginPath();
    ctx.ellipse(1, shoulderY - 13, 13, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8b86a";
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY - 13);
    ctx.quadraticCurveTo(-5, shoulderY - 22, 1, shoulderY - 23);
    ctx.quadraticCurveTo(8, shoulderY - 22, 8, shoulderY - 13);
    ctx.fill();
    ctx.fillStyle = "#6b3e22";
    ctx.fillRect(-6, shoulderY - 15, 14, 2.4);

    ctx.restore();
  }

  limb(ctx, x, y, angle, len, color, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len * 0.55);
    ctx.lineTo(2, len);
    ctx.stroke();
    // boot / hand
    ctx.fillStyle = "#3a2618";
    ctx.beginPath();
    ctx.ellipse(4, len, 4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawParticles(ctx, game, camX) {
    for (const p of game.particles) {
      const x = this.sx(p.x, camX, 1);
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === "spark") {
        ctx.save();
        ctx.translate(x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.size, -0.8, p.size * 2, 1.6);
        ctx.fillRect(-0.8, -p.size, 1.6, p.size * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.font = "bold 18px Georgia, serif";
    ctx.textAlign = "center";
    for (const p of game.popups) {
      const x = this.sx(p.x, camX, 1);
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.strokeText(p.text, x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  drawForeground(ctx, camX, t) {
    // canopy across the top
    ctx.fillStyle = "#0e2a1a";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(SCREEN_W, 0);
    ctx.lineTo(SCREEN_W, 28);
    for (let x = SCREEN_W; x >= 0; x -= 30) {
      const wx = x + camX * 1.15;
      const y = 26 + Math.abs(Math.sin(wx * 0.02)) * 26 + (hash(Math.floor(wx / 30)) * 10);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // hanging foreground leaves
    for (let i = 0; i < 16; i++) {
      const x = this.sx(i * 170 + 30, camX, 1.15);
      if (x < -60 || x > SCREEN_W + 60) continue;
      ctx.fillStyle = i % 2 ? "#143d24" : "#1b4d2c";
      ctx.save();
      ctx.translate(x, 20);
      ctx.rotate(Math.sin(t * 0.6 + i) * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 28, 10, 30, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // bottom foreground foliage corners
    ctx.fillStyle = "#0c2416";
    ctx.beginPath();
    ctx.moveTo(0, SCREEN_H);
    ctx.quadraticCurveTo(30, SCREEN_H - 40, 70, SCREEN_H - 10);
    ctx.quadraticCurveTo(20, SCREEN_H - 6, 0, SCREEN_H);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(SCREEN_W, SCREEN_H);
    ctx.quadraticCurveTo(SCREEN_W - 40, SCREEN_H - 46, SCREEN_W - 90, SCREEN_H - 8);
    ctx.quadraticCurveTo(SCREEN_W - 20, SCREEN_H - 4, SCREEN_W, SCREEN_H);
    ctx.fill();
  }

  drawFireflies(ctx, camX, t, game) {
    for (const f of this.fireflies) {
      const x = this.sx(f.x + Math.sin(t * 0.4 + f.p) * 20, camX, 0.8);
      if (x < 0 || x > SCREEN_W) continue;
      const y = f.y + Math.sin(t * 0.8 + f.p) * 10;
      const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 3 + f.p));
      ctx.fillStyle = "rgba(255, 236, 150," + a * 0.8 + ")";
      ctx.beginPath();
      ctx.arc(x, y, f.s, 0, Math.PI * 2);
      ctx.fill();
    }
    // underground embers
    for (let i = 0; i < 18; i++) {
      const x = this.sx(i * 300 + 80, camX, 1);
      if (x < 0 || x > SCREEN_W) continue;
      const y = CAVE_CEIL_Y + 20 + ((t * 12 + i * 17) % 50);
      ctx.fillStyle = "rgba(255,160,60,0.45)";
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    void game;
  }

  drawHUD(ctx, game, t) {
    ctx.save();
    // top bar
    const bar = ctx.createLinearGradient(0, 0, 0, 46);
    bar.addColorStop(0, "rgba(8,16,12,0.72)");
    bar.addColorStop(1, "rgba(8,16,12,0)");
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, SCREEN_W, 50);

    ctx.fillStyle = "#ffe7a8";
    ctx.font = "bold 16px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText("SCORE  " + String(Math.max(0, Math.floor(game.score))).padStart(6, "0"), 18, 26);

    ctx.textAlign = "center";
    const mm = Math.floor(game.timeLeft / 60);
    const ss = Math.floor(game.timeLeft % 60);
    ctx.fillStyle = game.timeLeft < 60 ? "#ff8a6a" : "#fff4d0";
    ctx.fillText(String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0"), SCREEN_W / 2, 26);

    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe7a8";
    ctx.fillText("TREASURES  " + game.collected + " / " + game.totalTreasures, SCREEN_W - 110, 26);

    // lives
    ctx.textAlign = "left";
    ctx.font = "13px Georgia, serif";
    ctx.fillStyle = "#f2d9a0";
    ctx.fillText("LIVES", 18, 44);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < game.lives ? "#e25545" : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      const hx = 62 + i * 16;
      ctx.arc(hx, 40, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const si = Math.floor(wrapX(game.player.x) / SCREEN_W);
    ctx.textAlign = "right";
    ctx.fillStyle = "#f2d9a0";
    ctx.fillText("SCREEN " + (si + 1) + " / " + SCREEN_COUNT + "  ·  " + SCREENS[si].name, SCREEN_W - 110, 44);

    // progress map
    const mapW = 360, mapX = (SCREEN_W - mapW) / 2, mapY = 40;
    for (let i = 0; i < SCREEN_COUNT; i++) {
      const x = mapX + (i * mapW) / (SCREEN_COUNT - 1);
      const seen = game.discovered.has(i);
      ctx.fillStyle = seen ? "#e8c56a" : "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.arc(x, mapY, i === si ? 4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      const treasure = game.world.treasures.find((tr) => tr.screen === i);
      if (treasure && !treasure.taken && seen) {
        ctx.fillStyle = "#7dffc0";
        ctx.fillRect(x - 1.5, mapY - 8, 3, 3);
      }
    }
    // player marker
    const px = mapX + (si * mapW) / (SCREEN_COUNT - 1);
    ctx.fillStyle = "#ff6b4a";
    ctx.beginPath();
    ctx.moveTo(px, mapY + 5);
    ctx.lineTo(px - 3, mapY + 10);
    ctx.lineTo(px + 3, mapY + 10);
    ctx.fill();

    if (game.message) {
      ctx.globalAlpha = Math.min(1, game.message.life);
      ctx.font = "bold 18px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10,16,12,0.6)";
      const tw = ctx.measureText(game.message.text).width;
      ctx.fillRect(SCREEN_W / 2 - tw / 2 - 14, 70, tw + 28, 30);
      ctx.fillStyle = "#ffe7a8";
      ctx.fillText(game.message.text, SCREEN_W / 2, 91);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    void t;
  }
}
