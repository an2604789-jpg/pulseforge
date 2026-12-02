// Fixed-step simulation orchestration: waves, actors, bullets and pickups.
import { W, H, PLAYER, COMBO, ENEMIES, WAVE, BOSS_ATTACKS, PICKUPS, COLORS, ARENA, ARENA_B, waveScaling } from './config.js';
import { G, rand, clamp, dist2, addScore, flash } from './state.js';
import { offerOverclock, chooseOverclock, damageEnemy, hurtPlayer, applyPickup } from './combat.js';
import { spawnEnemy, updateEnemy } from './enemies.js';
import { updatePlayer } from './player.js';
import { burst, ring, scorch, capEffects } from './effects.js';
import { updateHazards, damageBarrel } from './hazards.js';
import { updateTraining } from './training.js';

function pointToSegDist2(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1;
  const wx = px - x1, wy = py - y1;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return { d2: dist2(px, py, x1, y1), cx: x1, cy: y1 };
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return { d2: dist2(px, py, x2, y2), cx: x2, cy: y2 };
  const t = c1 / c2;
  const cx = x1 + t * vx, cy = y1 + t * vy;
  return { d2: dist2(px, py, cx, cy), cx, cy };
}

export function update(dt) {
  G.elapsed += dt;
  if (G.gateT > 0) G.gateT = Math.max(0, G.gateT - dt);
  G.audio.intensity = clamp(0.15 + G.wave * 0.06 + (G.bossRef ? 0.35 : 0) + G.enemies.length * 0.012, 0, 1);

  if (G.comboTimer > 0 && G.waveState !== 'choice' && G.waveState !== 'banner') {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) G.combo = 0;
  }

  if (G.mode !== 'training') {
    if (G.waveState === 'banner') {
      G.bannerTimer -= dt;
      if (G.bannerTimer <= 0) G.waveState = 'spawning';
    } else if (G.waveState === 'spawning') {
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0 && G.spawnQueue.length > 0 && G.enemies.length < WAVE.maxAlive) {
        spawnEnemy(G.spawnQueue.shift());
        G.spawnTimer = WAVE.spawnInterval * rand(0.6, 1.2);
      }
      if (G.spawnQueue.length === 0) G.waveState = 'fighting';
    } else if (G.waveState === 'fighting' && G.enemies.length === 0) {
      addScore(WAVE.clearBonus + G.wave * 50, W / 2, H / 2 - 40);
      flash('WAVE CLEAR');
      G.audio.waveClear();
      offerOverclock();
    } else if (G.waveState === 'choice') {
      G.choiceT += dt;
      if (G.autopilot && G.choiceT > 0.8) chooseOverclock(0);
    }
  }

  updatePlayer(dt);
  updateHazards(dt);
  for (const e of G.enemies) if (!e.dead) updateEnemy(e, dt);
  G.enemies = G.enemies.filter((e) => !e.dead);
  if (G.mode === 'training') updateTraining(dt);

  const scale = waveScaling(G.wave);
  for (const s of G.slams) {
    if (!s.done) {
      s.warnT -= dt;
      if (s.warnT <= 0) {
        s.done = true;
        if (!G.player.dead && dist2(s.x, s.y, G.player.x, G.player.y) < (s.r + PLAYER.radius * 0.5) ** 2) {
          hurtPlayer(Math.round(BOSS_ATTACKS.slamDamage * scale.dmgMul), 'WARDEN HAMMER SLAM', s.x, s.y, 'slam');
        }
        const sp = 175 * scale.bulletSpeedMul;
        const sdmg = Math.round(10 * scale.dmgMul);
        for (let i = 0; i < BOSS_ATTACKS.slamProjectiles; i++) {
          const a = (i / BOSS_ATTACKS.slamProjectiles) * Math.PI * 2;
          G.ebullets.push({ x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4, grazed: false, dmg: sdmg, source: 'WARDEN HAMMER SHOCKWAVE' });
        }
        for (const br of G.barrels) {
          if (!br.dead && dist2(br.x, br.y, s.x, s.y) < (s.r + 24) ** 2) damageBarrel(br, 4);
        }
        G.warps.push({ x: s.x, y: s.y, t: 0, amp: 28 });
        scorch(s.x, s.y, s.r * 0.65, 1.35);
        ring(s.x, s.y, '#ff9d4d', s.r * 1.25, 0.4);
        burst(s.x, s.y, '#ff5d8f', 20, 260, 0.45, 2.6);
        capEffects();
        G.shake = Math.min(16, G.shake + 7);
        (G.audio.bossSlam ? G.audio.bossSlam() : G.audio.explosion(true));
      }
    } else {
      s.blastT -= dt;
    }
  }
  G.slams = G.slams.filter((s) => !s.done || s.blastT > 0);

  for (const bm of G.beams) {
    if (bm.owner === 'player') {
      bm.x = G.player.x;
      bm.y = G.player.y;
      bm.angle = G.player.angle;
      bm.life -= dt;
      bm.hitTick -= dt;
      const ex = bm.x + Math.cos(bm.angle) * bm.len;
      const ey = bm.y + Math.sin(bm.angle) * bm.len;
      const purgeR2 = (bm.width * 0.5 + 6) ** 2;
      for (const b of G.ebullets) {
        if (b.life > 0 && pointToSegDist2(b.x, b.y, bm.x, bm.y, ex, ey).d2 <= purgeR2) b.life = 0;
      }
      if (bm.hitTick <= 0) {
        bm.hitTick = 0.08;
        const tickDmg = (4.2 + (G.runStats.skillTier ?? 0) * 1.4) * G.runStats.damageMul;
        for (const e of G.enemies) {
          if (!e.dead && e.spawnT <= 0 && pointToSegDist2(e.x, e.y, bm.x, bm.y, ex, ey).d2 <= (bm.width * 0.5 + e.radius) ** 2) {
            damageEnemy(e, tickDmg, false);
          }
        }
        for (const br of G.barrels) {
          if (!br.dead && pointToSegDist2(br.x, br.y, bm.x, bm.y, ex, ey).d2 <= (bm.width * 0.5 + br.r) ** 2) {
            damageBarrel(br, 2);
          }
        }
      }
    } else {
      if (!G.bossRef || G.bossRef.dead) { bm.life = 0; continue; }
      bm.x = G.bossRef.x;
      bm.y = G.bossRef.y;
      if (bm.warnT > 0) {
        bm.warnT -= dt;
      } else {
        bm.life -= dt;
        bm.angle += bm.sweepRate * dt;
        bm.hitTick -= dt;
        if (!G.player.dead && bm.hitTick <= 0) {
          const ex = bm.x + Math.cos(bm.angle) * bm.len;
          const ey = bm.y + Math.sin(bm.angle) * bm.len;
          const seg = pointToSegDist2(G.player.x, G.player.y, bm.x, bm.y, ex, ey);
          if (seg.d2 <= (bm.width * 0.5 + PLAYER.radius) ** 2) {
            bm.hitTick = 0.35;
            hurtPlayer(Math.round(BOSS_ATTACKS.sweepDamage * scale.dmgMul), 'WARDEN LAVA SWEEP', seg.cx, seg.cy, 'beam');
          }
        }
      }
    }
  }
  G.beams = G.beams.filter((bm) => bm.life > 0);

  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) continue;
    let spent = false;
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (dist2(b.x, b.y, e.x, e.y) < (e.radius + 4) ** 2 && b.lastHit !== e) {
        if (b.pierce > 0) { b.pierce--; b.lastHit = e; } else { b.life = 0; spent = true; }
        G.shotsHit++;
        damageEnemy(e, PLAYER.bulletDamage * G.runStats.damageMul);
        burst(b.x, b.y, ENEMIES[e.type].color, 3, 140, 0.2, 1.8);
        G.audio.hit();
        break;
      }
    }
    if (!spent && b.life > 0) {
      for (const br of G.barrels) {
        if (br.dead || b.lastHit === br) continue;
        if (dist2(b.x, b.y, br.x, br.y) < (br.r + 4) ** 2) {
          if (b.pierce > 0) { b.pierce--; b.lastHit = br; } else b.life = 0;
          G.shotsHit++;
          damageBarrel(br, PLAYER.bulletDamage * G.runStats.damageMul);
          burst(b.x, b.y, '#ff9d4d', 3, 140, 0.2, 1.8);
          G.audio.hit();
          break;
        }
      }
    }
  }
  G.bullets = G.bullets.filter((b) => b.life > 0 && b.x > ARENA.x - 6 && b.x < ARENA.x + ARENA.w + 6 && b.y > ARENA.y - 6 && b.y < ARENA_B + 6);

  for (const b of G.ebullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || G.player.dead) continue;
    const d2 = dist2(b.x, b.y, G.player.x, G.player.y);
    // Dashing or invulnerable: the bullet passes through and can still graze.
    if (d2 < (PLAYER.radius + 4) ** 2 && G.player.dashT <= 0 && G.player.invuln <= 0) {
      b.life = 0;
      hurtPlayer(b.dmg ?? Math.round(10 * scale.dmgMul), b.source ?? 'ENEMY PLASMA BOLT', b.x, b.y, 'bullet');
    } else if (!b.grazed && d2 < COMBO.grazeRadius ** 2) {
      b.grazed = true;
      G.grazes++;
      G.combo += 1;
      G.comboTimer = Math.max(G.comboTimer, 1.2);
      const dashing = G.player.dashT > 0;
      addScore(dashing ? COMBO.dashGrazePoints : COMBO.grazePoints, G.player.x, G.player.y - 26);
      if (dashing) G.texts.push({ x: G.player.x, y: G.player.y - 44, vy: -40, life: 0.8, max: 0.8, str: 'DASH GRAZE', color: COLORS.player, size: 13 });
      G.arcs.push({ x1: G.player.x, y1: G.player.y, x2: b.x, y2: b.y, life: 0.32 });
      if (G.runStats.grazeCharge && ++G.grazeChargeCount >= 8) { // GRAZE CHARGE overclock
        G.grazeChargeCount = 0;
        G.player.bombs = Math.min(PLAYER.maxBombs, G.player.bombs + 1);
        flash('BOMB +1');
      }
      G.audio.graze();
    }
  }
  G.ebullets = G.ebullets.filter((b) => b.life > 0 && b.x > ARENA.x - 6 && b.x < ARENA.x + ARENA.w + 6 && b.y > ARENA.y - 6 && b.y < ARENA_B + 6);

  for (const p of G.pickups) {
    p.t += dt; p.life -= dt;
    const d2 = dist2(p.x, p.y, G.player.x, G.player.y);
    const magnetR = G.player.magnetT > 0 ? 420 : PICKUPS.magnetRadius;
    if (!G.player.dead && d2 < magnetR ** 2) {
      const d = Math.sqrt(d2) || 1;
      p.vx += ((G.player.x - p.x) / d) * 900 * dt;
      p.vy += ((G.player.y - p.y) / d) * 900 * dt;
    }
    p.vx *= Math.exp(-2.2 * dt); p.vy *= Math.exp(-2.2 * dt);
    p.x = clamp(p.x + p.vx * dt, ARENA.x + 12, ARENA.x + ARENA.w - 12);
    p.y = clamp(p.y + p.vy * dt, ARENA.y + 12, ARENA_B - 12);
    if (!G.player.dead && d2 < (PICKUPS.radius + PLAYER.radius + 4) ** 2) {
      p.life = 0;
      applyPickup(p.kind);
    }
  }
  G.pickups = G.pickups.filter((p) => p.life > 0);

  for (const p of G.particles) {
    p.life -= dt;
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp; p.vy *= damp;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const w of G.warps) w.t += dt;
  G.warps = G.warps.filter((w) => w.t < 0.9);
  for (const a of G.arcs) a.life -= dt;
  G.arcs = G.arcs.filter((a) => a.life > 0);
  for (const r of G.rings) { r.life -= dt; r.r += (r.maxR - r.r) * Math.min(1, dt * 9); }
  G.rings = G.rings.filter((r) => r.life > 0);
  for (const d of G.decals) d.life -= dt;
  G.decals = G.decals.filter((d) => d.life > 0);
  for (const t of G.texts) { t.life -= dt; t.y += t.vy * dt; }
  G.texts = G.texts.filter((t) => t.life > 0);
  for (const s of G.stars) { s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = rand(0, W); } }

  G.shake = Math.max(0, G.shake - dt * 46);
  G.flashTimer = Math.max(0, G.flashTimer - dt);
}
