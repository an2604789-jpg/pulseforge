// PULSEFORGE — a forge-themed twin-stick arena shooter built around risk.
// Core loop: kills and grazes feed the combo (up to x8); taking a hit halves
// it. Clear a wave, draft one of three OVERCLOCKS, and the multiplicative
// build carries into the next, harder wave. Every fifth wave: the Warden.
// Fairness first: enemies spawn harmless with telegraphs, lancers lock a
// visible dash line, shooters and the boss charge before firing.
// Identity: a molten anvil arena, a ship core that heats with the combo,
// and a reactive grid warped by explosions. WASD/arrows move, mouse aims,
// hold click (or J) fires, SPACE dashes, E / right-click bombs, P pauses,
// M mutes, ENTER starts. Screenshot scenes reuse the live update/render path.
//
// Module map: state.js owns G and deterministic helpers; run.js/waves.js own
// lifecycle and wave queues; combat.js/enemies.js/player.js/hazards.js/update.js
// own the simulation; arena-fx.js/sprites.js/render.js/hud.js/hud-screens.js
// draw it cleanly without circular dependencies; shots.js stages screenshot scenes.

import { W, H } from './config.js';
import { G, SHOT, rand, clamp, flash } from './state.js';
import { AudioEngine } from './audio.js';
import { onPrimaryAction, instantRestart, togglePause } from './run.js';
import { PILOT_ORDER, selectPilot } from './pilots.js';
import { chooseOverclock } from './combat.js';
import { spawnEnemy } from './enemies.js';
import { update } from './update.js';
import { render } from './render.js';
import { stageShot, initTitleDemo } from './shots.js';

G.canvas = document.getElementById('game');
G.ctx = G.canvas.getContext('2d');
G.audio = new AudioEngine();
if (SHOT) {
  // Screenshot mode: the canvas fills the viewport exactly, no page chrome.
  document.getElementById('hint').style.display = 'none';
  G.canvas.style.width = '960px';
  G.canvas.style.border = 'none';
  G.canvas.style.borderRadius = '0';
  G.canvas.style.boxShadow = 'none';
}

// ---- input ---------------------------------------------------------------
function canvasPos(e) {
  const r = G.canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
G.canvas.addEventListener('mousemove', (e) => { const p = canvasPos(e); G.mouse.x = p.x; G.mouse.y = p.y; });
G.canvas.addEventListener('mousedown', (e) => {
  if (G.state === 'playing' || G.state === 'paused') G.audio.ensure();
  if (e.button === 0 && G.state === 'title') {
    const p = canvasPos(e);
    for (let i = 0; i < PILOT_ORDER.length; i++) {
      const x = W / 2 + (i - 1) * 232 - 108;
      const y = 286;
      if (p.x >= x && p.x <= x + 216 && p.y >= y && p.y <= y + 120) {
        selectPilot(PILOT_ORDER[i]);
        return;
      }
    }
  }
  if (e.button === 0) {
    if (G.state === 'paused') { G.mouse.down = false; onPrimaryAction(); return; }
    G.mouse.down = true; onPrimaryAction();
  }
  if (e.button === 2 && G.state === 'playing') G.bombQueued = true;
  if (e.button === 0 && G.state === 'playing' && G.waveState === 'choice') { // click an overclock card
    const p = canvasPos(e);
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * 248 - 115;
      const y = H / 2 - 80;
      if (p.x >= x && p.x <= x + 230 && p.y >= y && p.y <= y + 126) { chooseOverclock(i); break; }
    }
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) G.mouse.down = false;
});
G.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (G.state === 'playing' || G.state === 'paused') G.audio.ensure();
  if (G.state === 'title' && ['1', '2', '3'].includes(k)) selectPilot(PILOT_ORDER[Number(k) - 1]);
  if (G.state === 'playing' && (k === ' ' || k === 'shift')) G.dashQueued = true;
  if (G.state === 'playing' && (k === 'e' || k === 'k')) G.bombQueued = true;
  if (G.state === 'playing' && (k === 'q' || k === 'f')) G.skillQueued = true;
  if ((G.state === 'gameover' || G.state === 'playing' || G.state === 'paused') && k === 'r') instantRestart();
  if (k === 'm') { G.audio.toggleMute(); flash(G.audio.muted ? 'SOUND OFF' : 'SOUND ON'); }
  if (k === 'p' || k === 'escape') togglePause();
  if (k === 'enter') onPrimaryAction();
  if (G.state === 'playing' && G.waveState === 'choice' && ['1', '2', '3'].includes(k)) chooseOverclock(Number(k) - 1);
  G.keys.add(k);
});
window.addEventListener('keyup', (e) => G.keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { G.keys.clear(); G.mouse.down = false; if (G.state === 'playing') { G.state = 'paused'; G.audio.suspend(); } });

// ---- main loop -----------------------------------------------------------------
initTitleDemo();
if (SHOT) stageShot(SHOT);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (G.hitStop > 0) { G.hitStop -= dt; dt *= 0.12; }
  if (G.state === 'playing') update(dt);
  else if (G.state === 'title') {
    update(dt); // attract mode: the real simulation, silent (no audio ctx yet)
    if (G.state !== 'title') G.state = 'title'; // the demo never ends the run
    if (G.lives < 0) { G.lives = 99; G.score = 0; G.combo = 0; G.comboTimer = 0; }
    if (G.player.dead) { G.player.dead = false; G.player.hp = G.player.maxHp; }
    if (G.enemies.length < 6) { // keep the demo skirmish populated
      const e = spawnEnemy(['chaser', 'dart', 'weaver', 'shooter'][Math.floor(rand(0, 4))]);
      e.spawnT = 0;
    }
  }
  render(now / 1000);
}
requestAnimationFrame(frame);
