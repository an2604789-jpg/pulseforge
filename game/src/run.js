// Run lifecycle: mode selection, reset, victory continuation, and pause transitions.
import { MODE_ORDER } from './config.js';
import { G, SHOT, SEED, resetRng, makeStars, newPlayer } from './state.js';
import { getPilot } from './pilots.js';
import { nextWave } from './waves.js';
import { initTraining } from './training.js';

export function selectMode(mode) {
  if (!MODE_ORDER.includes(mode)) return;
  G.mode = mode;
  G.audio?.uiClick?.();
}

export function cycleMode() {
  const idx = MODE_ORDER.indexOf(G.mode);
  selectMode(MODE_ORDER[(idx + 1) % MODE_ORDER.length]);
}

export function resetGame() {
  const pilot = getPilot(G.pilotId);
  G.autopilot = false;
  resetRng(SHOT ? SEED + Math.floor(G.elapsed ?? 0) : (Math.random() * 2 ** 31) | 0);
  G.runStats = {
    damageMul: pilot.damageMul, speedMul: pilot.speedMul, dashCdMul: pilot.dashCdMul,
    maxHpBonus: 0, pierce: 0, trailBlaze: false, grazeCharge: false,
    skillCdMul: 1, skillTier: 0,
  };
  G.grazeChargeCount = 0;
  G.choiceOptions = []; G.choiceT = 0;
  G.dashQueued = false; G.bombQueued = false; G.skillQueued = false;
  G.player = newPlayer();
  G.bullets = []; G.ebullets = []; G.enemies = []; G.particles = []; G.pickups = []; G.texts = []; G.rings = []; G.stars = []; G.arcs = [];
  G.barrels = []; G.vents = []; G.beams = []; G.slams = []; G.decals = [];
  G.sectorId = 'smelt'; G.prevSectorId = 'smelt'; G.gateT = 0;
  G.score = 0; G.wave = 0; G.lives = 3;
  G.combo = 0; G.comboTimer = 0; G.peakMult = 1; G.kills = 0; G.shotsFired = 0; G.shotsHit = 0; G.grazes = 0;
  G.spawnQueue = []; G.spawnTimer = 0; G.waveState = 'banner'; G.banner = ''; G.bannerTimer = 0;
  G.warps = [];
  G.shake = 0; G.hitStop = 0; G.elapsed = 0; G.bossRef = null; G.deathCause = null;
  G.flashText = ''; G.flashTimer = 0;
  makeStars();
  if (G.mode === 'training') initTraining();
  else nextWave();
}

export function instantRestart() {
  G.audio.ensure();
  G.audio.uiClick();
  resetGame();
  G.state = 'playing';
  G.audio.startMusic();
}

export function continueEndless() {
  if (G.state !== 'victory') return;
  G.mode = 'endless';
  G.state = 'playing';
  G.audio.uiClick();
  nextWave();
}

export function onPrimaryAction() {
  if (G.state === 'playing' && G.mode === 'training' && G.trainDone) {
    G.mode = 'campaign';
    instantRestart();
  } else if (G.state === 'title' || G.state === 'gameover' || G.state === 'victory') {
    instantRestart();
  } else if (G.state === 'paused') {
    G.state = 'playing';
    G.audio.resume();
  }
}

export function togglePause() {
  if (G.state === 'playing') { G.state = 'paused'; G.audio.uiClick(); G.audio.suspend(); }
  else if (G.state === 'paused') { G.state = 'playing'; G.audio.resume(); G.audio.uiClick(); }
}
