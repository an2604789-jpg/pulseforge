// Fixed-step simulation orchestration: waves, actors, bullets and pickups.
import { W, H, PLAYER, COMBO, ENEMIES, WAVE, PICKUPS, COLORS, ARENA, ARENA_B } from './config.js';
import { G, rand, clamp, dist2, addScore, flash } from './state.js';
import { offerOverclock, chooseOverclock, damageEnemy, hurtPlayer, applyPickup } from './combat.js';
import { spawnEnemy, updateEnemy } from './enemies.js';
import { updatePlayer } from './player.js';
import { burst } from './effects.js';

export function update(dt) {
  G.elapsed += dt;
  G.audio.intensity = clamp(0.15 + G.wave * 0.06 + (G.bossRef ? 0.35 : 0) + G.enemies.length * 0.012, 0, 1);

  // The combo clock pauses while drafting or during the wave banner,
  // so reading overclock cards never breaks a chain by itself.
  if (G.comboTimer > 0 && G.waveState !== 'choice' && G.waveState !== 'banner') {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) G.combo = 0;
  }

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

  updatePlayer(dt);
  for (const e of G.enemies) if (!e.dead) updateEnemy(e, dt);
  G.enemies = G.enemies.filter((e) => !e.dead);

  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) continue;
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (dist2(b.x, b.y, e.x, e.y) < (e.radius + 4) ** 2 && b.lastHit !== e) {
        if (b.pierce > 0) { b.pierce--; b.lastHit = e; } else b.life = 0;
        G.shotsHit++;
        damageEnemy(e, PLAYER.bulletDamage * G.runStats.damageMul);
        burst(b.x, b.y, ENEMIES[e.type].color, 3, 140, 0.2, 1.8);
        G.audio.hit();
        break;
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
      hurtPlayer(10);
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
  for (const t of G.texts) { t.life -= dt; t.y += t.vy * dt; }
  G.texts = G.texts.filter((t) => t.life > 0);
  for (const s of G.stars) { s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = rand(0, W); } }

  G.shake = Math.max(0, G.shake - dt * 46);
  G.flashTimer = Math.max(0, G.flashTimer - dt);
}
