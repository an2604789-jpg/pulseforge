// Combat rules: overclock drafts, pickups, weapons, damage and respawn.
import { PLAYER, WEAPONS, COMBO, ENEMIES, ELITE, PICKUPS, COLORS, CAMPAIGN_WAVES } from './config.js';
import { G, rand, randInt, rng, dist2, comboMultiplier, addScore, flash, newPlayer } from './state.js';
import { burst, ring, explodeEnemy } from './effects.js';
import { spawnEnemy } from './enemies.js';
import { nextWave } from './waves.js';
import { getPilot } from './pilots.js';
import { damageBarrel } from './hazards.js';

export const OVERCLOCKS = [
  { id: 'firepower', name: 'FIREPOWER', desc: '+25% bullet damage', apply() { G.runStats.damageMul *= 1.25; } },
  { id: 'thrusters', name: 'THRUSTERS', desc: '+8% speed, faster dash', apply() { G.runStats.speedMul *= 1.08; G.runStats.dashCdMul *= 0.85; } },
  { id: 'plating', name: 'PLATING', desc: '+20 max hull, repair 20', apply() { G.runStats.maxHpBonus += 20; G.player.maxHp += 20; G.player.hp = Math.min(G.player.maxHp, G.player.hp + 20); } },
  { id: 'arsenal', name: 'ARSENAL', desc: 'weapon up (or +250 pts)', apply() { if (G.player.weapon < 5) G.player.weapon++; else addScore(250, G.player.x, G.player.y - 24); } },
  { id: 'ordnance', name: 'ORDNANCE', desc: '+1 bomb, shield up', apply() { G.player.bombs = Math.min(PLAYER.maxBombs, G.player.bombs + 1); G.player.shield = true; } },
  // Mechanism and skill-upgrade cards: these reshape how the run plays.
  { id: 'piercing', name: 'PIERCING ROUNDS', desc: 'bullets pierce +1 enemy', apply() { G.runStats.pierce += 1; } },
  { id: 'trailblaze', name: 'TRAIL BLAZE', desc: 'dash leaves burning trail', apply() { G.runStats.trailBlaze = true; } },
  { id: 'grazecharge', name: 'GRAZE CHARGE', desc: 'every 8 grazes: +1 bomb', apply() { G.runStats.grazeCharge = true; } },
  { id: 'skillboost', name: 'CORE OVERDRIVE', desc: 'skill +1 tier, -20% cooldown', tag: 'SKILL', apply() { G.runStats.skillTier += 1; G.runStats.skillCdMul = Math.max(0.4, G.runStats.skillCdMul * 0.8); G.player.skillCdMax = getPilot(G.pilotId).skillCd * G.runStats.skillCdMul; } },
  { id: 'slagdet', name: 'SLAG SYNERGY', desc: '+15% dmg & skill +1 tier', tag: 'SKILL', apply() { G.runStats.damageMul *= 1.15; G.runStats.skillTier += 1; } },
];

export function offerOverclock() {
  // One-time mechanism cards leave the pool once owned.
  const pool = OVERCLOCKS.filter((o) =>
    !(o.id === 'trailblaze' && G.runStats.trailBlaze) &&
    !(o.id === 'grazecharge' && G.runStats.grazeCharge));
  G.choiceOptions = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    G.choiceOptions.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
  }
  G.choiceT = 0;
  G.waveState = 'choice';
  G.ebullets = []; // drafting happens on a safe field
  flash('CHOOSE OVERCLOCK');
}

export function chooseOverclock(i) {
  if (G.waveState !== 'choice' || !G.choiceOptions[i]) return;
  const pick = G.choiceOptions[i];
  pick.apply();
  flash(pick.name);
  G.audio.powerUp();
  ring(G.player.x, G.player.y, COLORS.gold, 90, 0.4);
  G.choiceOptions = [];
  nextWave();
}

export function dropPickup(x, y, force = false) {
  if (!force && rng() > PICKUPS.dropChance) return;
  const total = Object.values(PICKUPS.weights).reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  let kind = 'star';
  for (const k of PICKUPS.kinds) { roll -= PICKUPS.weights[k]; if (roll <= 0) { kind = k; break; } }
  G.pickups.push({ x, y, vx: rand(-30, 30), vy: rand(-30, 30), kind, life: PICKUPS.life, t: rand(0, 6) });
}

export function applyPickup(kind) {
  G.audio.pickup();
  if (kind === 'weapon') {
    if (G.player.weapon < 5) { G.player.weapon++; flash(`WEAPON LV ${G.player.weapon}`); G.audio.powerUp(); }
    else addScore(PICKUPS.starPoints, G.player.x, G.player.y - 24);
  } else if (kind === 'shield') { G.player.shield = true; flash('SHIELD UP'); }
  else if (kind === 'bomb') { G.player.bombs = Math.min(PLAYER.maxBombs, G.player.bombs + 1); flash('+1 BOMB'); }
  else if (kind === 'heal') { G.player.hp = Math.min(G.player.maxHp, G.player.hp + PICKUPS.healAmount); flash('HULL +30'); }
  else if (kind === 'magnet') { G.player.magnetT = PICKUPS.magnetTime; flash('MAGNET'); }
  else addScore(PICKUPS.starPoints, G.player.x, G.player.y - 24);
  burst(G.player.x, G.player.y, COLORS.gold, 10, 150, 0.4, 2);
}

// ---- combat ----------------------------------------------------------------
export function fireBullets() {
  const w = WEAPONS[G.player.weapon];
  const base = G.player.angle;
  for (let i = 0; i < w.streams; i++) {
    const off = w.streams === 1 ? 0 : (i / (w.streams - 1) - 0.5) * 2 * w.spread;
    const a = base + off;
    const side = (i - (w.streams - 1) / 2) * 7;
    G.bullets.push({
      x: G.player.x + Math.cos(base) * 14 - Math.sin(base) * side,
      y: G.player.y + Math.sin(base) * 14 + Math.cos(base) * side,
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      life: 1.1, pierce: G.runStats.pierce, lastHit: null,
    });
    G.shotsFired++;
  }
  G.audio.shoot();
  G.particles.push({ x: G.player.x + Math.cos(base) * 18, y: G.player.y + Math.sin(base) * 18, vx: Math.cos(base) * 60, vy: Math.sin(base) * 60, life: 0.08, max: 0.08, color: '#dffcff', size: 4, drag: 0 });
}

export function useBomb() {
  if (G.player.bombs <= 0 || G.player.dead) return;
  G.player.bombs--;
  G.audio.bomb();
  G.shake = 16;
  G.hitStop = 0.06;
  G.warps.push({ x: G.player.x, y: G.player.y, t: 0, amp: 44 });
  ring(G.player.x, G.player.y, '#ffffff', PLAYER.bombRadius, 0.45);
  ring(G.player.x, G.player.y, COLORS.player, PLAYER.bombRadius * 0.7, 0.35);
  burst(G.player.x, G.player.y, COLORS.player, 40, 420, 0.6, 3);
  for (const e of G.enemies) {
    if (dist2(e.x, e.y, G.player.x, G.player.y) < PLAYER.bombRadius * PLAYER.bombRadius) {
      damageEnemy(e, PLAYER.bombDamage);
    }
  }
  for (const br of G.barrels) {
    if (!br.dead && dist2(br.x, br.y, G.player.x, G.player.y) < PLAYER.bombRadius * PLAYER.bombRadius) {
      damageBarrel(br, PLAYER.bombDamage);
    }
  }
  G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > PLAYER.bombRadius * PLAYER.bombRadius);
}

export function damageEnemy(e, dmg, knockback = true) {
  e.hp -= dmg;
  e.flash = 0.08;
  // Coalesced comic damage popups: big hits show immediately, rapid fire batches every 0.14s.
  e.dmgAcc = (e.dmgAcc || 0) + dmg;
  const heavy = dmg >= 6 || e.hp <= 0;
  if (heavy || G.elapsed - (e.dmgAt || 0) >= 0.14) {
    const shown = Math.max(1, Math.round(e.dmgAcc));
    e.dmgAcc = 0;
    e.dmgAt = G.elapsed;
    G.texts.push({
      x: e.x + rand(-10, 10), y: e.y - e.radius - 6, vy: -52, life: 0.52, max: 0.52,
      str: shown >= 10 ? `${shown}!` : `${shown}`,
      color: shown >= 10 ? '#ff9d3b' : '#ffffff',
      size: shown >= 10 ? 17 : 13,
    });
    if (G.texts.length > 26) G.texts.shift();
  }
  if (knockback && e.type !== 'boss') { // knockback sells the hit
    const dx = e.x - G.player.x, dy = e.y - G.player.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx += (dx / d) * 55; e.vy += (dy / d) * 55;
  }
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    G.kills++;
    const prevMult = comboMultiplier();
    G.combo += COMBO.perKill;
    G.comboTimer = COMBO.window;
    const mult = comboMultiplier();
    if (mult > prevMult && mult >= 4) { flash(`COMBO x${mult}`); ring(G.player.x, G.player.y, COLORS.gold, 70, 0.35); }
    addScore(ENEMIES[e.type].score * (e.elite ? ELITE.scoreMul : 1), e.x, e.y);
    explodeEnemy(e);
    if (e.type === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const m = spawnEnemy('mini');
        m.x = e.x + rand(-14, 14); m.y = e.y + rand(-14, 14);
      }
    }
    if (e.type === 'boss') {
      G.bossRef = null;
      G.player.bombs = Math.min(PLAYER.maxBombs, G.player.bombs + 1);
      for (let i = 0; i < 3; i++) dropPickup(e.x + rand(-30, 30), e.y + rand(-30, 30), true);
      if (G.mode === 'campaign' && G.wave >= CAMPAIGN_WAVES) {
        if (!G.autopilot && G.score > G.hiScore) {
          G.hiScore = G.score;
          try { localStorage.setItem('pulseforge-hiscore', String(G.hiScore)); } catch { /* storage unavailable */ }
        }
        G.enemies = []; G.ebullets = [];
        G.state = 'victory';
        G.audio.waveClear(); G.audio.powerUp();
        flash('FORGE CONQUERED!');
      } else {
        flash('WARDEN DOWN');
      }
    } else {
      dropPickup(e.x, e.y, e.elite);
    }
  }
}

export function recordDeathCause(label, x = G.player.x, y = G.player.y, kind = 'hazard') {
  G.deathCause = { label, x, y, kind };
}

export function hurtPlayer(dmg, causeLabel = 'ENEMY FIRE', srcX = G.player.x, srcY = G.player.y, srcKind = 'bullet') {
  if (G.player.invuln > 0 || G.player.dashT > 0 || G.player.dead) return;
  recordDeathCause(causeLabel, srcX, srcY, srcKind);
  if (G.player.shield) {
    G.player.shield = false;
    G.player.invuln = PLAYER.invulnAfterHit;
    ring(G.player.x, G.player.y, COLORS.player, 60, 0.3);
    G.audio.hit();
    flash('SHIELD DOWN');
    return;
  }
  G.player.hp -= dmg;
  if (G.mode === 'training' && G.player.hp < 30) G.player.hp = 30;
  G.player.invuln = PLAYER.invulnAfterHit;
  G.combo = Math.floor(G.combo / 2);
  G.shake = Math.min(16, G.shake + 6);
  burst(G.player.x, G.player.y, COLORS.player, 16, 240, 0.5, 2.6);
  G.audio.playerHit();
  if (G.player.hp <= 0) killPlayer();
}

export function killPlayer() {
  burst(G.player.x, G.player.y, COLORS.player, 60, 380, 0.9, 3.2);
  burst(G.player.x, G.player.y, '#ffffff', 20, 200, 0.5, 2);
  ring(G.player.x, G.player.y, COLORS.player, 130, 0.5);
  G.audio.explosion(true);
  G.shake = 18;
  G.lives--;
  if (G.lives < 0) {
    if (!G.autopilot && G.score > G.hiScore) {
      G.hiScore = G.score;
      try { localStorage.setItem('pulseforge-hiscore', String(G.hiScore)); } catch { /* storage unavailable */ }
    }
    G.state = 'gameover';
    G.audio.gameOver();
    G.audio.stopMusic();
  } else {
    G.player.dead = true;
    G.player.respawnT = 1.1;
    flash(G.lives === 0 ? 'LAST SHIP' : `${G.lives + 1} SHIPS LEFT`);
  }
}

export function respawnPlayer() {
  const keepWeapon = Math.max(1, G.player.weapon - 1);
  const bombs = G.player.bombs;
  G.player = newPlayer();
  G.player.weapon = keepWeapon;
  G.player.bombs = bombs;
  G.player.invuln = 2.2;
  ring(G.player.x, G.player.y, getPilot(G.pilotId).color, 80, 0.4);
}
