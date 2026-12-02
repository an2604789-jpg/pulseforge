// Particles, shockwave rings and explosion feedback.
import { ENEMIES } from './config.js';
import { G, rand } from './state.js';

export function capEffects() {
  if (G.particles.length > 260) G.particles.splice(0, G.particles.length - 260);
  if (G.warps.length > 6) G.warps.splice(0, G.warps.length - 6);
  if (G.arcs.length > 24) G.arcs.splice(0, G.arcs.length - 24);
  if (G.rings.length > 24) G.rings.splice(0, G.rings.length - 24);
  if (G.beams.length > 4) G.beams.splice(0, G.beams.length - 4);
  if (G.slams.length > 4) G.slams.splice(0, G.slams.length - 4);
  if (G.decals.length > 16) G.decals.splice(0, G.decals.length - 16);
  if (G.texts.length > 26) G.texts.splice(0, G.texts.length - 26);
}

export function scorch(x, y, radius, heat = 1) {
  G.decals.push({ x, y, r: radius, heat, rot: rand(0, Math.PI * 2), life: 14, max: 14 });
  capEffects();
}

export function burst(x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.25, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: rand(life * 0.4, life), max: life, color, size: rand(size * 0.5, size * 1.4),
      drag: 3.2, kind: 'spark',
    });
  }
  capEffects();
}

export function ring(x, y, color, maxR, life) {
  G.rings.push({ x, y, color, r: 6, maxR, life, max: life });
  capEffects();
}

export function explodeEnemy(e) {
  const def = ENEMIES[e.type];
  const big = e.type === 'tank' || e.type === 'boss';
  G.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.14, max: 0.14, color: '#ffffff', size: big ? 18 : 11, drag: 0, kind: 'flash' });
  burst(e.x, e.y, def.color, big ? 42 : 16, big ? 340 : 230, big ? 0.8 : 0.5, big ? 3.4 : 2.4);
  burst(e.x, e.y, '#ffffff', big ? 14 : 5, 170, 0.3, 1.8);
  for (let i = 0; i < (big ? 14 : 7); i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(24, big ? 90 : 60);
    G.particles.push({
      x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
      life: rand(0.45, big ? 1.05 : 0.75), max: big ? 1.05 : 0.75,
      color: '#ff9d4d', size: rand(1.4, 2.8), drag: 1.4, kind: 'ember',
    });
  }
  ring(e.x, e.y, def.color, big ? 120 : 52, 0.35);
  ring(e.x, e.y, '#ffffff', big ? 74 : 34, 0.22);
  scorch(e.x, e.y, big ? 44 : 21, big ? 1.2 : 0.7);
  G.warps.push({ x: e.x, y: e.y, t: 0, amp: big ? 26 : 12 });
  capEffects();
  G.shake = Math.min(14, G.shake + (big ? 7 : 2.2));
  if (big) G.hitStop = Math.max(G.hitStop, 0.045);
  G.audio.explosion(big);
}
