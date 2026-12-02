// Player movement, dash/trail handling and firing cadence.
import { W, H, PLAYER, WEAPONS, COLORS, ARENA, ARENA_B } from './config.js';
import { G, rand, clamp, dist2, rng } from './state.js';
import { burst } from './effects.js';
import { fireBullets, useBomb, damageEnemy, respawnPlayer } from './combat.js';
import { getPilot, usePilotSkill } from './pilots.js';

export function updatePlayer(dt) {
  if (G.player.dead) {
    G.player.respawnT -= dt;
    if (G.player.respawnT <= 0) respawnPlayer();
    return;
  }
  let mx = 0, my = 0;
  if (G.autopilot) {
    const t = G.elapsed * 0.7;
    mx = Math.cos(t) * 0.8 + ((W / 2 - G.player.x) / W) * 1.6;
    my = Math.sin(t * 1.3) * 0.8 + ((H * 0.55 - G.player.y) / H) * 1.6;
    let best = G.bossRef && !G.bossRef.dead ? G.bossRef : null, bd = Infinity;
    if (!best) for (const e of G.enemies) { const d = dist2(e.x, e.y, G.player.x, G.player.y); if (d < bd) { bd = d; best = e; } }
    if (best) { G.mouse.x = best.x; G.mouse.y = best.y; }
    if (rng() < dt * 0.25) G.dashQueued = true;
  } else {
    if (G.keys.has('a') || G.keys.has('arrowleft')) mx -= 1;
    if (G.keys.has('d') || G.keys.has('arrowright')) mx += 1;
    if (G.keys.has('w') || G.keys.has('arrowup')) my -= 1;
    if (G.keys.has('s') || G.keys.has('arrowdown')) my += 1;
  }
  const len = Math.hypot(mx, my) || 1;
  G.player.angle = Math.atan2(G.mouse.y - G.player.y, G.mouse.x - G.player.x);

  G.player.dashCd = Math.max(0, G.player.dashCd - dt);
  G.player.skillCd = Math.max(0, G.player.skillCd - dt);
  G.player.invuln = Math.max(0, G.player.invuln - dt);
  G.player.magnetT = Math.max(0, G.player.magnetT - dt);
  G.player.fireCd = Math.max(0, G.player.fireCd - dt);

  if (G.dashQueued) {
    G.dashQueued = false;
    if (G.player.dashCd <= 0 && G.player.dashT <= 0) {
      G.player.dashT = PLAYER.dashTime;
      G.player.dashCdMax = PLAYER.dashCooldown * G.runStats.dashCdMul;
      G.player.dashCd = G.player.dashCdMax;
      const dx = mx !== 0 || my !== 0 ? mx / len : Math.cos(G.player.angle);
      const dy = mx !== 0 || my !== 0 ? my / len : Math.sin(G.player.angle);
      G.player.vx = dx * PLAYER.dashSpeed;
      G.player.vy = dy * PLAYER.dashSpeed;
      G.trainDashed = true;
      G.audio.dash();
      burst(G.player.x, G.player.y, getPilot(G.pilotId).color, 8, 120, 0.3, 2);
    }
  }
  if (G.bombQueued) { G.bombQueued = false; useBomb(); }
  if (G.skillQueued) { G.skillQueued = false; usePilotSkill(); }

  if (G.player.dashT > 0) {
    G.player.dashT -= dt;
    G.particles.push({ x: G.player.x, y: G.player.y, vx: -G.player.vx * 0.12, vy: -G.player.vy * 0.12, life: 0.28, max: 0.28, color: getPilot(G.pilotId).color, size: 5, drag: 1 });
  } else {
    G.player.vx += (mx / len) * PLAYER.accel * dt;
    G.player.vy += (my / len) * PLAYER.accel * dt;
    const damp = Math.exp(-PLAYER.friction * dt);
    G.player.vx *= damp; G.player.vy *= damp;
    const sp = Math.hypot(G.player.vx, G.player.vy);
    const cap = PLAYER.speed * G.runStats.speedMul;
    if (sp > cap) { G.player.vx *= cap / sp; G.player.vy *= cap / sp; }
  }
  G.player.x = clamp(G.player.x + G.player.vx * dt, ARENA.x + 14, ARENA.x + ARENA.w - 14);
  G.player.y = clamp(G.player.y + G.player.vy * dt, ARENA.y + 14, ARENA_B - 14);
  // Dash afterimages; with TRAIL BLAZE they burn enemies that cross them.
  if (G.player.dashT > 0) G.player.trail.push({ x: G.player.x, y: G.player.y, angle: G.player.angle, life: 0.45 });
  const burned = new Set(); // one burn tick per enemy per frame, no knockback
  for (const tp of G.player.trail) {
    tp.life -= dt;
    if (G.runStats.trailBlaze && tp.life > 0.15) {
      for (const e of G.enemies) {
        if (!e.dead && e.spawnT <= 0 && !burned.has(e) && dist2(tp.x, tp.y, e.x, e.y) < (e.radius + 16) ** 2) {
          burned.add(e);
          damageEnemy(e, 55 * dt, false);
        }
      }
    }
  }
  G.player.trail = G.player.trail.filter((tp) => tp.life > 0);
  G.player.thrust = Math.hypot(G.player.vx, G.player.vy) / PLAYER.speed;
  if (G.player.thrust > 0.25 && rng() < 0.6) {
    G.particles.push({
      x: G.player.x - Math.cos(G.player.angle) * 12, y: G.player.y - Math.sin(G.player.angle) * 12,
      vx: -G.player.vx * 0.25 + rand(-20, 20), vy: -G.player.vy * 0.25 + rand(-20, 20),
      life: 0.3, max: 0.3, color: '#ff9d4d', size: 2.4, drag: 2,
    });
  }

  const firing = G.autopilot || G.mouse.down || G.keys.has('j');
  if (firing && G.player.fireCd <= 0) {
    fireBullets();
    G.player.fireCd = 1 / WEAPONS[G.player.weapon].rate;
  }
}
