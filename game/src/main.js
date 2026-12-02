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

import { W, H, PLAYER, WEAPONS, COMBO, ENEMIES, WAVE, ELITE, PICKUPS, COLORS, WAVE_HUES } from './config.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// Playfield bounds: HUD lives outside this rect, entities are clipped to it.
const ARENA = { x: 12, y: 86, w: W - 24, h: H - 128 };
const ARENA_B = ARENA.y + ARENA.h;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // title | play | boss | choice — staged scenes for screenshots
if (SHOT) {
  // Screenshot mode: the canvas fills the viewport exactly, no page chrome.
  document.getElementById('hint').style.display = 'none';
  canvas.style.width = '960px';
  canvas.style.border = 'none';
  canvas.style.borderRadius = '0';
  canvas.style.boxShadow = 'none';
}
const SEED = Number(params.get('seed') ?? 1) || 1;

// Deterministic RNG so staged screenshot scenes and replays are stable.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(SEED);
const rand = (lo, hi) => lo + rng() * (hi - lo);
const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

const audio = new AudioEngine();

// ---- input ---------------------------------------------------------------
const keys = new Set();
const mouse = { x: W / 2, y: H / 3, down: false };
let dashQueued = false;
let bombQueued = false;

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('mousemove', (e) => { const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('mousedown', (e) => {
  audio.ensure();
  if (e.button === 0) { mouse.down = true; onPrimaryAction(); }
  if (e.button === 2) bombQueued = true;
  if (e.button === 0 && waveState === 'choice') { // click an overclock card
    const p = canvasPos(e);
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * 248 - 115;
      const y = H / 2 - 80;
      if (p.x >= x && p.x <= x + 230 && p.y >= y && p.y <= y + 126) { chooseOverclock(i); break; }
    }
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.down = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  audio.ensure();
  if (k === ' ' || k === 'shift') dashQueued = true;
  if (k === 'e' || k === 'k') bombQueued = true;
  if (k === 'm') { audio.toggleMute(); flash(audio.muted ? 'SOUND OFF' : 'SOUND ON'); }
  if (k === 'p' || k === 'escape') togglePause();
  if (k === 'enter') onPrimaryAction();
  if (waveState === 'choice' && ['1', '2', '3'].includes(k)) chooseOverclock(Number(k) - 1);
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); mouse.down = false; if (state === 'playing') { state = 'paused'; audio.suspend(); } });

// ---- game state ------------------------------------------------------------
let state = 'title'; // title | playing | paused | gameover
let player, bullets, ebullets, enemies, particles, pickups, texts, rings, stars, arcs;
let score, hiScore, wave, lives, combo, comboTimer, kills, shotsFired, shotsHit, grazes;
let spawnQueue, spawnTimer, waveState, banner, bannerTimer, shake, hitStop, elapsed;
let bossRef, flashText, flashTimer, autopilot = false, grazeChargeCount = 0;
let runStats, choiceOptions = [], choiceT = 0;
let warps = [];

try { hiScore = Number(localStorage.getItem('pulseforge-hiscore') ?? 0) || 0; } catch { hiScore = 0; } // sandboxed iframes may deny storage

function makeStars() {
  stars = [];
  for (let i = 0; i < 130; i++) stars.push({ x: rand(0, W), y: rand(0, H), s: rand(0.6, 2.2), v: rand(8, 42), tw: rand(0, Math.PI * 2) });
}

function newPlayer() {
  return {
    x: W / 2, y: H * 0.72, vx: 0, vy: 0, angle: -Math.PI / 2,
    hp: PLAYER.maxHp + (runStats?.maxHpBonus ?? 0), maxHp: PLAYER.maxHp + (runStats?.maxHpBonus ?? 0),
    weapon: 1, bombs: PLAYER.startBombs,
    fireCd: 0, dashCd: 0, dashCdMax: PLAYER.dashCooldown, dashT: 0, invuln: 0, shield: false,
    magnetT: 0, thrust: 0, dead: false, respawnT: 0, trail: [],
  };
}

function resetGame() {
  autopilot = false; // screenshot staging re-enables it after reset
  rng = mulberry32(SHOT ? SEED + Math.floor(elapsed ?? 0) : (Math.random() * 2 ** 31) | 0);
  runStats = { damageMul: 1, speedMul: 1, dashCdMul: 1, maxHpBonus: 0, pierce: 0, trailBlaze: false, grazeCharge: false };
  grazeChargeCount = 0;
  choiceOptions = []; choiceT = 0;
  player = newPlayer();
  bullets = []; ebullets = []; enemies = []; particles = []; pickups = []; texts = []; rings = []; arcs = [];
  score = 0; wave = 0; lives = 3;
  combo = 0; comboTimer = 0; kills = 0; shotsFired = 0; shotsHit = 0; grazes = 0;
  spawnQueue = []; spawnTimer = 0; waveState = 'banner'; banner = ''; bannerTimer = 0;
  warps = [];
  shake = 0; hitStop = 0; elapsed = 0; bossRef = null;
  flashText = ''; flashTimer = 0;
  makeStars();
  nextWave();
}

function comboMultiplier() {
  let m = 1;
  for (let i = 0; i < COMBO.steps.length; i++) if (combo >= COMBO.steps[i]) m = i + 1;
  return m;
}

function addScore(base, x, y) {
  const pts = base * comboMultiplier();
  score += pts;
  if (x !== undefined) texts.push({ x, y, vy: -46, life: 0.9, max: 0.9, str: `+${pts}`, color: COLORS.gold, size: 15 });
  return pts;
}

function flash(str) { flashText = str; flashTimer = 1.4; }

function onPrimaryAction() {
  if (state === 'title' || state === 'gameover') {
    audio.ensure();
    audio.uiClick();
    resetGame();
    state = 'playing';
    audio.startMusic();
  } else if (state === 'paused') {
    state = 'playing';
    audio.resume();
  }
}

function togglePause() {
  if (state === 'playing') { state = 'paused'; audio.uiClick(); audio.suspend(); }
  else if (state === 'paused') { state = 'playing'; audio.resume(); audio.uiClick(); }
}

// ---- waves -----------------------------------------------------------------
function nextWave() {
  wave++;
  waveState = 'banner';
  bannerTimer = 1.6;
  spawnQueue = [];
  if (wave % WAVE.bossEvery === 0) {
    banner = `WAVE ${wave} — WARDEN INBOUND`;
    spawnQueue.push('boss');
    audio.bossAlarm();
  } else {
    banner = `WAVE ${wave}`;
    let budget = WAVE.baseBudget + WAVE.budgetPerWave * (wave - 1);
    const pool = Object.keys(WAVE.costs).filter((t) => WAVE.unlock[t] <= wave);
    while (budget >= 1) {
      const affordable = pool.filter((t) => WAVE.costs[t] <= budget);
      if (affordable.length === 0) break;
      const t = affordable[randInt(0, affordable.length - 1)];
      spawnQueue.push(t);
      budget -= WAVE.costs[t];
    }
    // Shuffle so tanky types do not always arrive last.
    for (let i = spawnQueue.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [spawnQueue[i], spawnQueue[j]] = [spawnQueue[j], spawnQueue[i]];
    }
  }
  spawnTimer = 0.4;
}

// ---- overclock choices (build-crafting between waves) ----------------------
const OVERCLOCKS = [
  { id: 'firepower', name: 'FIREPOWER', desc: '+25% bullet damage', apply() { runStats.damageMul *= 1.25; } },
  { id: 'thrusters', name: 'THRUSTERS', desc: '+8% speed, faster dash', apply() { runStats.speedMul *= 1.08; runStats.dashCdMul *= 0.85; } },
  { id: 'plating', name: 'PLATING', desc: '+20 max hull, repair 20', apply() { runStats.maxHpBonus += 20; player.maxHp += 20; player.hp = Math.min(player.maxHp, player.hp + 20); } },
  { id: 'arsenal', name: 'ARSENAL', desc: 'weapon up (or +250 pts)', apply() { if (player.weapon < 5) player.weapon++; else addScore(250, player.x, player.y - 24); } },
  { id: 'ordnance', name: 'ORDNANCE', desc: '+1 bomb, shield up', apply() { player.bombs = Math.min(PLAYER.maxBombs, player.bombs + 1); player.shield = true; } },
  // Mechanism cards: these change how the run plays, not just its numbers.
  { id: 'piercing', name: 'PIERCING ROUNDS', desc: 'bullets pierce +1 enemy', apply() { runStats.pierce += 1; } },
  { id: 'trailblaze', name: 'TRAIL BLAZE', desc: 'dash leaves burning trail', apply() { runStats.trailBlaze = true; } },
  { id: 'grazecharge', name: 'GRAZE CHARGE', desc: 'every 8 grazes: +1 bomb', apply() { runStats.grazeCharge = true; } },
];

function offerOverclock() {
  // One-time mechanism cards leave the pool once owned.
  const pool = OVERCLOCKS.filter((o) =>
    !(o.id === 'trailblaze' && runStats.trailBlaze) &&
    !(o.id === 'grazecharge' && runStats.grazeCharge));
  choiceOptions = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    choiceOptions.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
  }
  choiceT = 0;
  waveState = 'choice';
  ebullets = []; // drafting happens on a safe field
  flash('CHOOSE OVERCLOCK');
}

function chooseOverclock(i) {
  if (waveState !== 'choice' || !choiceOptions[i]) return;
  const pick = choiceOptions[i];
  pick.apply();
  flash(pick.name);
  audio.powerUp();
  ring(player.x, player.y, COLORS.gold, 90, 0.4);
  choiceOptions = [];
  nextWave();
}

function spawnEnemy(type) {
  const def = ENEMIES[type];
  // Spawn on a ring just inside the arena edges, away from the player.
  let x = 0, y = 0;
  for (let tries = 0; tries < 12; tries++) {
    const edge = randInt(0, 3);
    if (edge === 0) { x = rand(40, W - 40); y = ARENA.y + 18; }
    else if (edge === 1) { x = rand(40, W - 40); y = ARENA_B - 18; }
    else if (edge === 2) { x = ARENA.x + 34; y = rand(ARENA.y + 30, ARENA_B - 30); }
    else { x = ARENA.x + ARENA.w - 34; y = rand(ARENA.y + 30, ARENA_B - 30); }
    if (dist2(x, y, player.x, player.y) > 200 * 200) break;
  }
  const hpScale = 1 + (wave - 1) * 0.09;
  const elite = type !== 'boss' && type !== 'mini' && wave >= ELITE.fromWave && rng() < ELITE.chance;
  const e = {
    type, x, y, vx: 0, vy: 0, elite,
    hp: Math.round(def.hp * (type === 'boss' ? 1 + (wave / WAVE.bossEvery - 1) * 0.55 : hpScale) * (elite ? ELITE.hpMul : 1)),
    maxHp: 0, radius: def.radius * (elite ? ELITE.scale : 1), angle: rand(0, Math.PI * 2),
    spin: rand(-1.6, 1.6), t: rand(0, 10), fireCd: rand(1.2, 2.4),
    phase: 0, phaseT: 0, flash: 0, seed: rand(0, 100),
    spawnT: type === 'boss' ? 0.8 : 0.45, spawnMax: type === 'boss' ? 0.8 : 0.45, mode: 'chase', modeT: 0, dashA: 0,
  };
  e.maxHp = e.hp;
  enemies.push(e);
  burst(x, y, def.color, 10, 130, 0.35, 2.2);
  if (type === 'boss') bossRef = e;
  return e;
}

// ---- effects ---------------------------------------------------------------
function burst(x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.25, speed);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: rand(life * 0.4, life), max: life, color, size: rand(size * 0.5, size * 1.4),
      drag: 3.2,
    });
  }
}

function ring(x, y, color, maxR, life) {
  rings.push({ x, y, color, r: 6, maxR, life, max: life });
}

function explodeEnemy(e) {
  const def = ENEMIES[e.type];
  const big = e.type === 'tank' || e.type === 'boss';
  burst(e.x, e.y, def.color, big ? 46 : 16, big ? 320 : 220, big ? 0.8 : 0.5, big ? 3.4 : 2.4);
  burst(e.x, e.y, '#ffffff', big ? 14 : 5, 160, 0.3, 1.8);
  ring(e.x, e.y, def.color, big ? 120 : 52, 0.35);
  warps.push({ x: e.x, y: e.y, t: 0, amp: big ? 26 : 12 });
  shake = Math.min(14, shake + (big ? 7 : 2.2));
  if (big) hitStop = Math.max(hitStop, 0.045);
  audio.explosion(big);
}

// ---- pickups ---------------------------------------------------------------
function dropPickup(x, y, force = false) {
  if (!force && rng() > PICKUPS.dropChance) return;
  const total = Object.values(PICKUPS.weights).reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  let kind = 'star';
  for (const k of PICKUPS.kinds) { roll -= PICKUPS.weights[k]; if (roll <= 0) { kind = k; break; } }
  pickups.push({ x, y, vx: rand(-30, 30), vy: rand(-30, 30), kind, life: PICKUPS.life, t: rand(0, 6) });
}

function applyPickup(kind) {
  audio.pickup();
  if (kind === 'weapon') {
    if (player.weapon < 5) { player.weapon++; flash(`WEAPON LV ${player.weapon}`); audio.powerUp(); }
    else addScore(PICKUPS.starPoints, player.x, player.y - 24);
  } else if (kind === 'shield') { player.shield = true; flash('SHIELD UP'); }
  else if (kind === 'bomb') { player.bombs = Math.min(PLAYER.maxBombs, player.bombs + 1); flash('+1 BOMB'); }
  else if (kind === 'heal') { player.hp = Math.min(player.maxHp, player.hp + PICKUPS.healAmount); flash('HULL +30'); }
  else if (kind === 'magnet') { player.magnetT = PICKUPS.magnetTime; flash('MAGNET'); }
  else addScore(PICKUPS.starPoints, player.x, player.y - 24);
  burst(player.x, player.y, COLORS.gold, 10, 150, 0.4, 2);
}

// ---- combat ----------------------------------------------------------------
function fireBullets() {
  const w = WEAPONS[player.weapon];
  const base = player.angle;
  for (let i = 0; i < w.streams; i++) {
    const off = w.streams === 1 ? 0 : (i / (w.streams - 1) - 0.5) * 2 * w.spread;
    const a = base + off;
    const side = (i - (w.streams - 1) / 2) * 7;
    bullets.push({
      x: player.x + Math.cos(base) * 14 - Math.sin(base) * side,
      y: player.y + Math.sin(base) * 14 + Math.cos(base) * side,
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      life: 1.1, pierce: runStats.pierce, lastHit: null,
    });
    shotsFired++;
  }
  audio.shoot();
  particles.push({ x: player.x + Math.cos(base) * 18, y: player.y + Math.sin(base) * 18, vx: Math.cos(base) * 60, vy: Math.sin(base) * 60, life: 0.08, max: 0.08, color: '#dffcff', size: 4, drag: 0 });
}

function useBomb() {
  if (player.bombs <= 0 || player.dead) return;
  player.bombs--;
  audio.bomb();
  shake = 16;
  hitStop = 0.06;
  warps.push({ x: player.x, y: player.y, t: 0, amp: 44 });
  ring(player.x, player.y, '#ffffff', PLAYER.bombRadius, 0.45);
  ring(player.x, player.y, COLORS.player, PLAYER.bombRadius * 0.7, 0.35);
  burst(player.x, player.y, COLORS.player, 40, 420, 0.6, 3);
  for (const e of enemies) {
    if (dist2(e.x, e.y, player.x, player.y) < PLAYER.bombRadius * PLAYER.bombRadius) {
      damageEnemy(e, PLAYER.bombDamage);
    }
  }
  ebullets = ebullets.filter((b) => dist2(b.x, b.y, player.x, player.y) > PLAYER.bombRadius * PLAYER.bombRadius);
}

function damageEnemy(e, dmg, knockback = true) {
  e.hp -= dmg;
  e.flash = 0.08;
  if (knockback && e.type !== 'boss') { // knockback sells the hit
    const dx = e.x - player.x, dy = e.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx += (dx / d) * 55; e.vy += (dy / d) * 55;
  }
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    kills++;
    const prevMult = comboMultiplier();
    combo += COMBO.perKill;
    comboTimer = COMBO.window;
    const mult = comboMultiplier();
    if (mult > prevMult && mult >= 4) { flash(`COMBO x${mult}`); ring(player.x, player.y, COLORS.gold, 70, 0.35); }
    addScore(ENEMIES[e.type].score * (e.elite ? ELITE.scoreMul : 1), e.x, e.y);
    explodeEnemy(e);
    if (e.type === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const m = spawnEnemy('mini');
        m.x = e.x + rand(-14, 14); m.y = e.y + rand(-14, 14);
      }
    }
    if (e.type === 'boss') {
      bossRef = null;
      player.bombs = Math.min(PLAYER.maxBombs, player.bombs + 1);
      for (let i = 0; i < 3; i++) dropPickup(e.x + rand(-30, 30), e.y + rand(-30, 30), true);
      flash('WARDEN DOWN');
    } else {
      dropPickup(e.x, e.y, e.elite);
    }
  }
}

function hurtPlayer(dmg) {
  if (player.invuln > 0 || player.dashT > 0 || player.dead) return;
  if (player.shield) {
    player.shield = false;
    player.invuln = PLAYER.invulnAfterHit;
    ring(player.x, player.y, COLORS.player, 60, 0.3);
    audio.hit();
    flash('SHIELD DOWN');
    return;
  }
  player.hp -= dmg;
  player.invuln = PLAYER.invulnAfterHit;
  combo = Math.floor(combo / 2);
  shake = Math.min(16, shake + 6);
  burst(player.x, player.y, COLORS.player, 16, 240, 0.5, 2.6);
  audio.playerHit();
  if (player.hp <= 0) killPlayer();
}

function killPlayer() {
  burst(player.x, player.y, COLORS.player, 60, 380, 0.9, 3.2);
  burst(player.x, player.y, '#ffffff', 20, 200, 0.5, 2);
  ring(player.x, player.y, COLORS.player, 130, 0.5);
  audio.explosion(true);
  shake = 18;
  lives--;
  if (lives < 0) {
    state = 'gameover';
    audio.gameOver();
    audio.stopMusic();
    if (score > hiScore) { hiScore = score; try { localStorage.setItem('pulseforge-hiscore', String(hiScore)); } catch { /* storage unavailable */ } }
  } else {
    player.dead = true;
    player.respawnT = 1.1;
    flash(lives === 0 ? 'LAST SHIP' : `${lives + 1} SHIPS LEFT`);
  }
}

function respawnPlayer() {
  const keepWeapon = Math.max(1, player.weapon - 1);
  const bombs = player.bombs;
  player = newPlayer();
  player.weapon = keepWeapon;
  player.bombs = bombs;
  player.invuln = 2.2;
  ring(player.x, player.y, COLORS.player, 80, 0.4);
}

// ---- update ------------------------------------------------------------------
function updatePlayer(dt) {
  if (player.dead) {
    player.respawnT -= dt;
    if (player.respawnT <= 0) respawnPlayer();
    return;
  }
  let mx = 0, my = 0;
  if (autopilot) {
    const t = elapsed * 0.7;
    mx = Math.cos(t) * 0.8 + ((W / 2 - player.x) / W) * 1.6;
    my = Math.sin(t * 1.3) * 0.8 + ((H * 0.55 - player.y) / H) * 1.6;
    let best = bossRef && !bossRef.dead ? bossRef : null, bd = Infinity;
    if (!best) for (const e of enemies) { const d = dist2(e.x, e.y, player.x, player.y); if (d < bd) { bd = d; best = e; } }
    if (best) { mouse.x = best.x; mouse.y = best.y; }
    if (rng() < dt * 0.25) dashQueued = true;
  } else {
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
  }
  const len = Math.hypot(mx, my) || 1;
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

  player.dashCd = Math.max(0, player.dashCd - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  player.magnetT = Math.max(0, player.magnetT - dt);
  player.fireCd = Math.max(0, player.fireCd - dt);

  if (dashQueued) {
    dashQueued = false;
    if (player.dashCd <= 0 && player.dashT <= 0) {
      player.dashT = PLAYER.dashTime;
      player.dashCdMax = PLAYER.dashCooldown * runStats.dashCdMul;
      player.dashCd = player.dashCdMax;
      const dx = mx !== 0 || my !== 0 ? mx / len : Math.cos(player.angle);
      const dy = mx !== 0 || my !== 0 ? my / len : Math.sin(player.angle);
      player.vx = dx * PLAYER.dashSpeed;
      player.vy = dy * PLAYER.dashSpeed;
      audio.dash();
      burst(player.x, player.y, COLORS.player, 8, 120, 0.3, 2);
    }
  }
  if (bombQueued) { bombQueued = false; useBomb(); }

  if (player.dashT > 0) {
    player.dashT -= dt;
    particles.push({ x: player.x, y: player.y, vx: -player.vx * 0.12, vy: -player.vy * 0.12, life: 0.28, max: 0.28, color: COLORS.player, size: 5, drag: 1 });
  } else {
    player.vx += (mx / len) * PLAYER.accel * dt;
    player.vy += (my / len) * PLAYER.accel * dt;
    const damp = Math.exp(-PLAYER.friction * dt);
    player.vx *= damp; player.vy *= damp;
    const sp = Math.hypot(player.vx, player.vy);
    const cap = PLAYER.speed * runStats.speedMul;
    if (sp > cap) { player.vx *= cap / sp; player.vy *= cap / sp; }
  }
  player.x = clamp(player.x + player.vx * dt, ARENA.x + 14, ARENA.x + ARENA.w - 14);
  player.y = clamp(player.y + player.vy * dt, ARENA.y + 14, ARENA_B - 14);
  // Dash afterimages; with TRAIL BLAZE they burn enemies that cross them.
  if (player.dashT > 0) player.trail.push({ x: player.x, y: player.y, angle: player.angle, life: 0.45 });
  const burned = new Set(); // one burn tick per enemy per frame, no knockback
  for (const tp of player.trail) {
    tp.life -= dt;
    if (runStats.trailBlaze && tp.life > 0.15) {
      for (const e of enemies) {
        if (!e.dead && e.spawnT <= 0 && !burned.has(e) && dist2(tp.x, tp.y, e.x, e.y) < (e.radius + 16) ** 2) {
          burned.add(e);
          damageEnemy(e, 55 * dt, false);
        }
      }
    }
  }
  player.trail = player.trail.filter((tp) => tp.life > 0);
  player.thrust = Math.hypot(player.vx, player.vy) / PLAYER.speed;
  if (player.thrust > 0.25 && rng() < 0.6) {
    particles.push({
      x: player.x - Math.cos(player.angle) * 12, y: player.y - Math.sin(player.angle) * 12,
      vx: -player.vx * 0.25 + rand(-20, 20), vy: -player.vy * 0.25 + rand(-20, 20),
      life: 0.3, max: 0.3, color: '#ff9d4d', size: 2.4, drag: 2,
    });
  }

  const firing = autopilot || mouse.down || keys.has('j');
  if (firing && player.fireCd <= 0) {
    fireBullets();
    player.fireCd = 1 / WEAPONS[player.weapon].rate;
  }
}

function updateEnemy(e, dt) {
  const def = ENEMIES[e.type];
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);
  e.angle += e.spin * dt;
  if (e.spawnT > 0) { e.spawnT -= dt; return; } // telegraphed spawn-in: harmless until active
  const dx = player.x - e.x, dy = player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  let ax = 0, ay = 0;

  if (e.type === 'chaser' || e.type === 'splitter') {
    ax = ux * def.speed; ay = uy * def.speed;
  } else if (e.type === 'mini') { // jittery swarmlet
    const sway = Math.sin(e.t * 7 + e.seed) * 0.35;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'tank') { // slow anchor with periodic lunges
    const lunge = Math.sin(e.t * 0.9 + e.seed) > 0.72 ? 2.1 : 1;
    ax = ux * def.speed * lunge; ay = uy * def.speed * lunge;
  } else if (e.type === 'dart') {
    const sway = Math.sin(e.t * 5 + e.seed) * 0.55;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'weaver') {
    const sway = Math.sin(e.t * 3.1 + e.seed) * 0.95;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'lancer') {
    // Approach, lock a telegraphed line, then dash through it.
    e.modeT -= dt;
    if (e.mode === 'chase') {
      ax = ux * def.speed; ay = uy * def.speed;
      if (d < 330) { e.mode = 'windup'; e.modeT = 0.55; e.dashA = Math.atan2(dy, dx); }
    } else if (e.mode === 'windup') {
      ax = 0; ay = 0;
      if (e.modeT <= 0) { e.mode = 'dash'; e.modeT = 0.32; audio.dash(); }
    } else if (e.mode === 'dash') {
      ax = Math.cos(e.dashA) * 640; ay = Math.sin(e.dashA) * 640;
      if (e.modeT <= 0) { e.mode = 'recover'; e.modeT = 0.7; }
    } else if (e.modeT <= 0) e.mode = 'chase';
  } else if (e.type === 'shooter') {
    const want = 250;
    const radial = d > want + 30 ? 1 : d < want - 30 ? -0.7 : 0;
    const orbit = Math.sin(e.seed) > 0 ? 1 : -1;
    ax = (ux * radial - uy * orbit * 0.55) * def.speed;
    ay = (uy * radial + ux * orbit * 0.55) * def.speed;
    e.fireCd -= dt;
    if (e.fireCd <= 0 && !player.dead) {
      e.fireCd = rand(1.7, 2.6);
      const lead = 0.35;
      const tx = player.x + player.vx * lead, ty = player.y + player.vy * lead;
      const a = Math.atan2(ty - e.y, tx - e.x);
      ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 4, grazed: false });
      audio.enemyShoot();
    }
  } else if (e.type === 'boss') {
    e.phaseT += dt;
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.66 ? 0 : frac > 0.33 ? 1 : 2;
    if (phase !== e.phase) { e.phase = phase; e.phaseT = 0; ring(e.x, e.y, def.color, 160, 0.5); flash('WARDEN ENRAGED'); }
    const hoverY = 195;
    ax = Math.sin(e.t * 0.6) * def.speed * 1.6;
    ay = (hoverY - e.y) * 1.4 + (phase === 2 ? Math.sin(e.t * 1.7) * 40 : 0);
    e.fireCd -= dt;
    if (e.fireCd <= 0 && !player.dead) {
      e.fireCd = phase === 2 ? 1.15 : 1.6;
      const baseA = Math.atan2(dy, dx);
      if (phase === 0) { // even radial ring
        for (let i = 0; i < 10; i++) {
          const a = baseA + (i / 10) * Math.PI * 2;
          ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, life: 5, grazed: false });
        }
      } else if (phase === 1) { // rotating spiral
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + e.phaseT * 2.2;
          ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 5, grazed: false });
        }
      } else { // heavy slow ring plus fast aimed needles
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 - e.phaseT * 1.4;
          ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 5, grazed: false, kind: 'heavy' });
        }
        for (let i = -1; i <= 1; i++) {
          const a = baseA + i * 0.16;
          ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 4, grazed: false, kind: 'needle' });
        }
      }
      audio.enemyShoot();
    }
    e.summonT = (e.summonT ?? 6) - dt;
    if (phase >= 1 && e.summonT <= 0 && enemies.length < 10) {
      e.summonT = 6;
      spawnEnemy('chaser'); spawnEnemy('dart');
    }
  }

  // Soft separation so swarms do not stack into one blob.
  for (const o of enemies) {
    if (o === e || o.dead) continue;
    const dd = dist2(e.x, e.y, o.x, o.y);
    const min = (e.radius + o.radius + 4) ** 2;
    if (dd > 0.01 && dd < min) {
      ax += ((e.x - o.x) / Math.sqrt(dd)) * 220;
      ay += ((e.y - o.y) / Math.sqrt(dd)) * 220;
    }
  }

  e.vx += (ax - e.vx) * Math.min(1, dt * 3.2);
  e.vy += (ay - e.vy) * Math.min(1, dt * 3.2);
  e.x = clamp(e.x + e.vx * dt, ARENA.x + 10, ARENA.x + ARENA.w - 10);
  e.y = clamp(e.y + e.vy * dt, ARENA.y + 10, ARENA_B - 10);

  if (!player.dead && dist2(e.x, e.y, player.x, player.y) < (e.radius + PLAYER.radius) ** 2) {
    hurtPlayer(def.damage);
    damageEnemy(e, e.type === 'boss' || e.type === 'tank' ? 3 : 999);
  }
}

function update(dt) {
  elapsed += dt;
  audio.intensity = clamp(0.15 + wave * 0.06 + (bossRef ? 0.35 : 0) + enemies.length * 0.012, 0, 1);

  // The combo clock pauses while drafting or during the wave banner,
  // so reading overclock cards never breaks a chain by itself.
  if (comboTimer > 0 && waveState !== 'choice' && waveState !== 'banner') {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }

  if (waveState === 'banner') {
    bannerTimer -= dt;
    if (bannerTimer <= 0) waveState = 'spawning';
  } else if (waveState === 'spawning') {
    spawnTimer -= dt;
    if (spawnTimer <= 0 && spawnQueue.length > 0 && enemies.length < WAVE.maxAlive) {
      spawnEnemy(spawnQueue.shift());
      spawnTimer = WAVE.spawnInterval * rand(0.6, 1.2);
    }
    if (spawnQueue.length === 0) waveState = 'fighting';
  } else if (waveState === 'fighting' && enemies.length === 0) {
    addScore(WAVE.clearBonus + wave * 50, W / 2, H / 2 - 40);
    flash('WAVE CLEAR');
    audio.waveClear();
    offerOverclock();
  } else if (waveState === 'choice') {
    choiceT += dt;
    if (autopilot && choiceT > 0.8) chooseOverclock(0);
  }

  updatePlayer(dt);
  for (const e of enemies) if (!e.dead) updateEnemy(e, dt);
  enemies = enemies.filter((e) => !e.dead);

  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) continue;
    for (const e of enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (dist2(b.x, b.y, e.x, e.y) < (e.radius + 4) ** 2 && b.lastHit !== e) {
        if (b.pierce > 0) { b.pierce--; b.lastHit = e; } else b.life = 0;
        shotsHit++;
        damageEnemy(e, PLAYER.bulletDamage * runStats.damageMul);
        burst(b.x, b.y, ENEMIES[e.type].color, 3, 140, 0.2, 1.8);
        audio.hit();
        break;
      }
    }
  }
  bullets = bullets.filter((b) => b.life > 0 && b.x > ARENA.x - 6 && b.x < ARENA.x + ARENA.w + 6 && b.y > ARENA.y - 6 && b.y < ARENA_B + 6);

  for (const b of ebullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || player.dead) continue;
    const d2 = dist2(b.x, b.y, player.x, player.y);
    // Dashing or invulnerable: the bullet passes through and can still graze.
    if (d2 < (PLAYER.radius + 4) ** 2 && player.dashT <= 0 && player.invuln <= 0) {
      b.life = 0;
      hurtPlayer(10);
    } else if (!b.grazed && d2 < COMBO.grazeRadius ** 2) {
      b.grazed = true;
      grazes++;
      combo += 1;
      comboTimer = Math.max(comboTimer, 1.2);
      const dashing = player.dashT > 0;
      addScore(dashing ? COMBO.dashGrazePoints : COMBO.grazePoints, player.x, player.y - 26);
      if (dashing) texts.push({ x: player.x, y: player.y - 44, vy: -40, life: 0.8, max: 0.8, str: 'DASH GRAZE', color: COLORS.player, size: 13 });
      arcs.push({ x1: player.x, y1: player.y, x2: b.x, y2: b.y, life: 0.18 });
      if (runStats.grazeCharge && ++grazeChargeCount >= 8) { // GRAZE CHARGE overclock
        grazeChargeCount = 0;
        player.bombs = Math.min(PLAYER.maxBombs, player.bombs + 1);
        flash('BOMB +1');
      }
      audio.graze();
    }
  }
  ebullets = ebullets.filter((b) => b.life > 0 && b.x > ARENA.x - 6 && b.x < ARENA.x + ARENA.w + 6 && b.y > ARENA.y - 6 && b.y < ARENA_B + 6);

  for (const p of pickups) {
    p.t += dt; p.life -= dt;
    const d2 = dist2(p.x, p.y, player.x, player.y);
    const magnetR = player.magnetT > 0 ? 420 : PICKUPS.magnetRadius;
    if (!player.dead && d2 < magnetR ** 2) {
      const d = Math.sqrt(d2) || 1;
      p.vx += ((player.x - p.x) / d) * 900 * dt;
      p.vy += ((player.y - p.y) / d) * 900 * dt;
    }
    p.vx *= Math.exp(-2.2 * dt); p.vy *= Math.exp(-2.2 * dt);
    p.x = clamp(p.x + p.vx * dt, ARENA.x + 12, ARENA.x + ARENA.w - 12);
    p.y = clamp(p.y + p.vy * dt, ARENA.y + 12, ARENA_B - 12);
    if (!player.dead && d2 < (PICKUPS.radius + PLAYER.radius + 4) ** 2) {
      p.life = 0;
      applyPickup(p.kind);
    }
  }
  pickups = pickups.filter((p) => p.life > 0);

  for (const p of particles) {
    p.life -= dt;
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp; p.vy *= damp;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const w of warps) w.t += dt;
  warps = warps.filter((w) => w.t < 0.9);
  for (const a of arcs) a.life -= dt;
  arcs = arcs.filter((a) => a.life > 0);
  for (const r of rings) { r.life -= dt; r.r += (r.maxR - r.r) * Math.min(1, dt * 9); }
  rings = rings.filter((r) => r.life > 0);
  for (const t of texts) { t.life -= dt; t.y += t.vy * dt; }
  texts = texts.filter((t) => t.life > 0);
  for (const s of stars) { s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = rand(0, W); } }

  shake = Math.max(0, shake - dt * 46);
  flashTimer = Math.max(0, flashTimer - dt);
}

// ---- rendering ---------------------------------------------------------------
function drawBackground(t) {
  const hue = WAVE_HUES[(Math.max(1, wave) - 1) % WAVE_HUES.length];
  const g = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, 620);
  g.addColorStop(0, `hsl(${hue} 62% 13%)`);
  g.addColorStop(0.55, `hsl(${hue} 58% 8%)`);
  g.addColorStop(1, '#05060f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebula blobs drifting slowly.
  for (let i = 0; i < 3; i++) {
    const nx = W * (0.22 + 0.28 * i) + Math.sin(t * 0.07 + i * 2.1) * 40;
    const ny = H * (0.3 + 0.18 * i) + Math.cos(t * 0.05 + i) * 26;
    const ng = ctx.createRadialGradient(nx, ny, 4, nx, ny, 190);
    ng.addColorStop(0, `hsla(${(hue + i * 46) % 360} 85% 55% / 0.10)`);
    ng.addColorStop(1, 'transparent');
    ctx.fillStyle = ng;
    ctx.fillRect(nx - 190, ny - 190, 380, 380);
  }

  // Starfield.
  for (const s of stars) {
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + s.tw));
    ctx.fillStyle = `rgba(210,225,255,${a})`;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }

  // Forge anvil engraved under the grid; its glow rises with the combo.
  // Hidden during the draft so it never pokes out from behind the cards.
  if (waveState !== 'choice') {
  ctx.save();
  const heatGlow = state === 'playing' ? comboMultiplier() / 8 : 0.3;
  ctx.globalAlpha = (state === 'title' ? 0.16 : 0.07) + heatGlow * 0.06 + 0.015 * Math.sin(t * 1.4);
  ctx.fillStyle = '#ff9d4d';
  ctx.translate(W / 2, H / 2);
  anvilPath();
  ctx.fill();
  ctx.globalAlpha *= 2.2;
  ctx.strokeStyle = '#ff9d4d';
  ctx.lineWidth = 2;
  anvilPath();
  ctx.stroke();
  ctx.restore();
  }
  // Rising forge embers (deterministic drift from the starfield seeds).
  ctx.fillStyle = 'rgba(255,157,77,0.5)';
  for (const s of stars) {
    if (s.s < 1.7) continue;
    const ey = H - ((s.y + t * (14 + s.v)) % H);
    const ex = s.x + Math.sin(t * 0.8 + s.tw) * 8;
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + s.tw);
    ctx.fillRect(ex, ey, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Arena grid, pulsing with the music intensity. Explosion warps displace
  // the grid lines, so combat feedback is visible in the floor itself.
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  ctx.strokeStyle = `rgba(90,100,220,${0.10 * pulse + audio.intensity * 0.05})`;
  ctx.lineWidth = 1;
  const warpAt = (x, y) => {
    let dx = 0, dy = 0;
    for (const w of warps) {
      const ddx = x - w.x, ddy = y - w.y;
      const d = Math.hypot(ddx, ddy) || 1;
      const fall = Math.exp(-d / 150) * Math.sin(w.t * 14 - d * 0.04) * (1 - w.t / 0.9);
      dx += (ddx / d) * fall * w.amp;
      dy += (ddy / d) * fall * w.amp;
    }
    return [dx, dy];
  };
  const gx0 = state === 'title' ? 14 : ARENA.x;
  const gy0 = state === 'title' ? 14 : ARENA.y;
  const gx1 = state === 'title' ? W - 14 : ARENA.x + ARENA.w;
  const gy1 = state === 'title' ? H - 14 : ARENA_B;
  ctx.beginPath();
  for (let x = 40; x < W; x += 48) {
    for (let y = gy0; y <= gy1; y += 24) {
      const [dx, dy] = warpAt(x, y);
      if (y === gy0) ctx.moveTo(x + dx, y + dy); else ctx.lineTo(x + dx, y + dy);
    }
  }
  for (let y = gy0; y < gy1; y += 48) {
    for (let x = gx0; x <= gx1; x += 24) {
      const [dx, dy] = warpAt(x, y);
      if (x === gx0) ctx.moveTo(x + dx, y + dy); else ctx.lineTo(x + dx, y + dy);
    }
  }
  ctx.stroke();
  if (state !== 'title') { // the title screen uses the full frame
    ctx.strokeStyle = 'rgba(110,125,255,0.4)';
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  }

  // Forge-orange corner brackets frame the arena.
  ctx.strokeStyle = 'rgba(255,157,77,0.55)';
  ctx.lineWidth = 3;
  const corners = state === 'title'
    ? [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]
    : [[ARENA.x + 2, ARENA.y + 2, 1, 1], [ARENA.x + ARENA.w - 2, ARENA.y + 2, -1, 1], [ARENA.x + 2, ARENA_B - 2, 1, -1], [ARENA.x + ARENA.w - 2, ARENA_B - 2, -1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * 26, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * 26);
    ctx.stroke();
  }
}

// Shared anvil silhouette (arena engraving and game-over mark).
function anvilPath() {
  ctx.beginPath();
  ctx.moveTo(-132, -8); ctx.lineTo(-72, -28); ctx.lineTo(112, -28); ctx.lineTo(112, -6);
  ctx.lineTo(46, 8); ctx.lineTo(46, 34); ctx.lineTo(82, 34); ctx.lineTo(82, 54);
  ctx.lineTo(-82, 54); ctx.lineTo(-82, 34); ctx.lineTo(-46, 34); ctx.lineTo(-46, 8);
  ctx.lineTo(-96, 2);
  ctx.closePath();
}

function poly(x, y, r, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPlayer(t) {
  if (player.dead) return;
  if (player.invuln > 0 && player.dashT <= 0 && Math.floor(t * 14) % 2 === 0 && state === 'playing') {
    // blink while invulnerable (skip half the frames)
    if (player.invuln < 1.6) return;
  }
  // Dash afterimages trail behind the ship.
  for (const tp of player.trail) {
    ctx.save();
    ctx.translate(tp.x, tp.y);
    ctx.rotate(tp.angle);
    ctx.globalAlpha = clamp(tp.life / 0.45, 0, 1) * 0.4;
    ctx.fillStyle = runStats.trailBlaze ? '#ff9d4d' : COLORS.player;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-11, 11); ctx.lineTo(-6, 0); ctx.lineTo(-11, -11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  ctx.shadowColor = COLORS.player;
  ctx.shadowBlur = 16;
  // Flame
  const flame = 8 + player.thrust * 14 + Math.sin(t * 34) * 2.5;
  ctx.fillStyle = '#ff9d4d';
  ctx.beginPath();
  ctx.moveTo(-10, 4); ctx.lineTo(-10 - flame, 0); ctx.lineTo(-10, -4);
  ctx.closePath(); ctx.fill();
  // Hull: a wide hammerhead silhouette, readable in small screenshots.
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = 'rgba(3,10,24,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-11, 11); ctx.lineTo(-6, 0); ctx.lineTo(-11, -11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-5, 4.5); ctx.lineTo(-5, -4.5);
  ctx.closePath(); ctx.fill();
  // Molten forge core: heats from cyan to white-hot as the combo climbs.
  const heat = comboMultiplier();
  ctx.fillStyle = heat >= 7 ? '#ffffff' : heat >= 4 ? '#ffd24d' : heat >= 2 ? '#ff9d4d' : '#dffcff';
  ctx.shadowColor = '#ff9d4d';
  ctx.shadowBlur = 6 + heat * 1.6;
  ctx.beginPath();
  ctx.arc(1, 0, 4.2 + heat * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,157,77,0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(1, 0, 9.5, t * 2.4, t * 2.4 + Math.PI * 1.3);
  ctx.stroke();
  ctx.restore();
  if (player.shield) {
    ctx.strokeStyle = `rgba(93,242,255,${0.55 + 0.3 * Math.sin(t * 5)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 22 + Math.sin(t * 5) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (player.dashCd > 0 && state === 'playing') {
    ctx.strokeStyle = 'rgba(139,147,201,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 19, -Math.PI / 2, -Math.PI / 2 + (1 - player.dashCd / player.dashCdMax) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawEnemy(e, t) {
  const def = ENEMIES[e.type];
  if (e.spawnT > 0) { // spawn warning: shrinking ring, ghost body
    const k = clamp(1 - e.spawnT / (e.spawnMax || 0.45), 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.4 * k;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, Math.max(2, e.radius + 26 * (1 - k)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = def.color;
    poly(0, 0, e.radius * (0.5 + 0.5 * k), def.sides, e.angle);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (e.type === 'lancer' && e.mode === 'windup') { // locked dash line
    ctx.save();
    ctx.strokeStyle = 'rgba(255,225,77,0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.dashA) * 300, e.y + Math.sin(e.dashA) * 300);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  // Cheap glow: translucent under-shape instead of per-enemy shadowBlur
  // (shadowBlur on dozens of entities collapses the frame rate).
  ctx.shadowColor = def.color;
  ctx.shadowBlur = e.type === 'boss' ? 26 : e.elite ? 10 : 0;
  if (e.type !== 'boss') {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = def.color;
    poly(0, 0, e.radius * 1.3, def.sides, e.angle);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Hit flash whitens small enemies; the boss keeps its armor and only
  // gains a bright outline so its structure never washes out.
  ctx.fillStyle = e.flash > 0 && e.type !== 'boss' ? '#ffffff' : def.color;
  poly(0, 0, e.radius, def.sides, e.angle);
  ctx.fill();
  if (e.type === 'boss' && e.flash > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    poly(0, 0, e.radius, def.sides, e.angle);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(5,6,20,0.55)';
  poly(0, 0, e.radius * 0.58, def.sides, -e.angle * 0.7);
  ctx.fill();
  ctx.fillStyle = e.flash > 0 && e.type !== 'boss' ? def.color : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2.4, e.radius * 0.2), 0, Math.PI * 2);
  ctx.fill();
  if (e.type === 'boss') {
    // Layered armor: counter-rotating arc segments and turret nodes,
    // with a core that heats up as phases advance.
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const a0 = t * 0.9 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 9, a0, a0 + 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd7e6';
    for (let i = 0; i < 4; i++) {
      const a = -t * 0.6 + (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (e.radius + 2), Math.sin(a) * (e.radius + 2), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Forged wing petals and short cannon barrels break the polygon read.
    ctx.fillStyle = 'rgba(90,10,40,0.9)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * (e.radius + 6), -6);
      ctx.lineTo(s * (e.radius + 26), -18);
      ctx.lineTo(s * (e.radius + 30), 2);
      ctx.lineTo(s * (e.radius + 10), 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd7e6';
    for (const a of [0.5, 2.6, 3.6, 5.8]) {
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(e.radius + 4, -2.5, 14, 5);
      ctx.restore();
    }
    ctx.fillStyle = e.phase === 2 ? '#ffffff' : e.phase === 1 ? '#ffd24d' : '#ffd7e6';
    ctx.beginPath();
    ctx.arc(0, 0, 9 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    if (e.fireCd < 0.35) { // radial burst telegraph
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 18 + (0.35 - e.fireCd) * 60, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (e.type === 'splitter') { // crack line: it divides on death
    ctx.strokeStyle = 'rgba(5,6,20,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.5, -e.radius * 0.4);
    ctx.lineTo(0, 0);
    ctx.lineTo(e.radius * 0.45, e.radius * 0.5);
    ctx.stroke();
  } else if (e.type === 'shooter') { // targeting ring
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.type === 'lancer') { // forward spike along the dash axis
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(e.radius * 0.9, 0);
    ctx.lineTo(e.radius * 0.2, -3.5);
    ctx.lineTo(e.radius * 0.2, 3.5);
    ctx.closePath(); ctx.fill();
  }
  if (e.type === 'shooter' && e.fireCd < 0.3) { // charge glow before firing
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3 + (0.3 - e.fireCd) * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.elite) { // gold crown marks elite variants
    ctx.fillStyle = COLORS.gold;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 7 - 3, -e.radius - 4);
      ctx.lineTo(i * 7, -e.radius - 11);
      ctx.lineTo(i * 7 + 3, -e.radius - 4);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  if ((e.type === 'tank' || e.elite) && e.hp < e.maxHp) { // boss HP lives in the top bar only
    const w = e.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 20, w, 5);
    ctx.fillStyle = def.color;
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 20, w * clamp(e.hp / e.maxHp, 0, 1), 5);
  }
}

const PICKUP_STYLE = {
  weapon: ['W', '#5df2ff'], shield: ['S', '#7dffb0'], bomb: ['B', '#ff5d8f'],
  heal: ['+', '#8dff6e'], magnet: ['M', '#c44dff'], star: ['★', '#ffd94d'],
};

function drawPickup(p, t) {
  const [glyph, color] = PICKUP_STYLE[p.kind];
  const bob = Math.sin(p.t * 4) * 2.5;
  const blink = p.life < 2.5 && Math.floor(t * 8) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  poly(0, 0, PICKUPS.radius, 4, Math.PI / 4 + Math.sin(p.t * 2) * 0.15);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
}

function drawWorld(t) {
  drawBackground(t);
  // Entities never paint over the HUD: clip everything to the arena.
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.clip();
  for (const p of pickups) drawPickup(p, t);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // No shadowBlur in entity loops: glow comes from translucent under-draws.
  ctx.shadowBlur = 0;
  for (const b of bullets) {
    ctx.strokeStyle = 'rgba(93,242,255,0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = COLORS.bullet;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const b of ebullets) {
    if (b.kind === 'needle') { // fast aimed shot: elongated gold dart
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,51,85,0.3)';
      ctx.fillRect(-13, -3.4, 26, 6.8);
      ctx.fillStyle = '#ff3355';
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-9, 3); ctx.lineTo(-9, -3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -1, 12, 2);
      ctx.restore();
    } else if (b.kind === 'heavy') { // slow phase-3 ring: big violet orb
      ctx.fillStyle = 'rgba(196,77,255,0.25)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c44dff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3d9ff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else { // standard orb
      ctx.fillStyle = 'rgba(255,93,143,0.22)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.enemyBullet;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd7e6';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const p of particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const r of rings) {
    const a = clamp(r.life / r.max, 0, 1);
    ctx.globalAlpha = a * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(0.1, r.r), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  for (const e of enemies) drawEnemy(e, t);
  drawPlayer(t);
  // Graze arcs: a short electric snap from ship to the bullet it shaved.
  for (const a of arcs) {
    ctx.globalAlpha = clamp(a.life / 0.18, 0, 1);
    ctx.strokeStyle = '#9ff8ff';
    ctx.lineWidth = 1.6;
    const mx = (a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 10;
    const my = (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 10;
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1); ctx.lineTo(mx, my); ctx.lineTo(a.x2, a.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.textAlign = 'center';
  for (const tx of texts) {
    ctx.globalAlpha = clamp(tx.life / tx.max, 0, 1);
    ctx.fillStyle = tx.color;
    ctx.font = `bold ${tx.size}px system-ui, sans-serif`;
    ctx.fillText(tx.str, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;
}

// Only earned, non-default build parts are worth printing (shared by HUDs).
function formatBuildTags() {
  const tags = [];
  if (runStats.damageMul > 1) tags.push(`DMG x${runStats.damageMul.toFixed(2)}`);
  if (runStats.speedMul > 1) tags.push(`SPD x${runStats.speedMul.toFixed(2)}`);
  if (runStats.dashCdMul < 1) tags.push(`DASH x${runStats.dashCdMul.toFixed(2)}`);
  if (runStats.maxHpBonus > 0) tags.push(`HULL +${runStats.maxHpBonus}`);
  if (runStats.pierce > 0) tags.push(`PIERCE ${runStats.pierce}`);
  if (runStats.trailBlaze) tags.push('TRAIL BLAZE');
  if (runStats.grazeCharge) tags.push('GRAZE→BOMB');
  return tags;
}

function drawHUD(t) {
  ctx.textBaseline = 'alphabetic';
  // Score, top center-left; hi-score top right; wave top center.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SCORE', 20, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(String(score).padStart(6, '0'), 20, 44);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('WAVE', W / 2, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(String(wave), W / 2, 44);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HI-SCORE', W - 20, 22);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(String(Math.max(hiScore, score)).padStart(6, '0'), W - 20, 44);

  // Combo meter under the score.
  const mult = comboMultiplier();
  if (combo > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult}`, 20, 59);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(20, 64, 110, 5);
    ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.player;
    ctx.fillRect(20, 64, 110 * clamp(comboTimer / COMBO.window, 0, 1), 5);
  }
  // Compact build readout: the draft stays visible during combat.
  {
    const tags = formatBuildTags();
    if (tags.length > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,217,77,0.75)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(tags.join(' · '), 20, 80);
    }
  }

  // Boss bar.
  if (bossRef && !bossRef.dead) {
    const bw = 420;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd7e6';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('THE WARDEN', W / 2, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(W / 2 - bw / 2, 66, bw, 9);
    ctx.fillStyle = ENEMIES.boss.color;
    ctx.fillRect(W / 2 - bw / 2, 66, bw * clamp(bossRef.hp / bossRef.maxHp, 0, 1), 9);
    ctx.strokeStyle = 'rgba(255,215,230,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 - bw / 2, 66, bw, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const f of [1 / 3, 2 / 3]) ctx.fillRect(W / 2 - bw / 2 + bw * f, 66, 1.5, 9);
  }

  // Hull bar, bottom center.
  const hw = 240;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(W / 2 - hw / 2, H - 22, hw, 9);
  const hpFrac = clamp(player.hp / player.maxHp, 0, 1);
  ctx.fillStyle = hpFrac > 0.3 ? COLORS.player : '#ff4d6d';
  ctx.fillRect(W / 2 - hw / 2, H - 22, hw * hpFrac, 9);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('HULL', W / 2, H - 26);

  // Lives (ship icons), bottom-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('LIVES', 20, H - 26);
  for (let i = 0; i < Math.max(0, lives); i++) {
    ctx.save();
    ctx.translate(28 + i * 24, H - 14);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(-6, 5.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, -5.5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Bombs + weapon level + credit, bottom-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(`WEAPON LV ${player.weapon}   BOMBS`, W - 20, H - 26);
  for (let i = 0; i < player.bombs; i++) {
    ctx.fillStyle = COLORS.enemyBullet;
    ctx.beginPath();
    ctx.arc(W - 26 - i * 18, H - 14, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CREDIT 01', W - 20, 68);

  if (waveState === 'banner' && state === 'playing') {
    const a = clamp(bannerTimer / 0.4, 0, 1) * clamp((1.6 - bannerTimer) / 0.3 + 0.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 18;
    ctx.fillText(banner, W / 2, H / 2 - 30);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  if (flashTimer > 0) {
    ctx.globalAlpha = clamp(flashTimer / 0.5, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(flashText, W / 2, 108);
    ctx.globalAlpha = 1;
  }

  // Low-hull warning vignette.
  if (hpFrac < 0.3 && state === 'playing' && !player.dead) {
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
    vg.addColorStop(0, 'transparent');
    vg.addColorStop(1, `rgba(255,45,90,${0.16 + 0.1 * Math.sin(t * 6)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  // Overclock choice cards between waves.
  if (waveState === 'choice' && state === 'playing') {
    // Dim the field so the draft reads as a decision screen.
    ctx.fillStyle = 'rgba(4,5,16,0.72)';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('CHOOSE OVERCLOCK', W / 2, H / 2 - 104);
    const CARD_STYLE = {
      firepower: '#5df2ff', thrusters: '#ff9d4d', plating: '#7dffb0', arsenal: '#ffd94d',
      ordnance: '#ff5d8f', piercing: '#5df2ff', trailblaze: '#ff9d4d', grazecharge: '#c44dff',
    };
    choiceOptions.forEach((opt, i) => {
      const cw = 230, ch = 126;
      const x = W / 2 + (i - 1) * (cw + 18) - cw / 2;
      const y = H / 2 - 80;
      const accent = CARD_STYLE[opt.id] ?? COLORS.gold;
      ctx.fillStyle = 'rgba(10,14,40,0.95)';
      ctx.fillRect(x, y, cw, ch);
      if (i === 1) { // center card carries the focus glow
        ctx.strokeStyle = 'rgba(255,217,77,0.35)';
        ctx.lineWidth = 6;
        ctx.strokeRect(x - 3, y - 3, cw + 6, ch + 6);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, cw, 5);
      // Vector icon per card.
      ctx.save();
      ctx.translate(x + cw / 2, y + 34);
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.lineWidth = 2.4;
      if (opt.id === 'piercing') {
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(8, -6); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(-4, 0, 6, 0, Math.PI * 2); ctx.stroke();
      } else if (opt.id === 'trailblaze') {
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.quadraticCurveTo(11, 0, 5, 10); ctx.quadraticCurveTo(2, 13, 0, 9);
        ctx.quadraticCurveTo(-2, 13, -5, 10); ctx.quadraticCurveTo(-11, 0, 0, -13); ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.moveTo(0, -4); ctx.quadraticCurveTo(5, 3, 2, 9); ctx.quadraticCurveTo(0, 11, -2, 9);
        ctx.quadraticCurveTo(-5, 3, 0, -4); ctx.fill();
      } else if (opt.id === 'grazecharge') {
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      } else if (opt.id === 'firepower') {
        ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(0, -12); ctx.lineTo(12, 8); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
      } else if (opt.id === 'thrusters') {
        ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(6, -6); ctx.moveTo(-14, 2); ctx.lineTo(12, 2); ctx.moveTo(-14, 10); ctx.lineTo(6, 10); ctx.stroke();
      } else if (opt.id === 'plating') {
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(11, -6); ctx.lineTo(11, 4); ctx.quadraticCurveTo(11, 11, 0, 13); ctx.quadraticCurveTo(-11, 11, -11, 4); ctx.lineTo(-11, -6); ctx.closePath(); ctx.stroke();
      } else if (opt.id === 'arsenal') {
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 14); ctx.moveTo(-14, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(14, 0); ctx.stroke();
      } else { // ordnance
        ctx.beginPath(); ctx.arc(0, 2, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, -13); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = accent;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`[${i + 1}]`, x + cw / 2, y + 66);
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(opt.name, x + cw / 2, y + 90);
      ctx.fillStyle = COLORS.dim;
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(opt.desc, x + cw / 2, y + 112);
    });
    ctx.fillStyle = COLORS.dim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Click a card or press 1 / 2 / 3', W / 2, H / 2 + 74);
    const build = formatBuildTags();
    if (build.length > 0) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`BUILD  ${build.join(' · ')}`, W / 2, H / 2 + 100);
    }
  }

}

function drawTitle(t) {
  // Real attract mode: the live simulation runs dimmed behind the wordmark.
  drawWorld(t);
  ctx.fillStyle = 'rgba(4,5,16,0.52)';
  ctx.fillRect(0, 0, W, H);
  // Vignette keeps the wordmark the brightest thing on screen.
  const vg = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 620);
  vg.addColorStop(0, 'rgba(3,4,14,0)');
  vg.addColorStop(1, 'rgba(3,4,14,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  // Two-tone wordmark: cyan PULSE, molten FORGE, centered by measured width.
  ctx.font = 'bold 74px system-ui, sans-serif';
  const wPulse = ctx.measureText('PULSE').width;
  const wForge = ctx.measureText('FORGE').width;
  const x0 = W / 2 - (wPulse + wForge) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.player;
  ctx.shadowColor = COLORS.player;
  ctx.shadowBlur = 26;
  ctx.fillText('PULSE', x0, 210);
  const fg = ctx.createLinearGradient(x0 + wPulse, 0, x0 + wPulse + wForge, 0);
  fg.addColorStop(0, '#ff9d4d');
  fg.addColorStop(0.6, '#ffd24d');
  fg.addColorStop(1, '#ffffff');
  ctx.fillStyle = fg;
  ctx.shadowColor = '#ff9d4d';
  ctx.fillText('FORGE', x0 + wPulse, 210);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  // Molten seam under the wordmark.
  const seam = ctx.createLinearGradient(x0, 0, x0 + wPulse + wForge, 0);
  seam.addColorStop(0, COLORS.player);
  seam.addColorStop(1, '#ff9d4d');
  ctx.fillStyle = seam;
  ctx.fillRect(x0, 226, wPulse + wForge, 5);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Chain kills. Graze the fire. Break the Warden.', W / 2, 258);

  ctx.fillStyle = 'rgba(159,216,255,0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('COMBO x8 · GRAZE · OVERCLOCK · WARDEN EVERY 5TH WAVE', W / 2, 408);
  // Keycap control bar along the bottom.
  const caps = [['WASD', 'move'], ['MOUSE', 'aim + fire'], ['SPACE', 'dash'], ['E', 'nova bomb'], ['1·2·3', 'overclock']];
  ctx.font = 'bold 12px system-ui, sans-serif';
  const widths = caps.map(([k]) => ctx.measureText(k).width + 18);
  const totalW = widths.reduce((a, b) => a + b, 0) + (caps.length - 1) * 54;
  let cx = W / 2 - totalW / 2;
  caps.forEach(([k, label], i) => {
    ctx.fillStyle = 'rgba(20,26,64,0.9)';
    ctx.strokeStyle = 'rgba(139,147,201,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx, 452, widths[i], 26, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(k, cx + widths[i] / 2, 469);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(label, cx + widths[i] / 2, 492);
    ctx.font = 'bold 12px system-ui, sans-serif';
    cx += widths[i] + 54;
  });

  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 3.2);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,217,77,0.12)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 190, 512, 380, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('PRESS ENTER OR CLICK TO START', W / 2, 540);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`HI-SCORE ${String(hiScore).padStart(6, '0')}`, W / 2, 580);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CREDIT 01', W - 20, 34);
}

function drawGameOver(t) {
  drawWorld(t);
  ctx.fillStyle = 'rgba(4,5,16,0.68)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  // Small anvil mark ties the final screen to the arena brand.
  ctx.save();
  ctx.translate(W / 2, 128);
  ctx.scale(0.42, 0.42);
  ctx.fillStyle = '#ff9d4d';
  anvilPath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.shadowColor = '#ff4d6d';
  ctx.shadowBlur = 20;
  ctx.fillText('GAME OVER', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, 262);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(score).padStart(6, '0'), W / 2, 314);
  const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`WAVE ${wave}   ·   KILLS ${kills}   ·   GRAZES ${grazes}   ·   ACCURACY ${acc}%`, W / 2, 352);
  if (score >= hiScore && score > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('NEW HI-SCORE!', W / 2, 386);
  }
  if (Math.floor(t * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY AGAIN', W / 2, 470);
  }
}

function render(t) {
  ctx.save();
  if (shake > 0) ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
  if (state === 'title') drawTitle(t);
  else if (state === 'gameover') drawGameOver(t);
  else {
    drawWorld(t);
    drawHUD(t);
    if (state === 'paused') {
      ctx.fillStyle = 'rgba(4,5,16,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('PAUSED', W / 2, H / 2 - 10);
      ctx.fillStyle = COLORS.dim;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('P / ESC / click to resume', W / 2, H / 2 + 26);
    }
  }
  ctx.restore();
}

// ---- screenshot staging --------------------------------------------------------
function stageShot(kind) {
  resetGame();
  autopilot = true;
  if (kind === 'title') {
    initTitleDemo(); // the same attract skirmish a real player sees
    hiScore = 68930;
    return;
  }
  state = 'playing';
  waveState = 'fighting';
  if (kind === 'play') {
    wave = 6;
    score = 54200; combo = 54; comboTimer = 2.6; kills = 88;
    runStats.damageMul = 1.56; runStats.pierce = 1; runStats.trailBlaze = true;
    player.x = W / 2; player.y = H * 0.62;
    player.weapon = 5; player.hp = 82; player.bombs = 3; lives = 2;
    const ringTypes = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'chaser', 'lancer', 'dart', 'weaver', 'chaser', 'splitter', 'dart', 'shooter', 'chaser', 'weaver', 'lancer', 'dart', 'chaser'];
    ringTypes.forEach((type, i) => {
      const e = spawnEnemy(type);
      const a = (i / ringTypes.length) * Math.PI * 2;
      const r = 300 + (i % 3) * 55;
      e.x = clamp(player.x + Math.cos(a) * r, 45, W - 45);
      e.y = clamp(player.y + Math.sin(a) * r * 0.7, 80, ARENA_B - 40);
      e.spawnT = 0;
    });
    const tank = spawnEnemy('tank'); tank.x = 170; tank.y = 150; tank.spawnT = 0;
    const elite = spawnEnemy('weaver'); elite.x = 790; elite.y = 170; elite.spawnT = 0;
    if (!elite.elite) { elite.elite = true; elite.hp *= 3; elite.maxHp = elite.hp; elite.radius *= 1.28; }
    spawnQueue = ['chaser', 'dart', 'weaver', 'chaser'];
    waveState = 'spawning';
    pickups.push({ x: 270, y: 280, vx: 0, vy: 0, kind: 'weapon', life: 9, t: 1 });
    pickups.push({ x: 660, y: 310, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
  } else if (kind === 'boss') {
    wave = 5;
    score = 47200; combo = 34; comboTimer = 2.7; kills = 96;
    runStats.damageMul = 1.56; runStats.pierce = 1; runStats.trailBlaze = true;
    player.weapon = 4; player.hp = 64; player.bombs = 2; lives = 1; player.shield = true;
    player.dashT = 0.12; player.vx = 420; player.vy = -260;
    const boss = spawnEnemy('boss');
    boss.x = W / 2; boss.y = 185; boss.hp = Math.round(boss.maxHp * 0.28); boss.phase = 2; boss.fireCd = 0.05;
    const eliteChaser = spawnEnemy('chaser');
    if (!eliteChaser.elite) { eliteChaser.elite = true; eliteChaser.hp *= 3; eliteChaser.maxHp = eliteChaser.hp; eliteChaser.radius *= 1.28; }
    spawnEnemy('dart'); spawnEnemy('shooter'); spawnEnemy('lancer');
  } else if (kind === 'choice') {
    // The overclock draft: three mechanism cards over a quiet field.
    wave = 4;
    score = 27400; combo = 38; comboTimer = 2.4; kills = 61;
    player.x = W / 2; player.y = H * 0.78;
    player.weapon = 4; player.hp = 88; player.bombs = 3; lives = 2;
    runStats.damageMul = 1.25; runStats.pierce = 1;
    choiceOptions = OVERCLOCKS.filter((o) => ['piercing', 'trailblaze', 'grazecharge'].includes(o.id));
    choiceT = 0.3;
    waveState = 'choice';
    // Real drafts happen on a cleared field: only fading rings and loot remain.
    ring(240, 200, COLORS.gold, 90, 0.8);
    ring(720, 220, COLORS.player, 70, 0.8);
    burst(240, 200, COLORS.gold, 14, 200, 0.7, 2.4);
    burst(720, 220, COLORS.player, 12, 180, 0.7, 2.2);
    pickups.push({ x: 180, y: 470, vx: 0, vy: 0, kind: 'heal', life: 9, t: 1 });
    pickups.push({ x: 790, y: 460, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
    autopilot = false; // hold the draft open for the shot
    return;
  }
  // Pre-roll the live simulation so the first frame is already mid-action.
  const preRoll = kind === 'boss' ? 110 : 90;
  for (let i = 0; i < preRoll; i++) update(1 / 60);
  if (kind === 'play') {
    combo = 54; comboTimer = 2.6;
    player.x = W / 2; player.y = H * 0.58;
    player.vx = 300; player.vy = -180;
    player.dashT = 0.14;
    // One lancer caught mid-windup, aimed at the ship's final position.
    const lancer = enemies.find((e) => e.type === 'lancer' && !e.dead);
    if (lancer) {
      lancer.x = player.x - 230; lancer.y = player.y - 120;
      lancer.mode = 'windup'; lancer.modeT = 0.5;
      lancer.dashA = Math.atan2(player.y - lancer.y, player.x - lancer.x);
    }
    // Real graze: live-speed bullets crossing the graze ring while dashing,
    // staggered so each popup lands on its own spot.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      ebullets.push({
        x: player.x + Math.cos(a) * 30, y: player.y + Math.sin(a) * 30,
        vx: -Math.sin(a) * 230, vy: Math.cos(a) * 230, life: 3, grazed: false,
      });
      update(1 / 60);
      update(1 / 60);
    }
    const seen = new Set();
    texts = texts.filter((tx) => {
      if (dist2(tx.x, tx.y, 300, 300) <= 60 * 60) return false;
      const key = tx.str;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (kind === 'boss') {
    player.x = W / 2; player.y = 470; player.vx = 0; player.vy = 0; player.shield = true;
    // Two more real volleys so the barrage reads at full density.
    if (bossRef) { bossRef.fireCd = 0; for (let i = 0; i < 36; i++) update(1 / 60); bossRef.fireCd = 0; for (let i = 0; i < 14; i++) update(1 / 60); }
    player.x = W / 2; player.y = 470; player.vx = 0; player.vy = 0;
    player.dead = false; player.hp = 60; player.invuln = 0; player.shield = true;
    flashTimer = 0;
    if (bossRef) { // mid-fight frame: centered boss at half health, no white flash
      bossRef.x = W / 2; bossRef.y = 195;
      bossRef.hp = Math.round(bossRef.maxHp * 0.55);
      bossRef.flash = 0;
      bossRef.fireCd = 2; // hold fire so the captured frame stays as staged
    }
    ebullets = ebullets.filter((b) => dist2(b.x, b.y, player.x, player.y) > 150 * 150);
    texts = texts.filter((tx) => dist2(tx.x, tx.y, player.x, player.y) > 95 * 95);
  }
  if (kind === 'play' || kind === 'boss') { // one spawn telegraph, away from elites
    const s = spawnEnemy(kind === 'boss' ? 'weaver' : 'chaser');
    s.x = 140; s.y = 150; s.spawnT = 0.3;
  }
}

// Title attract mode: a silent autopilot skirmish behind the wordmark.
function initTitleDemo() {
  resetGame();
  state = 'title';
  wave = 3;
  waveState = 'fighting';
  autopilot = true;
  lives = 99;
  player.weapon = 4;
  const types = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'chaser', 'lancer', 'dart', 'weaver', 'chaser'];
  types.forEach((type, i) => {
    const e = spawnEnemy(type);
    const a = (i / types.length) * Math.PI * 2;
    e.x = clamp(W / 2 + Math.cos(a) * 320, 50, W - 50);
    e.y = clamp(H / 2 + Math.sin(a) * 220, 110, H - 80);
    e.spawnT = 0;
  });
  for (let i = 0; i < 50; i++) update(1 / 60);
  score = 0; combo = 0; comboTimer = 0;
  state = 'title';
}

// ---- main loop -----------------------------------------------------------------
initTitleDemo();
if (SHOT) stageShot(SHOT);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (hitStop > 0) { hitStop -= dt; dt *= 0.12; }
  if (state === 'playing') update(dt);
  else if (state === 'title') {
    for (const s of stars) { s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = rand(0, W); } }
    update(dt); // attract mode: the real simulation, silent (no audio ctx yet)
    if (state !== 'title') state = 'title'; // the demo never ends the run
    if (player.dead) { player.dead = false; player.hp = player.maxHp; }
    if (enemies.length < 6) { // keep the demo skirmish populated
      const e = spawnEnemy(['chaser', 'dart', 'weaver', 'shooter'][Math.floor(rand(0, 4))]);
      e.spawnT = 0;
    }
  }
  render(now / 1000);
}
requestAnimationFrame(frame);
