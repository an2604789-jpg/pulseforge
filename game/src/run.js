// Run lifecycle: reset, start/pause transitions.
import { G, SHOT, SEED, resetRng, makeStars, newPlayer } from './state.js';
import { nextWave } from './waves.js';

export function resetGame() {
  G.autopilot = false; // screenshot staging re-enables it after reset
  resetRng(SHOT ? SEED + Math.floor(G.elapsed ?? 0) : (Math.random() * 2 ** 31) | 0);
  G.runStats = { damageMul: 1, speedMul: 1, dashCdMul: 1, maxHpBonus: 0, pierce: 0, trailBlaze: false, grazeCharge: false };
  G.grazeChargeCount = 0;
  G.choiceOptions = []; G.choiceT = 0;
  G.dashQueued = false; G.bombQueued = false;
  G.player = newPlayer();
  G.bullets = []; G.ebullets = []; G.enemies = []; G.particles = []; G.pickups = []; G.texts = []; G.rings = []; G.arcs = [];
  G.score = 0; G.wave = 0; G.lives = 3;
  G.combo = 0; G.comboTimer = 0; G.kills = 0; G.shotsFired = 0; G.shotsHit = 0; G.grazes = 0;
  G.spawnQueue = []; G.spawnTimer = 0; G.waveState = 'banner'; G.banner = ''; G.bannerTimer = 0;
  G.warps = [];
  G.shake = 0; G.hitStop = 0; G.elapsed = 0; G.bossRef = null;
  G.flashText = ''; G.flashTimer = 0;
  makeStars();
  nextWave();
}

export function onPrimaryAction() {
  if (G.state === 'title' || G.state === 'gameover') {
    G.audio.ensure();
    G.audio.uiClick();
    resetGame();
    G.state = 'playing';
    G.audio.startMusic();
  } else if (G.state === 'paused') {
    G.state = 'playing';
    G.audio.resume();
  }
}

export function togglePause() {
  if (G.state === 'playing') { G.state = 'paused'; G.audio.uiClick(); G.audio.suspend(); }
  else if (G.state === 'paused') { G.state = 'playing'; G.audio.resume(); G.audio.uiClick(); }
}
