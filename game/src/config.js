// PULSEFORGE tuning: arena, player, weapons, enemies, waves and scoring.
// Systems: 9 enemy types + elites, 6 pickups, OVERCLOCK builds, 3-phase boss, graze scoring.
// All distances are canvas pixels (960x640), all times are seconds.

export const W = 960;
export const H = 640;

// Playfield bounds: HUD lives outside this rect, entities are clipped to it.
export const ARENA = { x: 12, y: 86, w: W - 24, h: H - 128 };
export const ARENA_B = ARENA.y + ARENA.h;

export const PLAYER = {
  radius: 13,
  speed: 265,
  accel: 2400,
  friction: 6.5,
  maxHp: 100,
  bulletSpeed: 620,     // fire rate lives in WEAPONS below (per weapon level)
  bulletDamage: 1,
  dashTime: 0.16,
  dashSpeed: 980,
  dashCooldown: 1.15,
  invulnAfterHit: 0.9,
  startBombs: 2,
  maxBombs: 5,
  bombRadius: 240,
  bombDamage: 14,
};

// Weapon levels 1..5: parallel streams, spread angle (radians), fire-rate bonus.
export const WEAPONS = [
  null,
  { streams: 1, spread: 0.0, rate: 9 },
  { streams: 2, spread: 0.05, rate: 9.5 },
  { streams: 3, spread: 0.11, rate: 10 },
  { streams: 4, spread: 0.16, rate: 10.5 },
  { streams: 5, spread: 0.21, rate: 11.5 },
];

export const COMBO = {
  window: 3.0,          // seconds a kill chain survives without a kill
  perKill: 1,           // chain points per kill
  steps: [0, 4, 9, 15, 22, 30, 40, 52], // chain needed for x1..x8
  grazePoints: 25,      // near-miss on an enemy bullet
  dashGrazePoints: 50,  // near-miss while dashing through fire
  grazeRadius: 34,
};

// Tactical roles: chaser pressures, dart snakes in fast, weaver orbits wide,
// shooter keeps range and leads its shots, splitter divides on death, lancer
// telegraphs then dashes, tank anchors slowly, boss runs three phases
// (denser radial fire at 66%/33% HP, summoning chasers and darts from phase 2).
export const ENEMIES = {
  chaser:  { hp: 3,  speed: 108, radius: 13, score: 100, damage: 12, color: '#ff4d6d', sides: 3 },
  dart:    { hp: 2,  speed: 196, radius: 10, score: 150, damage: 10, color: '#ffb84d', sides: 4 },
  weaver:  { hp: 4,  speed: 128, radius: 12, score: 200, damage: 12, color: '#c44dff', sides: 5 },
  shooter: { hp: 5,  speed: 82,  radius: 14, score: 300, damage: 12, color: '#ff5da2', sides: 6 },
  splitter:{ hp: 6,  speed: 92,  radius: 16, score: 250, damage: 14, color: '#7dff4d', sides: 4 },
  lancer:  { hp: 5,  speed: 120, radius: 12, score: 350, damage: 16, color: '#ffe14d', sides: 3 },
  mini:    { hp: 1,  speed: 168, radius: 8,  score: 60,  damage: 8,  color: '#b6ff7a', sides: 3 },
  tank:    { hp: 26, speed: 52,  radius: 24, score: 600, damage: 22, color: '#ff784d', sides: 8 },
  boss:    { hp: 340, speed: 46, radius: 44, score: 5000, damage: 26, color: '#ff2e88', sides: 9 },
};

export const ENEMY_NAMES = {
  chaser: 'SLAG IMP',
  dart: 'SPARK WASP',
  weaver: 'CHAIN VIPER',
  shooter: 'RIVET TURRET',
  splitter: 'ORE SPLITTER',
  lancer: 'ANVIL LANCER',
  mini: 'ORE SHARD',
  tank: 'BOILER COLOSSUS',
  boss: 'THE WARDEN',
};

export const SCALING = {
  hpPerWave: 0.09,
  dmgPerWave: 0.05,
  maxDmgMul: 1.75,
  bulletSpeedPerWave: 0.035,
  maxBulletSpeedMul: 1.42,
  fireRatePerWave: 0.035,
  maxFireRateMul: 1.48,
  tierEvery: 3,
};

export function waveScaling(wave) {
  const w = Math.max(1, wave || 1);
  return {
    hpMul: 1 + (w - 1) * SCALING.hpPerWave,
    dmgMul: Math.min(SCALING.maxDmgMul, 1 + (w - 1) * SCALING.dmgPerWave),
    bulletSpeedMul: Math.min(SCALING.maxBulletSpeedMul, 1 + (w - 1) * SCALING.bulletSpeedPerWave),
    fireRateMul: Math.min(SCALING.maxFireRateMul, 1 + (w - 1) * SCALING.fireRatePerWave),
    tier: 1 + Math.floor((w - 1) / SCALING.tierEvery),
  };
}

export const BOSS_ATTACKS = {
  slamCooldown: 5.4,
  slamInitCd: 3.5,
  slamWarn: 0.85,
  slamBlast: 0.35,
  slamRadius: 92,
  slamDamage: 18,
  slamProjectiles: 10,
  sweepCooldown: 6.4,
  sweepInitCd: 4.5,
  sweepWarn: 0.85,
  sweepLife: 1.05,
  sweepLen: 640,
  sweepWidth: 22,
  sweepRate: 0.95,
  sweepDamage: 16,
};

// Wave budget: points spent on spawns. Composition unlocks as waves rise.
export const WAVE = {
  baseBudget: 10,
  budgetPerWave: 6,
  spawnInterval: 0.85,
  maxAlive: 26,
  bossEvery: 5,
  clearBonus: 500,
  costs: { chaser: 1, dart: 1.4, weaver: 1.8, shooter: 2.4, splitter: 2.2, lancer: 2.0, tank: 5 },
  unlock: { chaser: 1, dart: 2, weaver: 3, splitter: 4, lancer: 4, shooter: 5, tank: 7 },
};

// Elite variants: rarer, tougher, crowned, always drop a pickup.
export const ELITE = { chance: 0.07, fromWave: 3, hpMul: 3, scoreMul: 4, scale: 1.28 };

export const PICKUPS = {
  dropChance: 0.16,
  life: 9,
  radius: 11,
  magnetRadius: 150,
  kinds: ['weapon', 'shield', 'bomb', 'heal', 'magnet', 'star'],
  weights: { weapon: 3, shield: 2, bomb: 2, heal: 2, magnet: 1, star: 3 },
  starPoints: 250,
  healAmount: 30,
  magnetTime: 8,
};

// Color discipline: cyan is the player and player fire, pink-red is enemy
// danger, gold is reward and combo, orange is forge heat.
export const COLORS = {
  bg: '#070818',
  grid: 'rgba(90,100,220,0.16)',
  player: '#5df2ff',
  playerCore: '#eaffff',
  bullet: '#aef7ff',
  enemyBullet: '#ff5d8f',
  text: '#e8ecff',
  dim: '#8b93c9',
  gold: '#ffd94d',
};

// Wave hue drift for the nebula backdrop (degrees, cycled).
export const WAVE_HUES = [232, 262, 200, 286, 176, 318, 214, 246];

// Three distinct foundry sectors cycled across waves and boss chambers.
export const SECTORS = {
  smelt: {
    id: 'smelt', code: 'SECTOR I', name: 'SMELTING DECK',
    slabRgb: [28, 23, 34], trenchLo: '#59140e', trenchMid: '#b53a14', trenchHi: '#e08e2c',
    accent: '#ff9d3b', stripe: '#f2b729', rim: '#614858', halftone: 'rgba(255,157,59,0.13)',
  },
  reactor: {
    id: 'reactor', code: 'SECTOR II', name: 'ARC REACTOR BAY',
    slabRgb: [19, 28, 42], trenchLo: '#09314a', trenchMid: '#158da8', trenchHi: '#6ed8eb',
    accent: '#46f0ff', stripe: '#ffd94d', rim: '#3b5875', halftone: 'rgba(70,240,255,0.13)',
  },
  crucible: {
    id: 'crucible', code: 'SECTOR III', name: 'WARDEN CRUCIBLE',
    slabRgb: [30, 17, 25], trenchLo: '#4a0918', trenchMid: '#9e1938', trenchHi: '#d4743b',
    accent: '#ff3b6b', stripe: '#ff4d6d', rim: '#6b3248', halftone: 'rgba(255,59,107,0.15)',
  },
};

export function sectorForWave(wave) {
  const w = Math.max(1, wave || 1);
  if (w % WAVE.bossEvery === 0) return 'crucible';
  return ((w - 1) % 4) >= 2 ? 'reactor' : 'smelt';
}
