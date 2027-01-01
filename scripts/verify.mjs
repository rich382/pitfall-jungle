import { validateWorld } from '../public/js/world.js';
import { Game } from '../public/js/game.js';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import worker from '../dist/worker.js';

let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

for (const f of readdirSync('public/js')) { execFileSync(process.execPath, ['--check', 'public/js/' + f]); }
execFileSync(process.execPath, ['--check', 'dist/worker.js']);
ok(true, 'node --check on all JS files and dist/worker.js');

const v = validateWorld();
ok(v.ok && v.screens === 24 && v.treasures >= 16, 'world: ' + JSON.stringify(v));

const g = new Game(null); g.start();
const dt = 1/60;
for (let i = 0; i < 600; i++) g.update(dt, { left: false, right: i % 90 < 40, up: false, down: false, jumpPressed: i % 45 === 0 });
ok(Number.isFinite(g.player.x) && g.player.x >= 0 && g.player.x < 960 * 24, 'player stays within looping world bounds: x=' + g.player.x.toFixed(1));

const res = await worker.fetch(new Request('https://example.com/'));
const body = await res.text();
ok(res.status === 200 && (res.headers.get('content-type') || '').includes('text/html'), 'worker / returns 200 HTML (' + res.headers.get('content-type') + ')');
ok(body.includes('PITFALL') && body.includes('<canvas id="game"') && body.includes('class Game'), 'worker HTML contains game markup and inlined engine');
ok(!body.includes('src="js/main.js"') && !body.includes('href="style.css"'), 'worker HTML has no external asset references');
const head = await worker.fetch(new Request('https://example.com/', { method: 'HEAD' }));
ok(head.status === 200, 'worker HEAD / returns 200');
const post = await worker.fetch(new Request('https://example.com/', { method: 'POST' }));
ok(post.status === 405, 'worker POST returns 405');
const deep = await worker.fetch(new Request('https://example.com/anything'));
ok(deep.status === 200, 'worker unknown path falls back to game');
process.exit(fail ? 1 : 0);
