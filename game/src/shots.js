// Screenshot staging and the title attract-mode demo. Both reuse the live
// simulation so captured frames show real gameplay states.
import { W, H, COLORS, ARENA_B, sectorForWave } from './config.js';
import { G, clamp, dist2 } from './state.js';
import { resetGame } from './run.js';
import { update } from './update.js';
import { spawnEnemy } from './enemies.js';
import { burst, ring, scorch } from './effects.js';
import { OVERCLOCKS } from './combat.js';
import { usePilotSkill } from './pilots.js';

export function stageShot(kind) {
  G.pilotId = kind === 'boss' || kind === 'gameover' ? 'ember' : kind === 'choice' ? 'anvil' : 'spark';
  resetGame();
  G.autopilot = true;

  if (kind === 'title') {
    initTitleDemo();
    for (const [x, y] of [[120, 300], [840, 300], [160, 470], [800, 470]]) {
      const e = spawnEnemy('shooter');
      e.x = x; e.y = y; e.spawnT = 0; e.fireCd = 0;
    }
    for (let i = 0; i < 24; i++) update(1 / 60);
    G.player.x = 175; G.player.y = 370; G.player.angle = -0.5; G.player.dead = false;
    G.enemies.forEach((e, i) => {
      if (e.x > 260 && e.x < 700 && e.y < 540) { e.x = i % 2 === 0 ? 150 + (i * 23) % 80 : 730 + (i * 29) % 80; e.y = 180 + (i * 53) % 300; }
    });
    G.ebullets = G.ebullets.filter((b) => !(b.x > 260 && b.x < 700 && b.y > 140 && b.y < 560));
    burst(150, 250, COLORS.gold, 16, 220, 0.6, 2.4);
    burst(810, 330, '#ff5d8f', 16, 220, 0.6, 2.4);
    ring(150, 250, COLORS.gold, 54, 0.5);
    ring(810, 330, '#ff5d8f', 54, 0.5);
    for (const e of G.enemies) if (e.type === 'lancer') { e.mode = 'chase'; e.modeT = 0; }
    G.autopilot = false;
    G.player.invuln = 2.2;
    G.texts = []; G.score = 0; G.combo = 0; G.comboTimer = 0; G.state = 'title';
    G.sectorId = 'smelt'; G.gateT = 0;
    G.hiScore = 68930;
    return;
  }

  G.state = 'playing';
  G.waveState = 'fighting';

  if (kind === 'gate') {
    G.wave = 3;
    G.waveState = 'banner'; G.banner = ''; G.bannerTimer = 2.0;
    G.score = 18400; G.combo = 24; G.comboTimer = 2.2; G.peakMult = 5;
    G.prevSectorId = 'smelt'; G.sectorId = 'reactor'; G.gateT = G.gateMax * 0.72;
    G.player.weapon = 3; G.player.hp = Math.min(G.player.maxHp, 82); G.lives = 2;
    G.flashTimer = 0; G.flashText = '';
    G.autopilot = false;
    return;
  }

  if (kind === 'play') {
    G.wave = 6;
    G.sectorId = sectorForWave(G.wave); G.gateT = 0;
    G.score = 54200; G.combo = 54; G.comboTimer = 2.6; G.peakMult = 8; G.kills = 88; G.grazes = 18;
    G.runStats.damageMul = 1.56; G.runStats.pierce = 1; G.runStats.trailBlaze = true; G.runStats.skillTier = 1;
    G.player.x = W / 2; G.player.y = H * 0.62;
    G.player.weapon = 5; G.player.hp = 82; G.player.bombs = 3; G.lives = 2;
    const ringTypes = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'shooter', 'lancer', 'dart', 'weaver', 'chaser', 'splitter', 'shooter', 'dart', 'chaser', 'weaver', 'lancer', 'shooter', 'chaser'];
    ringTypes.forEach((type, i) => {
      const e = spawnEnemy(type);
      const a = (i / ringTypes.length) * Math.PI * 2;
      const r = 285 + (i % 3) * 52;
      e.x = clamp(G.player.x + Math.cos(a) * r, 50, W - 50);
      e.y = clamp(G.player.y + Math.sin(a) * r * 0.68, 96, ARENA_B - 45);
      e.spawnT = 0;
    });
    const tank = spawnEnemy('tank'); tank.x = 170; tank.y = 165; tank.spawnT = 0;
    const elite = spawnEnemy('weaver'); elite.x = 795; elite.y = 185; elite.spawnT = 0;
    if (!elite.elite) { elite.elite = true; elite.hp *= 3; elite.maxHp = elite.hp; elite.radius *= 1.28; }
    G.spawnQueue = ['chaser', 'dart', 'weaver', 'chaser'];
    G.waveState = 'spawning';
    G.pickups.push({ x: 265, y: 300, vx: 0, vy: 0, kind: 'weapon', life: 9, t: 1 });
    G.pickups.push({ x: 675, y: 325, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
  } else if (kind === 'boss') {
    G.wave = 5;
    G.sectorId = sectorForWave(G.wave); G.gateT = 0;
    G.score = 47200; G.combo = 34; G.comboTimer = 2.7; G.peakMult = 6; G.kills = 96; G.grazes = 24;
    G.runStats.damageMul = 1.65; G.runStats.pierce = 1; G.runStats.trailBlaze = true; G.runStats.skillTier = 1;
    G.player.weapon = 4; G.player.hp = 64; G.player.bombs = 2; G.lives = 1; G.player.shield = true;
    const boss = spawnEnemy('boss');
    boss.x = W / 2; boss.y = 195; boss.hp = Math.round(boss.maxHp * 0.28); boss.phase = 2; boss.fireCd = 0.05;
    const eliteChaser = spawnEnemy('chaser');
    if (!eliteChaser.elite) { eliteChaser.elite = true; eliteChaser.hp *= 3; eliteChaser.maxHp = eliteChaser.hp; eliteChaser.radius *= 1.28; }
    spawnEnemy('dart'); spawnEnemy('shooter'); spawnEnemy('lancer');
  } else if (kind === 'choice') {
    G.wave = 4;
    G.sectorId = sectorForWave(G.wave); G.gateT = 0;
    G.score = 27400; G.combo = 38; G.comboTimer = 2.4; G.peakMult = 5; G.kills = 61; G.grazes = 19;
    G.player.x = W / 2; G.player.y = H * 0.80;
    G.player.weapon = 4; G.player.hp = 112; G.player.maxHp = 130; G.player.bombs = 3; G.lives = 2;
    G.runStats.damageMul = 1.25; G.runStats.pierce = 1; G.runStats.skillTier = 1;
    G.choiceOptions = ['piercing', 'skillboost', 'trailblaze'].map((id) => OVERCLOCKS.find((o) => o.id === id));
    G.choiceT = 0.3;
    G.waveState = 'choice';
    ring(240, 200, COLORS.gold, 90, 0.8);
    ring(720, 220, COLORS.player, 70, 0.8);
    burst(240, 200, COLORS.gold, 14, 200, 0.7, 2.4);
    burst(720, 220, COLORS.player, 12, 180, 0.7, 2.2);
    G.pickups.push({ x: 180, y: 470, vx: 0, vy: 0, kind: 'heal', life: 9, t: 1 });
    G.pickups.push({ x: 790, y: 460, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
    G.autopilot = false;
    return;
  } else if (kind === 'gameover') {
    G.wave = 5;
    G.sectorId = sectorForWave(G.wave); G.gateT = 0;
    G.score = 68930; G.hiScore = 68930; G.combo = 0; G.peakMult = 7; G.kills = 96; G.grazes = 28;
    G.shotsFired = 1120; G.shotsHit = 812;
    G.runStats.damageMul = 1.48; G.runStats.pierce = 1; G.runStats.trailBlaze = true; G.runStats.skillTier = 1;
    G.lives = -1; G.player.dead = true; G.player.hp = 0;
    const boss = spawnEnemy('boss');
    boss.x = 760; boss.y = 165; boss.hp = Math.round(boss.maxHp * 0.24); boss.phase = 2; boss.spawnT = 0;
    const turret = spawnEnemy('shooter'); turret.x = 875; turret.y = 475; turret.spawnT = 0;
    const imp = spawnEnemy('chaser'); imp.x = 68; imp.y = 210; imp.spawnT = 0;
    G.barrels = [
      { x: 82, y: 485, r: 16, hp: 3, maxHp: 3, flash: 0, dead: false },
      { x: 855, y: 525, r: 16, hp: 2, maxHp: 3, flash: 0, dead: false },
    ];
    G.vents = [{ x: 755, y: 415, r: 42, phase: 'warn', timer: 0.7, dmgTick: 0 }];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      G.ebullets.push({ x: boss.x + Math.cos(a) * 85, y: boss.y + Math.sin(a) * 85, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 4, grazed: false, kind: 'heavy' });
    }
    for (let i = 0; i < 5; i++) {
      G.ebullets.push({ x: 835 - i * 18, y: 310 - i * 32, vx: 38, vy: 220, life: 3, grazed: false, kind: 'needle' });
    }
    burst(835, 310, '#ff4d6d', 28, 300, 0.7, 3.0);
    burst(835, 310, '#ffffff', 12, 180, 0.4, 2.2);
    ring(835, 310, '#ff4d6d', 86, 0.45);
    scorch(835, 310, 42, 1.3);
    G.warps.push({ x: 835, y: 310, t: 0.1, amp: 22 });
    G.deathCause = { label: 'WARDEN NEEDLE SALVO', x: 835, y: 310, kind: 'bullet' };
    G.autopilot = false;
    G.state = 'gameover';
    return;
  }

  const preRoll = kind === 'boss' ? 110 : 105;
  for (let i = 0; i < preRoll; i++) update(1 / 60);

  if (kind === 'play') {
    G.combo = 54; G.comboTimer = 2.6; G.peakMult = 8; G.grazes = 18;
    G.player.x = 390; G.player.y = 405; G.player.angle = -0.62;
    G.player.vx = 300; G.player.vy = -180; G.player.dashT = 0.14; G.player.fireCd = 0.45; G.player.skillCd = 0;
    G.barrels = [
      { x: 705, y: 238, r: 16, hp: 4, maxHp: 4, flash: 0, dead: false },
      { x: 215, y: 492, r: 16, hp: 4, maxHp: 4, flash: 0, dead: false },
    ];
    G.vents = [
      { x: 645, y: 445, r: 42, phase: 'warn', timer: 0.65, dmgTick: 0 },
      { x: 270, y: 215, r: 42, phase: 'idle', timer: 3.1, dmgTick: 0 },
    ];
    // Anchor 3 sturdy targets right ahead for SPARK's ARC SURGE lightning chain.
    for (const [cx, cy] of [[495, 320], [560, 270], [600, 355]]) {
      const c = spawnEnemy('shooter');
      c.x = cx; c.y = cy; c.hp = 24; c.maxHp = 24; c.spawnT = 0;
    }
    usePilotSkill();
    const lancer = G.enemies.find((e) => e.type === 'lancer' && !e.dead);
    if (lancer) {
      lancer.x = G.player.x - 230; lancer.y = G.player.y - 120;
      lancer.mode = 'windup'; lancer.modeT = 0.5;
      lancer.dashA = Math.atan2(G.player.y - lancer.y, G.player.x - lancer.x);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      G.ebullets.push({ x: G.player.x + Math.cos(a) * 30, y: G.player.y + Math.sin(a) * 30, vx: -Math.sin(a) * 230, vy: Math.cos(a) * 230, life: 3, grazed: false });
      update(1 / 60); update(1 / 60);
    }
    // Keep one close threat orb at ~78px so the nearest-threat arc reads clearly.
    G.ebullets.push({ x: G.player.x - 62, y: G.player.y + 44, vx: 110, vy: -80, life: 3, grazed: false });
    const keptTexts = [];
    const orderedTexts = [...G.texts].sort((a, b) => (a.str === 'DASH GRAZE' ? -1 : b.str === 'DASH GRAZE' ? 1 : 0));
    for (const tx of orderedTexts) {
      if (dist2(tx.x, tx.y, 300, 300) <= 60 * 60) continue;
      if (tx.str.startsWith('+') && G.pickups.some((p) => dist2(tx.x, tx.y, p.x, p.y) < 36 * 36)) continue;
      if (keptTexts.some((k) => dist2(tx.x, tx.y, k.x, k.y) < 68 * 68)) continue;
      keptTexts.push(tx);
    }
    G.texts = keptTexts;
    G.pickups = G.pickups.filter((p) => dist2(p.x, p.y, G.player.x, G.player.y) > 64 * 64);
    G.rings = G.rings.filter((r) => dist2(r.x, r.y, G.player.x, G.player.y) > 70 * 70);
    G.arcs.forEach((a) => { a.life = a.max || 0.34; });
    burst(760, 170, COLORS.gold, 22, 280, 0.7, 2.8);
    burst(720, 470, '#ff5d8f', 20, 260, 0.7, 2.6);
    ring(760, 170, COLORS.gold, 64, 0.5);
    ring(720, 470, '#ff5d8f', 58, 0.5);
    G.warps.push({ x: 760, y: 170, t: 0.08, amp: 18 }, { x: 720, y: 470, t: 0.08, amp: 16 });
    for (const e of G.enemies) {
      if (dist2(e.x, e.y, G.player.x, G.player.y - 44) < 82 * 82) e.x += e.x < G.player.x ? -96 : 96;
    }
    for (const b of G.barrels) b.flash = 0;
    scorch(760, 170, 32, 1.1);
    scorch(720, 470, 28, 1.0);
    G.flashTimer = 0;
    G.flashText = '';
    G.player.fireCd = 0.45;
  }

  if (kind === 'boss') {
    G.player.x = W / 2; G.player.y = 485; G.player.vx = 0; G.player.vy = 0;
    G.player.angle = -Math.PI / 2; G.player.shield = true; G.player.skillCd = 0;
    if (G.bossRef) {
      G.bossRef.x = W / 2; G.bossRef.y = 195; G.bossRef.phase = 2;
      G.bossRef.fireCd = 0; for (let i = 0; i < 36; i++) update(1 / 60);
      G.bossRef.x = W / 2; G.bossRef.y = 195; G.bossRef.phase = 2;
      G.bossRef.fireCd = 0; for (let i = 0; i < 14; i++) update(1 / 60);
    }
    G.player.x = W / 2; G.player.y = 485; G.player.vx = 0; G.player.vy = 0;
    G.player.angle = -Math.PI / 2; G.player.dead = false; G.player.hp = 64; G.player.invuln = 2.2; G.player.shield = true; G.player.skillCd = 0;
    usePilotSkill();
    for (const bm of G.beams) if (bm.owner === 'player') bm.hitTick = 1.5;
    G.bullets = G.bullets.filter((b) => Math.abs(b.x - W / 2) > 95);
    if (G.bossRef) {
      G.bossRef.x = W / 2; G.bossRef.y = 195;
      G.bossRef.hp = Math.round(G.bossRef.maxHp * 0.28);
      G.bossRef.phase = 2;
      G.bossRef.flash = 0;
      G.bossRef.fireCd = 0.25;
      G.slams = [{ x: 245, y: 415, r: 92, warnT: 0.35, maxWarn: 0.85, blastT: 0.35, maxBlast: 0.35, done: false }];
      G.beams.push({ owner: 'boss', x: W / 2, y: 195, angle: 0.56, sweepRate: 0.95, len: 640, width: 22, warnT: 0.45, maxWarn: 0.85, life: 1.05, max: 1.05, color: '#ff3b5c', hitTick: 0 });
    }
    for (const b of G.barrels) b.flash = 0;
    scorch(245, 415, 36, 1.1);
    G.flashTimer = 0;
    G.flashText = '';
    G.player.fireCd = 0.45;
    burst(W / 2, 240, '#ff9d4d', 18, 220, 0.4, 2.4);
    G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > 68 * 68);
    G.ebullets.push({ x: G.player.x + 68, y: G.player.y - 42, vx: -90, vy: 110, life: 4, grazed: false });
    G.texts = G.texts.filter((tx) => dist2(tx.x, tx.y, G.player.x, G.player.y) > 95 * 95);
    G.texts.push({ x: W / 2 + 78, y: 175, vy: -36, life: 0.65, max: 0.65, str: '24!', color: '#ff9d3b', size: 18 });
  }

  if (kind === 'play' || kind === 'boss') {
    const s = spawnEnemy(kind === 'boss' ? 'weaver' : 'chaser');
    s.x = 135; s.y = 148; s.spawnT = 0.3;
  }
}

// Title attract mode: a silent autopilot skirmish behind the wordmark.
export function initTitleDemo() {
  resetGame();
  G.state = 'title';
  G.wave = 3;
  G.waveState = 'fighting';
  G.autopilot = true;
  G.lives = 99;
  G.player.weapon = 4;
  const types = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'chaser', 'lancer', 'dart', 'weaver', 'chaser'];
  types.forEach((type, i) => {
    const e = spawnEnemy(type);
    const a = (i / types.length) * Math.PI * 2;
    e.x = clamp(W / 2 + Math.cos(a) * 320, 50, W - 50);
    e.y = clamp(H / 2 + Math.sin(a) * 220, 110, H - 80);
    e.spawnT = 0;
  });
  for (let i = 0; i < 130; i++) update(1 / 60);
  G.score = 0; G.combo = 0; G.comboTimer = 0;
  G.state = 'title';
}
