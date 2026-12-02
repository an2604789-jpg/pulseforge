// Interactive foundry arena hazards: explosive slag barrels and timed forge vents.
import { PLAYER, WAVE, ARENA, ARENA_B } from './config.js';
import { G, rand, clamp, dist2, addScore, flash } from './state.js';
import { burst, ring, scorch, capEffects } from './effects.js';
import { damageEnemy, hurtPlayer } from './combat.js';

function safeHazardPos(occupied) {
  for (let tries = 0; tries < 24; tries++) {
    const x = rand(ARENA.x + 86, ARENA.x + ARENA.w - 86);
    const y = rand(ARENA.y + 72, ARENA_B - 72);
    if (dist2(x, y, G.player.x, G.player.y) < 130 * 130) continue;
    if (occupied.some((o) => dist2(x, y, o.x, o.y) < 92 * 92)) continue;
    return { x, y };
  }
  return {
    x: clamp(G.player.x > 480 ? ARENA.x + 150 : ARENA.x + ARENA.w - 150, ARENA.x + 86, ARENA.x + ARENA.w - 86),
    y: clamp(G.player.y > 320 ? ARENA.y + 120 : ARENA_B - 120, ARENA.y + 72, ARENA_B - 72),
  };
}

export function spawnWaveHazards(wave) {
  G.barrels = [];
  G.vents = [];
  const occupied = [];
  const isBoss = wave % WAVE.bossEvery === 0;
  const barrelCount = isBoss ? 3 : clamp(2 + Math.floor(wave / 3), 2, 4);
  for (let i = 0; i < barrelCount; i++) {
    const pos = safeHazardPos(occupied);
    occupied.push(pos);
    G.barrels.push({ x: pos.x, y: pos.y, r: 16, hp: 3, maxHp: 3, flash: 0, dead: false });
  }
  const ventCount = isBoss ? 2 : (wave >= 3 ? 3 : 2);
  for (let i = 0; i < ventCount; i++) {
    const pos = safeHazardPos(occupied);
    occupied.push(pos);
    G.vents.push({ x: pos.x, y: pos.y, r: 42, phase: 'idle', timer: 1.8 + i * 2.1, dmgTick: 0 });
  }
}

export function damageBarrel(barrel, dmg) {
  if (!barrel || barrel.dead) return;
  barrel.hp -= dmg;
  barrel.flash = 0.08;
  if (barrel.hp > 0) return;

  barrel.dead = true;
  G.trainBoom = true;
  const blastR = 175;
  const blastR2 = blastR * blastR;
  const enemyDmg = 18 * (G.runStats?.damageMul ?? 1);
  let hitAny = false;
  for (const e of G.enemies) {
    if (!e.dead && e.spawnT <= 0 && dist2(barrel.x, barrel.y, e.x, e.y) <= (blastR + e.radius) ** 2) {
      hitAny = true;
      damageEnemy(e, enemyDmg);
    }
  }
  if (hitAny) addScore(150, barrel.x, barrel.y - 18);
  G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, barrel.x, barrel.y) > blastR2);
  for (const other of G.barrels) {
    if (!other.dead && other !== barrel && dist2(barrel.x, barrel.y, other.x, other.y) <= blastR2) {
      damageBarrel(other, 99);
    }
  }
  if (!G.player.dead && dist2(barrel.x, barrel.y, G.player.x, G.player.y) <= (72 + PLAYER.radius) ** 2) {
    hurtPlayer(12, 'SLAG BARREL BLAST', barrel.x, barrel.y, 'hazard');
  }
  G.warps.push({ x: barrel.x, y: barrel.y, t: 0, amp: 34 });
  scorch(barrel.x, barrel.y, 48, 1.35);
  ring(barrel.x, barrel.y, '#ff9d4d', blastR, 0.44);
  ring(barrel.x, barrel.y, '#ffffff', blastR * 0.56, 0.28);
  burst(barrel.x, barrel.y, '#ff9d4d', 30, 340, 0.65, 3.0);
  burst(barrel.x, barrel.y, '#ffd94d', 14, 240, 0.45, 2.4);
  capEffects();
  G.shake = Math.min(16, G.shake + 10);
  (G.audio.barrelBlast ? G.audio.barrelBlast() : G.audio.explosion(true));
  flash('SLAG BLAST');
}

export function updateHazards(dt) {
  for (const b of G.barrels) b.flash = Math.max(0, b.flash - dt);
  G.barrels = G.barrels.filter((b) => !b.dead);

  for (const v of G.vents) {
    v.timer -= dt;
    if (v.phase === 'idle' && v.timer <= 0) {
      v.phase = 'warn';
      v.timer = 1.3;
    } else if (v.phase === 'warn' && v.timer <= 0) {
      v.phase = 'erupt';
      v.timer = 1.1;
      v.dmgTick = 0;
      ring(v.x, v.y, '#ff9d4d', v.r + 12, 0.3);
      G.audio.ventErupt?.();
      capEffects();
    }
    if (v.phase === 'erupt') {
      v.dmgTick -= dt;
      if (v.dmgTick <= 0) {
        v.dmgTick = 0.25;
        for (const e of G.enemies) {
          if (!e.dead && e.spawnT <= 0 && dist2(v.x, v.y, e.x, e.y) <= (v.r + e.radius * 0.5) ** 2) {
            damageEnemy(e, 4, false);
          }
        }
        if (!G.player.dead && dist2(v.x, v.y, G.player.x, G.player.y) <= (v.r + PLAYER.radius * 0.4) ** 2) {
          hurtPlayer(10, 'FORGE VENT ERUPTION', v.x, v.y, 'hazard');
        }
      }
      if (v.timer <= 0) {
        v.phase = 'idle';
        v.timer = 5.2;
      }
    }
  }
}
