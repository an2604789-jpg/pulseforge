// Deterministic screenshot scene staging and title attract-mode demo.
import { W, H, COLORS, ARENA_B, sectorForWave } from './config.js';
import { G, clamp, dist2 } from './state.js';
import { resetGame } from './run.js';
import { update } from './update.js';
import { spawnEnemy } from './enemies.js';
import { burst, ring, scorch } from './effects.js';
import { OVERCLOCKS } from './combat.js';
import { usePilotSkill } from './pilots.js';

const mkBarrel = (x, y, hp = 3, maxHp = hp) => ({ x, y, r: 16, hp, maxHp, flash: 0, dead: false });
const mkVent = (x, y, phase, timer) => ({ x, y, r: 42, phase, timer, dmgTick: 0 });
const mkPick = (x, y, kind, t = 1) => ({ x, y, vx: 0, vy: 0, kind, life: 9, t });
const putUnit = (type, x, y, hp) => {
  const e = spawnEnemy(type);
  e.x = x; e.y = y; e.spawnT = 0;
  if (hp) { e.hp = hp; e.maxHp = hp; }
  return e;
};
const makeElite = (e) => { if (!e.elite) { e.elite = true; e.hp *= 3; e.maxHp = e.hp; e.radius *= 1.28; } return e; };

export function stageShot(kind) {
  G.pilotId = kind === 'boss' || kind === 'gameover' ? 'ember' : kind === 'choice' ? 'anvil' : 'spark';
  G.mode = kind === 'training' ? 'training' : 'campaign';
  resetGame();
  G.autopilot = true;

  if (kind === 'title') {
    initTitleDemo();
    for (const [x, y] of [[120, 300], [840, 300], [160, 470], [800, 470]]) putUnit('shooter', x, y).fireCd = 0;
    for (let i = 0; i < 24; i++) update(1 / 60);
    Object.assign(G.player, { x: 175, y: 370, angle: -0.5, dead: false, invuln: 2.2 });
    G.enemies.forEach((e, i) => {
      if (e.x > 260 && e.x < 700 && e.y < 540) { e.x = i % 2 === 0 ? 150 + (i * 23) % 80 : 730 + (i * 29) % 80; e.y = 180 + (i * 53) % 300; }
      if (e.type === 'lancer') { e.mode = 'chase'; e.modeT = 0; }
    });
    G.ebullets = G.ebullets.filter((b) => !(b.x > 260 && b.x < 700 && b.y > 140 && b.y < 560));
    burst(150, 250, COLORS.gold, 16, 220, 0.6, 2.4); burst(810, 330, '#ff5d8f', 16, 220, 0.6, 2.4);
    ring(150, 250, COLORS.gold, 54, 0.5); ring(810, 330, '#ff5d8f', 54, 0.5);
    Object.assign(G, { autopilot: false, texts: [], score: 0, combo: 0, comboTimer: 0, state: 'title', sectorId: 'smelt', gateT: 0, hiScore: 68930 });
    return;
  }

  G.state = 'playing'; G.waveState = 'fighting';

  if (kind === 'gate') {
    Object.assign(G, { wave: 3, waveState: 'banner', banner: '', bannerTimer: 2, score: 18400, combo: 24, comboTimer: 2.2, peakMult: 5, prevSectorId: 'smelt', sectorId: 'reactor', gateT: G.gateMax * 0.72, lives: 2, flashTimer: 0, flashText: '', autopilot: false });
    G.player.weapon = 3; G.player.hp = Math.min(G.player.maxHp, 82);
    return;
  }

  if (kind === 'training') {
    Object.assign(G, { autopilot: false, trainStep: 2, trainDone: false, flashTimer: 0, flashText: '', barrels: [mkBarrel(650, 455)], enemies: [] });
    Object.assign(G.player, { x: 290, y: 370, angle: -0.1, skillCd: 0 });
    for (const [x, y] of [[580, 270], [645, 330], [640, 400]]) putUnit('chaser', x, y, 4);
    return;
  }

  if (kind === 'victory') {
    Object.assign(G, { wave: 10, sectorId: 'crucible', gateT: 0, score: 148600, hiScore: 148600, kills: 214, grazes: 54, peakMult: 8, lives: 2, enemies: [], ebullets: [], autopilot: false, state: 'victory' });
    Object.assign(G.runStats, { damageMul: 1.95, pierce: 2, trailBlaze: true, skillTier: 2 });
    burst(240, 220, COLORS.gold, 28, 280, 0.8, 3); burst(720, 240, COLORS.player, 28, 280, 0.8, 3);
    ring(240, 220, COLORS.gold, 80, 0.5); ring(720, 240, COLORS.player, 80, 0.5);
    return;
  }

  if (kind === 'play') {
    Object.assign(G, { wave: 6, sectorId: sectorForWave(6), gateT: 0, score: 54200, combo: 54, comboTimer: 2.6, peakMult: 8, kills: 88, grazes: 18, lives: 2, waveState: 'spawning', spawnQueue: ['chaser', 'dart', 'weaver', 'chaser'] });
    Object.assign(G.runStats, { damageMul: 1.56, pierce: 1, trailBlaze: true, skillTier: 1 });
    Object.assign(G.player, { x: W / 2, y: H * 0.62, weapon: 5, hp: 82, bombs: 3 });
    const ringTypes = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'shooter', 'lancer', 'dart', 'weaver', 'chaser', 'splitter', 'shooter', 'dart', 'chaser', 'weaver', 'lancer', 'shooter', 'chaser'];
    ringTypes.forEach((type, i) => {
      const a = (i / ringTypes.length) * Math.PI * 2, r = 285 + (i % 3) * 52;
      putUnit(type, clamp(G.player.x + Math.cos(a) * r, 50, W - 50), clamp(G.player.y + Math.sin(a) * r * 0.68, 96, ARENA_B - 45));
    });
    putUnit('tank', 170, 165);
    makeElite(putUnit('weaver', 795, 185));
    G.pickups.push(mkPick(265, 300, 'weapon', 1), mkPick(675, 325, 'star', 2));
  } else if (kind === 'boss') {
    Object.assign(G, { wave: 5, sectorId: sectorForWave(5), gateT: 0, score: 47200, combo: 34, comboTimer: 2.7, peakMult: 6, kills: 96, grazes: 24, lives: 1 });
    Object.assign(G.runStats, { damageMul: 1.65, pierce: 1, trailBlaze: true, skillTier: 1 });
    Object.assign(G.player, { weapon: 4, hp: 64, bombs: 2, shield: true });
    const boss = spawnEnemy('boss');
    Object.assign(boss, { x: W / 2, y: 195, hp: Math.round(boss.maxHp * 0.28), phase: 2, fireCd: 0.05 });
    makeElite(spawnEnemy('chaser'));
    spawnEnemy('dart'); spawnEnemy('shooter'); spawnEnemy('lancer');
  } else if (kind === 'choice') {
    Object.assign(G, { wave: 4, sectorId: sectorForWave(4), gateT: 0, score: 27400, combo: 38, comboTimer: 2.4, peakMult: 5, kills: 61, grazes: 19, lives: 2, choiceT: 0.3, waveState: 'choice', autopilot: false });
    Object.assign(G.player, { x: W / 2, y: H * 0.80, weapon: 4, hp: 112, maxHp: 130, bombs: 3 });
    Object.assign(G.runStats, { damageMul: 1.25, pierce: 1, skillTier: 1 });
    G.choiceOptions = ['piercing', 'skillboost', 'trailblaze'].map((id) => OVERCLOCKS.find((o) => o.id === id));
    ring(240, 200, COLORS.gold, 90, 0.8); ring(720, 220, COLORS.player, 70, 0.8);
    burst(240, 200, COLORS.gold, 14, 200, 0.7, 2.4); burst(720, 220, COLORS.player, 12, 180, 0.7, 2.2);
    G.pickups.push(mkPick(180, 470, 'heal', 1), mkPick(790, 460, 'star', 2));
    return;
  } else if (kind === 'gameover') {
    Object.assign(G, { wave: 5, sectorId: sectorForWave(5), gateT: 0, score: 68930, hiScore: 68930, combo: 0, peakMult: 7, kills: 96, grazes: 28, shotsFired: 1120, shotsHit: 812, lives: -1, autopilot: false, state: 'gameover' });
    Object.assign(G.runStats, { damageMul: 1.48, pierce: 1, trailBlaze: true, skillTier: 1 });
    G.player.dead = true; G.player.hp = 0;
    const boss = putUnit('boss', 760, 165);
    boss.hp = Math.round(boss.maxHp * 0.24); boss.phase = 2;
    putUnit('shooter', 875, 475); putUnit('chaser', 68, 210);
    G.barrels = [mkBarrel(82, 485, 3, 3), mkBarrel(855, 525, 2, 3)];
    G.vents = [mkVent(755, 415, 'warn', 0.7)];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      G.ebullets.push({ x: boss.x + Math.cos(a) * 85, y: boss.y + Math.sin(a) * 85, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 4, grazed: false, kind: 'heavy' });
    }
    for (let i = 0; i < 5; i++) G.ebullets.push({ x: 835 - i * 18, y: 310 - i * 32, vx: 38, vy: 220, life: 3, grazed: false, kind: 'needle' });
    burst(835, 310, '#ff4d6d', 28, 300, 0.7, 3.0); burst(835, 310, '#ffffff', 12, 180, 0.4, 2.2);
    ring(835, 310, '#ff4d6d', 86, 0.45); scorch(835, 310, 42, 1.3);
    G.warps.push({ x: 835, y: 310, t: 0.1, amp: 22 });
    G.deathCause = { label: 'WARDEN NEEDLE SALVO', x: 835, y: 310, kind: 'bullet' };
    return;
  }

  for (let i = 0; i < (kind === 'boss' ? 110 : 105); i++) update(1 / 60);

  if (kind === 'play') {
    Object.assign(G, { combo: 54, comboTimer: 2.6, peakMult: 8, grazes: 18, barrels: [mkBarrel(705, 238, 4), mkBarrel(215, 492, 4)], vents: [mkVent(645, 445, 'warn', 0.65), mkVent(270, 215, 'idle', 3.1)] });
    Object.assign(G.player, { x: 390, y: 405, angle: -0.62, vx: 300, vy: -180, dashT: 0.14, fireCd: 0.45, skillCd: 0 });
    for (const [cx, cy] of [[495, 320], [560, 270], [600, 355]]) putUnit('shooter', cx, cy, 24);
    usePilotSkill();
    const lancer = G.enemies.find((e) => e.type === 'lancer' && !e.dead);
    if (lancer) {
      lancer.x = G.player.x - 230; lancer.y = G.player.y - 120; lancer.mode = 'windup'; lancer.modeT = 0.5;
      lancer.dashA = Math.atan2(G.player.y - lancer.y, G.player.x - lancer.x);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      G.ebullets.push({ x: G.player.x + Math.cos(a) * 30, y: G.player.y + Math.sin(a) * 30, vx: -Math.sin(a) * 230, vy: Math.cos(a) * 230, life: 3, grazed: false });
      update(1 / 60); update(1 / 60);
    }
    G.ebullets.push({ x: G.player.x - 62, y: G.player.y + 44, vx: 110, vy: -80, life: 3, grazed: false });
    const kept = [];
    for (const tx of [...G.texts].sort((a, b) => (a.str === 'DASH GRAZE' ? -1 : b.str === 'DASH GRAZE' ? 1 : 0))) {
      if (dist2(tx.x, tx.y, 300, 300) <= 3600) continue;
      if (tx.str.startsWith('+') && G.pickups.some((p) => dist2(tx.x, tx.y, p.x, p.y) < 1296)) continue;
      if (kept.some((k) => dist2(tx.x, tx.y, k.x, k.y) < 4624)) continue;
      kept.push(tx);
    }
    G.texts = kept;
    G.pickups = G.pickups.filter((p) => dist2(p.x, p.y, G.player.x, G.player.y) > 4096);
    G.rings = G.rings.filter((r) => dist2(r.x, r.y, G.player.x, G.player.y) > 4900);
    G.arcs.forEach((a) => { a.life = a.max || 0.34; });
    burst(760, 170, COLORS.gold, 22, 280, 0.7, 2.8); burst(720, 470, '#ff5d8f', 20, 260, 0.7, 2.6);
    ring(760, 170, COLORS.gold, 64, 0.5); ring(720, 470, '#ff5d8f', 58, 0.5);
    scorch(760, 170, 32, 1.1); scorch(720, 470, 28, 1.0);
    G.warps.push({ x: 760, y: 170, t: 0.08, amp: 18 }, { x: 720, y: 470, t: 0.08, amp: 16 });
    for (const e of G.enemies) if (dist2(e.x, e.y, G.player.x, G.player.y - 44) < 6724) e.x += e.x < G.player.x ? -96 : 96;
    for (const b of G.barrels) b.flash = 0;
    G.flashTimer = 0; G.flashText = ''; G.player.fireCd = 0.45;
  }

  if (kind === 'boss') {
    Object.assign(G.player, { x: W / 2, y: 485, vx: 0, vy: 0, angle: -Math.PI / 2, shield: true, skillCd: 0 });
    if (G.bossRef) {
      for (const n of [36, 14]) {
        Object.assign(G.bossRef, { x: W / 2, y: 195, phase: 2, fireCd: 0 });
        for (let i = 0; i < n; i++) update(1 / 60);
      }
    }
    Object.assign(G.player, { x: W / 2, y: 485, vx: 0, vy: 0, angle: -Math.PI / 2, dead: false, hp: 64, invuln: 2.2, shield: true, skillCd: 0 });
    usePilotSkill();
    for (const bm of G.beams) if (bm.owner === 'player') bm.hitTick = 1.5;
    G.bullets = G.bullets.filter((b) => Math.abs(b.x - W / 2) > 95);
    if (G.bossRef) {
      Object.assign(G.bossRef, { x: W / 2, y: 195, hp: Math.round(G.bossRef.maxHp * 0.28), phase: 2, flash: 0, fireCd: 0.25 });
      G.slams = [{ x: 245, y: 415, r: 92, warnT: 0.35, maxWarn: 0.85, blastT: 0.35, maxBlast: 0.35, done: false }];
      G.beams.push({ owner: 'boss', x: W / 2, y: 195, angle: 0.56, sweepRate: 0.95, len: 640, width: 22, warnT: 0.45, maxWarn: 0.85, life: 1.05, max: 1.05, color: '#ff3b5c', hitTick: 0 });
    }
    for (const b of G.barrels) b.flash = 0;
    scorch(245, 415, 36, 1.1);
    G.flashTimer = 0; G.flashText = ''; G.player.fireCd = 0.45;
    burst(W / 2, 240, '#ff9d4d', 18, 220, 0.4, 2.4);
    G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > 4624);
    G.ebullets.push({ x: G.player.x + 68, y: G.player.y - 42, vx: -90, vy: 110, life: 4, grazed: false });
    G.texts = G.texts.filter((tx) => dist2(tx.x, tx.y, G.player.x, G.player.y) > 9025);
    G.texts.push({ x: W / 2 + 78, y: 175, vy: -36, life: 0.65, max: 0.65, str: '24!', color: '#ff9d3b', size: 18 });
  }

  if (kind === 'play' || kind === 'boss') {
    const s = spawnEnemy(kind === 'boss' ? 'weaver' : 'chaser');
    s.x = 135; s.y = 148; s.spawnT = 0.3;
  }
}

export function initTitleDemo() {
  resetGame();
  Object.assign(G, { state: 'title', wave: 3, waveState: 'fighting', autopilot: true, lives: 99 });
  G.player.weapon = 4;
  const types = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'chaser', 'lancer', 'dart', 'weaver', 'chaser'];
  types.forEach((type, i) => {
    const a = (i / types.length) * Math.PI * 2;
    putUnit(type, clamp(W / 2 + Math.cos(a) * 320, 50, W - 50), clamp(H / 2 + Math.sin(a) * 220, 110, H - 80));
  });
  for (let i = 0; i < 130; i++) update(1 / 60);
  Object.assign(G, { score: 0, combo: 0, comboTimer: 0, state: 'title' });
}
