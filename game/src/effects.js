// Particles, shockwave rings and explosion feedback.
import { ENEMIES } from './config.js';
import { G, rand } from './state.js';

export function burst(x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.25, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: rand(life * 0.4, life), max: life, color, size: rand(size * 0.5, size * 1.4),
      drag: 3.2,
    });
  }
}

export function ring(x, y, color, maxR, life) {
  G.rings.push({ x, y, color, r: 6, maxR, life, max: life });
}

export function explodeEnemy(e) {
  const def = ENEMIES[e.type];
  const big = e.type === 'tank' || e.type === 'boss';
  burst(e.x, e.y, def.color, big ? 46 : 16, big ? 320 : 220, big ? 0.8 : 0.5, big ? 3.4 : 2.4);
  burst(e.x, e.y, '#ffffff', big ? 14 : 5, 160, 0.3, 1.8);
  ring(e.x, e.y, def.color, big ? 120 : 52, 0.35);
  G.warps.push({ x: e.x, y: e.y, t: 0, amp: big ? 26 : 12 });
  G.shake = Math.min(14, G.shake + (big ? 7 : 2.2));
  if (big) G.hitStop = Math.max(G.hitStop, 0.045);
  G.audio.explosion(big);
}
