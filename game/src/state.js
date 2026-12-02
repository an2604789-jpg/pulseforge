// Shared run state and deterministic helpers.
// Every mutable field lives on G so modules can update the same run without
// cross-module reassignment of imported bindings.
import { W, H, PLAYER, COMBO, COLORS } from './config.js';
import { getPilot } from './pilots.js';

const params = new URLSearchParams(location.search);
export const SHOT = params.get('shot'); // title | play | boss | choice | gameover — staged scenes for screenshots
export const SEED = Number(params.get('seed') ?? 1) || 1;

export const G = {
  canvas: null, ctx: null, audio: null,
  keys: new Set(), mouse: { x: W / 2, y: H / 3, down: false },
  dashQueued: false, bombQueued: false, skillQueued: false,
  state: 'title', // title | playing | paused | gameover
  pilotId: 'spark',
  player: null, bullets: [], ebullets: [], enemies: [], particles: [], pickups: [], texts: [], rings: [], stars: [], arcs: [],
  barrels: [], vents: [], beams: [], slams: [], decals: [],
  sectorId: 'smelt', prevSectorId: 'smelt', gateT: 0, gateMax: 0.72,
  mode: 'campaign', trainStep: 0, trainDone: false, trainWait: 0, trainStepT: 0,
  trainMoved: false, trainDashed: false, trainSkill: false, trainBoom: false,
  score: 0, hiScore: 0, wave: 0, lives: 3, combo: 0, comboTimer: 0, peakMult: 1, kills: 0, shotsFired: 0, shotsHit: 0, grazes: 0,
  spawnQueue: [], spawnTimer: 0, waveState: 'banner', banner: '', bannerTimer: 0, shake: 0, hitStop: 0, elapsed: 0,
  bossRef: null, flashText: '', flashTimer: 0, autopilot: false, grazeChargeCount: 0,
  runStats: null, choiceOptions: [], choiceT: 0, warps: [], deathCause: null,
};

try { G.hiScore = Number(localStorage.getItem('pulseforge-hiscore') ?? 0) || 0; } catch { G.hiScore = 0; } // sandboxed iframes may deny storage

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
let currentRng = mulberry32(SEED);
export function rng() { return currentRng(); }
export function resetRng(seed) { currentRng = mulberry32(seed); }
export const rand = (lo, hi) => lo + rng() * (hi - lo);
export const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

export function makeStars() {
  G.stars = [];
  for (let i = 0; i < 130; i++) G.stars.push({ x: rand(0, W), y: rand(0, H), s: rand(0.6, 2.2), v: rand(8, 42), tw: rand(0, Math.PI * 2) });
}

export function newPlayer() {
  const pilot = getPilot(G.pilotId);
  const maxHp = Math.max(40, PLAYER.maxHp + pilot.hpBonus + (G.runStats?.maxHpBonus ?? 0));
  return {
    x: W / 2, y: H * 0.72, vx: 0, vy: 0, angle: -Math.PI / 2,
    hp: maxHp, maxHp,
    weapon: 1, bombs: PLAYER.startBombs,
    fireCd: 0, dashCd: 0, dashCdMax: PLAYER.dashCooldown * pilot.dashCdMul, dashT: 0, invuln: 0, shield: pilot.startShield,
    skillCd: 0, skillCdMax: pilot.skillCd * (G.runStats?.skillCdMul ?? 1),
    magnetT: 0, thrust: 0, dead: false, respawnT: 0, trail: [],
  };
}


export function comboMultiplier() {
  let m = 1;
  for (let i = 0; i < COMBO.steps.length; i++) if (G.combo >= COMBO.steps[i]) m = i + 1;
  return m;
}

export function addScore(base, x, y) {
  const mult = comboMultiplier();
  G.peakMult = Math.max(G.peakMult, mult);
  const pts = base * mult;
  G.score += pts;
  if (x !== undefined) G.texts.push({ x, y, vy: -46, life: 0.9, max: 0.9, str: `+${pts}`, color: COLORS.gold, size: 15 });
  return pts;
}

export function flash(str) { G.flashText = str; G.flashTimer = 1.4; }
