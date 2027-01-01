// Entry point: canvas setup, input, UI overlays, main loop.
import { Game } from "./game.js";
import { Renderer } from "./renderer.js";
import { AudioEngine } from "./audio.js";
import { SCREEN_COUNT } from "./world.js";

const canvas = document.getElementById("game");
const audio = new AudioEngine();
const game = new Game(audio);
const renderer = new Renderer(canvas);

const input = {
  left: false, right: false, up: false, down: false, jumpPressed: false,
};
const held = { left: false, right: false, up: false, down: false };

const $ = (id) => document.getElementById(id);
const titleScreen = $("title");
const pauseScreen = $("pause");
const endScreen = $("end");
const muteBtn = $("mute");
const musicBtn = $("music");
const touch = $("touch");

function refreshMute() {
  muteBtn.textContent = audio.muted ? "🔇" : "🔊";
  muteBtn.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
  muteBtn.classList.toggle("off", audio.muted);
}
function refreshMusic() {
  musicBtn.classList.toggle("off", !audio.musicOn);
  musicBtn.textContent = audio.musicOn ? "♪" : "♪̸";
}

function showOverlays() {
  titleScreen.classList.toggle("hidden", game.state !== "title");
  pauseScreen.classList.toggle("hidden", game.state !== "pause");
  const ended = game.state === "victory" || game.state === "gameover";
  endScreen.classList.toggle("hidden", !ended);
  if (ended && game.endStats && endScreen.dataset.stamp !== String(game.endStats.score) + game.state) {
    const s = game.endStats;
    endScreen.dataset.stamp = String(s.score) + game.state;
    $("end-title").textContent = s.won ? "THE RELICS ARE FOUND!" : (s.cause === "time" ? "TIME'S UP" : "GAME OVER");
    $("end-sub").textContent = s.won ? "You recovered every treasure hidden in the jungle." : (s.cause === "time" ? "The jungle keeps its secrets... for now." : "The jungle claimed your last life.");
    $("end-score").textContent = s.score.toLocaleString();
    $("end-treasure").textContent = s.treasures + " / " + s.total;
    $("end-bonus").textContent = s.won ? "+" + s.timeBonus.toLocaleString() : "—";
    $("end-screens").textContent = s.screens + " / " + SCREEN_COUNT;
    $("end-high").textContent = s.highScore.toLocaleString();
    endScreen.classList.toggle("won", s.won);
  }
  if (!ended) endScreen.dataset.stamp = "";
  $("title-high").textContent = game.highScore.toLocaleString();
}

function startGame() {
  audio.unlock();
  audio.startMusic();
  game.start();
  endScreen.dataset.stamp = "";
  showOverlays();
}

function toggleMute() {
  audio.unlock();
  audio.toggleMute();
  refreshMute();
}

const keyMap = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", Space: "jump",
  ArrowDown: "down", KeyS: "down",
};

window.addEventListener("keydown", (e) => {
  const k = keyMap[e.code];
  if (k || ["KeyP", "Escape", "KeyR", "KeyM", "Enter"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  audio.unlock();
  if (e.code === "KeyM") { toggleMute(); return; }
  if (e.code === "KeyR") { if (game.state !== "title") startGame(); return; }
  if (e.code === "KeyP" || e.code === "Escape") { game.togglePause(); showOverlays(); return; }
  if ((e.code === "Enter" || e.code === "Space") && game.state === "title") { startGame(); return; }
  if ((e.code === "Enter" || e.code === "Space") && (game.state === "victory" || game.state === "gameover")) { startGame(); return; }
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") input.jumpPressed = true;
  if (k && k !== "jump") held[k] = true;
  if (k === "jump") held.up = true;
});

window.addEventListener("keyup", (e) => {
  const k = keyMap[e.code];
  if (k && k !== "jump") held[k] = false;
  if (k === "jump") held.up = false;
});

window.addEventListener("blur", () => {
  held.left = held.right = held.up = held.down = false;
  if (game.state === "play") { game.state = "pause"; showOverlays(); }
});

// touch controls
function bindTouch(el, on, off) {
  const start = (e) => { e.preventDefault(); audio.unlock(); el.classList.add("active"); on(); };
  const end = (e) => { e.preventDefault(); el.classList.remove("active"); off(); };
  el.addEventListener("pointerdown", start);
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("pointerleave", end);
}
const isTouch = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
if (isTouch) touch.classList.remove("hidden");
bindTouch($("t-left"), () => { held.left = true; }, () => { held.left = false; });
bindTouch($("t-right"), () => { held.right = true; }, () => { held.right = false; });
bindTouch($("t-down"), () => { held.down = true; }, () => { held.down = false; });
bindTouch($("t-up"), () => { held.up = true; }, () => { held.up = false; });
bindTouch($("t-jump"), () => { held.up = true; input.jumpPressed = true; }, () => { held.up = false; });
$("t-pause").addEventListener("click", () => { game.togglePause(); showOverlays(); });

$("start-btn").addEventListener("click", startGame);
$("resume-btn").addEventListener("click", () => { game.togglePause(); showOverlays(); });
$("restart-btn").addEventListener("click", startGame);
$("again-btn").addEventListener("click", startGame);
$("pause-quit").addEventListener("click", () => { game.state = "title"; showOverlays(); });
muteBtn.addEventListener("click", toggleMute);
musicBtn.addEventListener("click", () => {
  audio.unlock();
  audio.musicOn = !audio.musicOn;
  refreshMusic();
});

function resize() { renderer.resize(); }
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", resize);
resize();
refreshMute();
refreshMusic();
showOverlays();

let last = performance.now();
let overlayTick = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  input.jumpHeld = held.up;
  input.left = held.left;
  input.right = held.right;
  input.up = held.up;
  input.down = held.down;
  game.update(dt, input);
  input.jumpPressed = false;
  renderer.draw(game, game.time);
  overlayTick += dt;
  if (overlayTick > 0.2) { overlayTick = 0; showOverlays(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug/testing hook
window.__pitfall = { game, input: held, audio, startGame, renderer };
