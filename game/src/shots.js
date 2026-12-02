// Screenshot staging and the title attract-mode demo. Both reuse the live
// simulation so captured frames show real gameplay states.
import { W, H, COLORS, ARENA_B } from './config.js';
import { G, clamp, dist2 } from './state.js';
import { resetGame } from './run.js';
import { update } from './update.js';
import { spawnEnemy } from './enemies.js';
import { burst, ring } from './effects.js';
import { OVERCLOCKS } from './combat.js';

export function stageShot(kind) {
  resetGame();
  G.autopilot = true;
  if (kind === 'title') {
    initTitleDemo(); // the same attract skirmish a real player sees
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
    G.hiScore = 68930;
    return;
  }
  G.state = 'playing';
  G.waveState = 'fighting';
  if (kind === 'play') {
    G.wave = 6;
    G.score = 54200; G.combo = 54; G.comboTimer = 2.6; G.kills = 88;
    G.runStats.damageMul = 1.56; G.runStats.pierce = 1; G.runStats.trailBlaze = true;
    G.player.x = W / 2; G.player.y = H * 0.62;
    G.player.weapon = 5; G.player.hp = 82; G.player.bombs = 3; G.lives = 2;
    const ringTypes = ['chaser', 'dart', 'weaver', 'shooter', 'splitter', 'shooter', 'lancer', 'dart', 'weaver', 'chaser', 'splitter', 'shooter', 'dart', 'chaser', 'weaver', 'lancer', 'shooter', 'chaser'];
    ringTypes.forEach((type, i) => {
      const e = spawnEnemy(type);
      const a = (i / ringTypes.length) * Math.PI * 2;
      const r = 300 + (i % 3) * 55;
      e.x = clamp(G.player.x + Math.cos(a) * r, 45, W - 45);
      e.y = clamp(G.player.y + Math.sin(a) * r * 0.7, 80, ARENA_B - 40);
      e.spawnT = 0;
    });
    const tank = spawnEnemy('tank'); tank.x = 170; tank.y = 150; tank.spawnT = 0;
    const elite = spawnEnemy('weaver'); elite.x = 790; elite.y = 170; elite.spawnT = 0;
    if (!elite.elite) { elite.elite = true; elite.hp *= 3; elite.maxHp = elite.hp; elite.radius *= 1.28; }
    G.spawnQueue = ['chaser', 'dart', 'weaver', 'chaser'];
    G.waveState = 'spawning';
    G.pickups.push({ x: 270, y: 280, vx: 0, vy: 0, kind: 'weapon', life: 9, t: 1 });
    G.pickups.push({ x: 660, y: 310, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
  } else if (kind === 'boss') {
    G.wave = 5;
    G.score = 47200; G.combo = 34; G.comboTimer = 2.7; G.kills = 96;
    G.runStats.damageMul = 1.56; G.runStats.pierce = 1; G.runStats.trailBlaze = true;
    G.player.weapon = 4; G.player.hp = 64; G.player.bombs = 2; G.lives = 1; G.player.shield = true;
    G.player.dashT = 0.12; G.player.vx = 420; G.player.vy = -260;
    const boss = spawnEnemy('boss');
    boss.x = W / 2; boss.y = 185; boss.hp = Math.round(boss.maxHp * 0.28); boss.phase = 2; boss.fireCd = 0.05;
    const eliteChaser = spawnEnemy('chaser');
    if (!eliteChaser.elite) { eliteChaser.elite = true; eliteChaser.hp *= 3; eliteChaser.maxHp = eliteChaser.hp; eliteChaser.radius *= 1.28; }
    spawnEnemy('dart'); spawnEnemy('shooter'); spawnEnemy('lancer');
  } else if (kind === 'choice') {
    // The overclock draft: three mechanism cards over a quiet field.
    G.wave = 4;
    G.score = 27400; G.combo = 38; G.comboTimer = 2.4; G.kills = 61;
    G.player.x = W / 2; G.player.y = H * 0.78;
    G.player.weapon = 4; G.player.hp = 88; G.player.bombs = 3; G.lives = 2;
    G.runStats.damageMul = 1.25; G.runStats.pierce = 1;
    G.choiceOptions = OVERCLOCKS.filter((o) => ['piercing', 'trailblaze', 'grazecharge'].includes(o.id));
    G.choiceT = 0.3;
    G.waveState = 'choice';
    // Real drafts happen on a cleared field: only fading rings and loot remain.
    ring(240, 200, COLORS.gold, 90, 0.8);
    ring(720, 220, COLORS.player, 70, 0.8);
    burst(240, 200, COLORS.gold, 14, 200, 0.7, 2.4);
    burst(720, 220, COLORS.player, 12, 180, 0.7, 2.2);
    G.pickups.push({ x: 180, y: 470, vx: 0, vy: 0, kind: 'heal', life: 9, t: 1 });
    G.pickups.push({ x: 790, y: 460, vx: 0, vy: 0, kind: 'star', life: 9, t: 2 });
    G.autopilot = false; // hold the draft open for the shot
    return;
  }
  // Pre-roll the live simulation so the first frame is already mid-action.
  const preRoll = kind === 'boss' ? 110 : 120;
  for (let i = 0; i < preRoll; i++) update(1 / 60);
  if (kind === 'play') {
    G.combo = 54; G.comboTimer = 2.6;
    G.player.x = 390; G.player.y = 405; G.player.angle = -0.65;
    G.player.vx = 300; G.player.vy = -180;
    G.player.dashT = 0.14;
    G.player.fireCd = 0.06;
    // One lancer caught mid-windup, aimed at the ship's final position.
    const lancer = G.enemies.find((e) => e.type === 'lancer' && !e.dead);
    if (lancer) {
      lancer.x = G.player.x - 230; lancer.y = G.player.y - 120;
      lancer.mode = 'windup'; lancer.modeT = 0.5;
      lancer.dashA = Math.atan2(G.player.y - lancer.y, G.player.x - lancer.x);
    }
    // Real graze: live-speed bullets crossing the graze ring while dashing,
    // staggered so each popup lands on its own spot.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      G.ebullets.push({
        x: G.player.x + Math.cos(a) * 30, y: G.player.y + Math.sin(a) * 30,
        vx: -Math.sin(a) * 230, vy: Math.cos(a) * 230, life: 3, grazed: false,
      });
      update(1 / 60);
      update(1 / 60);
    }
    const keptTexts = [];
    const orderedTexts = [...G.texts].sort((a, b) => (a.str === 'DASH GRAZE' ? -1 : b.str === 'DASH GRAZE' ? 1 : 0));
    for (const tx of orderedTexts) {
      if (dist2(tx.x, tx.y, 300, 300) <= 60 * 60) continue;
      if (tx.str.startsWith('+') && G.pickups.some((p) => dist2(tx.x, tx.y, p.x, p.y) < 36 * 36)) continue;
      if (keptTexts.some((k) => dist2(tx.x, tx.y, k.x, k.y) < 68 * 68)) continue;
      keptTexts.push(tx);
    }
    G.texts = keptTexts;
    G.flashTimer = 0;
    G.pickups = G.pickups.filter((p) => dist2(p.x, p.y, G.player.x, G.player.y) > 64 * 64);
    G.rings = G.rings.filter((r) => dist2(r.x, r.y, G.player.x, G.player.y) > 70 * 70);
    G.arcs.forEach((a) => { a.life = 0.32; });
    burst(760, 170, COLORS.gold, 22, 280, 0.7, 2.8);
    burst(720, 470, '#ff5d8f', 20, 260, 0.7, 2.6);
    ring(760, 170, COLORS.gold, 64, 0.5);
    ring(720, 470, '#ff5d8f', 58, 0.5);
    G.warps.push({ x: 760, y: 170, t: 0.08, amp: 18 }, { x: 720, y: 470, t: 0.08, amp: 16 });
    for (const e of G.enemies) {
      if (dist2(e.x, e.y, G.player.x, G.player.y - 44) < 82 * 82) e.x += e.x < G.player.x ? -96 : 96;
    }
  }
  if (kind === 'boss') {
    G.player.x = W / 2; G.player.y = 470; G.player.vx = 0; G.player.vy = 0; G.player.shield = true;
    // Two more real volleys so the barrage reads at full density.
    if (G.bossRef) { G.bossRef.x = W / 2; G.bossRef.y = 195; G.bossRef.fireCd = 0; for (let i = 0; i < 36; i++) update(1 / 60); G.bossRef.x = W / 2; G.bossRef.y = 195; G.bossRef.fireCd = 0; for (let i = 0; i < 14; i++) update(1 / 60); }
    G.player.x = W / 2; G.player.y = 470; G.player.vx = 0; G.player.vy = 0;
    G.player.dead = false; G.player.hp = 60; G.player.invuln = 2.2; G.player.shield = true;
    G.flashTimer = 0;
    if (G.bossRef) { // mid-fight frame: centered boss at half health, no white flash
      G.bossRef.x = W / 2; G.bossRef.y = 195;
      G.bossRef.hp = Math.round(G.bossRef.maxHp * 0.55);
      G.bossRef.phase = 1;
      G.bossRef.flash = 0;
      G.bossRef.fireCd = 2; // hold fire so the captured frame stays as staged
    }
    burst(G.player.x + 18, 252, '#ff4d94', 12, 200, 0.35, 2.2);
    burst(G.player.x - 22, 258, '#ffd7e6', 8, 170, 0.3, 2);
    G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > 68 * 68);
    G.texts = G.texts.filter((tx) => dist2(tx.x, tx.y, G.player.x, G.player.y) > 95 * 95);
  }
  if (kind === 'play' || kind === 'boss') { // one spawn telegraph, away from elites
    const s = spawnEnemy(kind === 'boss' ? 'weaver' : 'chaser');
    s.x = 140; s.y = 150; s.spawnT = 0.3;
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
