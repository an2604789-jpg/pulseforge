// Interactive 4-step beginner Training Range: zero-death guided combat drills.
import { W, COLORS } from './config.js';
import { G, flash } from './state.js';
import { burst, ring } from './effects.js';
import { spawnEnemy } from './enemies.js';

export const TRAIN_STEPS = [
  { tag: 'MOVE & FIRE', hint: 'WASD to move · Aim & Click (or J) to destroy 2 targets' },
  { tag: 'DASH & GRAZE', hint: 'Press SPACE to dash through red bolts for invuln + graze' },
  { tag: 'MECH SKILL [Q]', hint: 'Press Q to trigger your Forge Mech Active Skill' },
  { tag: 'SLAG BARREL', hint: 'Shoot the orange Slag Barrel to chain-blast nearby foes' },
];

function placeDrone(type, x, y, hp) {
  const e = spawnEnemy(type);
  e.x = x; e.y = y; e.spawnT = 0; e.hp = hp; e.maxHp = hp; e.elite = false;
  return e;
}

export function spawnTrainingStep(step) {
  G.enemies = []; G.ebullets = []; G.barrels = []; G.vents = [];
  G.trainStepT = 0;
  if (step === 1) G.trainDashed = false;
  if (step === 2) G.trainSkill = false;
  if (step === 3) G.trainBoom = false;
  if (step === 0) {
    placeDrone('chaser', 650, 250, 3);
    placeDrone('chaser', 650, 440, 3);
  } else if (step === 1) {
    const t = placeDrone('shooter', 690, 350, 18);
    t.fireCd = 0.35;
    for (let i = -2; i <= 2; i++) {
      const a = Math.PI + i * 0.18;
      G.ebullets.push({ x: 650, y: 350, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, life: 4, grazed: false, dmg: 6, source: 'DRILL BOLT' });
    }
  } else if (step === 2) {
    G.player.skillCd = 0;
    for (const [x, y] of [[600, 260], [660, 320], [660, 390], [600, 440]]) placeDrone('chaser', x, y, 4);
  } else if (step === 3) {
    G.barrels.push({ x: 610, y: 350, r: 16, hp: 3, maxHp: 3, flash: 0, dead: false });
    for (const [x, y] of [[655, 295], [665, 355], [655, 415]]) placeDrone('chaser', x, y, 6);
  }
}

export function initTraining() {
  G.wave = 1; G.sectorId = 'smelt'; G.prevSectorId = 'smelt'; G.gateT = 0;
  G.waveState = 'fighting'; G.spawnQueue = [];
  G.player.x = 280; G.player.y = 350; G.player.weapon = 2; G.player.skillCd = 0;
  G.trainStep = 0; G.trainDone = false; G.trainWait = 0; G.trainStepT = 0;
  G.trainMoved = false; G.trainDashed = false; G.trainSkill = false; G.trainBoom = false;
  spawnTrainingStep(0);
}

export function updateTraining(dt) {
  if (G.player.hp < 35) G.player.hp = 35;
  if (Math.hypot(G.player.vx, G.player.vy) > 45) G.trainMoved = true;
  if (G.trainDone) return;

  if (G.trainWait > 0) {
    G.trainWait -= dt;
    if (G.trainWait <= 0) spawnTrainingStep(G.trainStep);
    return;
  }

  G.trainStepT += dt;
  // Prevent soft-lock if player destroys turret/barrel prematurely
  if (G.trainStep === 1 && G.enemies.length === 0 && !G.trainDashed) spawnTrainingStep(1);
  if (G.trainStep === 3 && G.barrels.length === 0 && !G.trainBoom) {
    G.barrels.push({ x: 610, y: 350, r: 16, hp: 3, maxHp: 3, flash: 0, dead: false });
  }

  let cleared = false;
  if (G.trainStep === 0) cleared = G.enemies.length === 0;
  else if (G.trainStep === 1) cleared = G.trainDashed && (G.grazes >= 1 || G.trainStepT >= 1.2);
  else if (G.trainStep === 2) cleared = G.trainSkill;
  else if (G.trainStep === 3) cleared = G.trainBoom;

  if (cleared) {
    G.trainStep++;
    ring(G.player.x, G.player.y, '#7dffb0', 95, 0.42);
    if (G.trainStep >= TRAIN_STEPS.length) {
      G.trainDone = true;
      G.enemies = []; G.ebullets = [];
      burst(W * 0.5, 300, COLORS.gold, 34, 320, 0.7, 3);
      G.audio.waveClear();
      flash('TRAINING COMPLETE!');
    } else {
      G.trainWait = 0.55;
      G.audio.powerUp();
      flash(`STEP ${G.trainStep}/4 CLEAR`);
    }
  }
}
