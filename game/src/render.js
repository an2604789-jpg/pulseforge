// Canvas rendering for the arena, actors, projectiles and effects.
import { W, H, PLAYER, ENEMIES, PICKUPS, COLORS, WAVE_HUES, ARENA, ARENA_B } from './config.js';
import { G, rand, clamp, comboMultiplier } from './state.js';
import { drawHUD, drawTitle, drawGameOver } from './hud.js';

export function drawBackground(t) {
  const hue = WAVE_HUES[(Math.max(1, G.wave) - 1) % WAVE_HUES.length];
  const g = G.ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, 620);
  g.addColorStop(0, `hsl(${hue} 62% 13%)`);
  g.addColorStop(0.55, `hsl(${hue} 58% 8%)`);
  g.addColorStop(1, '#05060f');
  G.ctx.fillStyle = g;
  G.ctx.fillRect(0, 0, W, H);

  // Nebula blobs drifting slowly.
  for (let i = 0; i < 3; i++) {
    const nx = W * (0.22 + 0.28 * i) + Math.sin(t * 0.07 + i * 2.1) * 40;
    const ny = H * (0.3 + 0.18 * i) + Math.cos(t * 0.05 + i) * 26;
    const ng = G.ctx.createRadialGradient(nx, ny, 4, nx, ny, 190);
    ng.addColorStop(0, `hsla(${(hue + i * 46) % 360} 85% 55% / 0.10)`);
    ng.addColorStop(1, 'transparent');
    G.ctx.fillStyle = ng;
    G.ctx.fillRect(nx - 190, ny - 190, 380, 380);
  }

  // Starfield.
  for (const s of G.stars) {
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + s.tw));
    G.ctx.fillStyle = `rgba(210,225,255,${a})`;
    G.ctx.fillRect(s.x, s.y, s.s, s.s);
  }

  // Forge anvil engraved under the grid; its glow rises with the combo.
  // Hidden during the draft so it never pokes out from behind the cards.
  if (G.waveState !== 'choice') {
  G.ctx.save();
  const heatGlow = G.state === 'playing' ? comboMultiplier() / 8 : 0.3;
  G.ctx.globalAlpha = (G.state === 'title' ? 0.16 : 0.07) + heatGlow * 0.06 + 0.015 * Math.sin(t * 1.4);
  G.ctx.fillStyle = '#ff9d4d';
  G.ctx.translate(W / 2, H / 2);
  anvilPath();
  G.ctx.fill();
  G.ctx.globalAlpha *= 2.2;
  G.ctx.strokeStyle = '#ff9d4d';
  G.ctx.lineWidth = 2;
  anvilPath();
  G.ctx.stroke();
  G.ctx.restore();
  }
  // Rising forge embers (deterministic drift from the starfield seeds).
  G.ctx.fillStyle = 'rgba(255,157,77,0.5)';
  for (const s of G.stars) {
    if (s.s < 1.7) continue;
    const ey = H - ((s.y + t * (14 + s.v)) % H);
    const ex = s.x + Math.sin(t * 0.8 + s.tw) * 8;
    G.ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + s.tw);
    G.ctx.fillRect(ex, ey, 2, 2);
  }
  G.ctx.globalAlpha = 1;

  // Arena grid, pulsing with the music intensity. Explosion warps displace
  // the grid lines, so combat feedback is visible in the floor itself.
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  G.ctx.strokeStyle = `rgba(90,100,220,${0.10 * pulse + G.audio.intensity * 0.05})`;
  G.ctx.lineWidth = 1;
  const warpAt = (x, y) => {
    let dx = 0, dy = 0;
    for (const w of G.warps) {
      const ddx = x - w.x, ddy = y - w.y;
      const d = Math.hypot(ddx, ddy) || 1;
      const fall = Math.exp(-d / 150) * Math.sin(w.t * 14 - d * 0.04) * (1 - w.t / 0.9);
      dx += (ddx / d) * fall * w.amp;
      dy += (ddy / d) * fall * w.amp;
    }
    return [dx, dy];
  };
  const gx0 = G.state === 'title' ? 14 : ARENA.x;
  const gy0 = G.state === 'title' ? 14 : ARENA.y;
  const gx1 = G.state === 'title' ? W - 14 : ARENA.x + ARENA.w;
  const gy1 = G.state === 'title' ? H - 14 : ARENA_B;
  G.ctx.beginPath();
  for (let x = 40; x < W; x += 48) {
    for (let y = gy0; y <= gy1; y += 24) {
      const [dx, dy] = warpAt(x, y);
      if (y === gy0) G.ctx.moveTo(x + dx, y + dy); else G.ctx.lineTo(x + dx, y + dy);
    }
  }
  for (let y = gy0; y < gy1; y += 48) {
    for (let x = gx0; x <= gx1; x += 24) {
      const [dx, dy] = warpAt(x, y);
      if (x === gx0) G.ctx.moveTo(x + dx, y + dy); else G.ctx.lineTo(x + dx, y + dy);
    }
  }
  G.ctx.stroke();
  if (G.state !== 'title') { // the title screen uses the full frame
    G.ctx.strokeStyle = 'rgba(110,125,255,0.4)';
    G.ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  }

  // Forge-orange corner brackets frame the arena.
  G.ctx.strokeStyle = 'rgba(255,157,77,0.55)';
  G.ctx.lineWidth = 3;
  const corners = G.state === 'title'
    ? [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]
    : [[ARENA.x + 2, ARENA.y + 2, 1, 1], [ARENA.x + ARENA.w - 2, ARENA.y + 2, -1, 1], [ARENA.x + 2, ARENA_B - 2, 1, -1], [ARENA.x + ARENA.w - 2, ARENA_B - 2, -1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    G.ctx.beginPath();
    G.ctx.moveTo(cx + sx * 26, cy); G.ctx.lineTo(cx, cy); G.ctx.lineTo(cx, cy + sy * 26);
    G.ctx.stroke();
  }
}

// Shared anvil silhouette (arena engraving and game-over mark).
export function anvilPath() {
  G.ctx.beginPath();
  G.ctx.moveTo(-132, -8); G.ctx.lineTo(-72, -28); G.ctx.lineTo(112, -28); G.ctx.lineTo(112, -6);
  G.ctx.lineTo(46, 8); G.ctx.lineTo(46, 34); G.ctx.lineTo(82, 34); G.ctx.lineTo(82, 54);
  G.ctx.lineTo(-82, 54); G.ctx.lineTo(-82, 34); G.ctx.lineTo(-46, 34); G.ctx.lineTo(-46, 8);
  G.ctx.lineTo(-96, 2);
  G.ctx.closePath();
}

export function poly(x, y, r, sides, angle) {
  G.ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) G.ctx.moveTo(px, py); else G.ctx.lineTo(px, py);
  }
  G.ctx.closePath();
}

export function drawPlayer(t) {
  if (G.player.dead) return;
  if (G.player.invuln > 0 && G.player.dashT <= 0 && Math.floor(t * 14) % 2 === 0 && G.state === 'playing') {
    // blink while invulnerable (skip half the frames)
    if (G.player.invuln < 1.6) return;
  }
  // Dash afterimages trail behind the ship.
  for (const tp of G.player.trail) {
    G.ctx.save();
    G.ctx.translate(tp.x, tp.y);
    G.ctx.rotate(tp.angle);
    G.ctx.globalAlpha = clamp(tp.life / 0.45, 0, 1) * 0.4;
    G.ctx.fillStyle = G.runStats.trailBlaze ? '#ff9d4d' : COLORS.player;
    G.ctx.beginPath();
    G.ctx.moveTo(20, 0); G.ctx.lineTo(-11, 11); G.ctx.lineTo(-6, 0); G.ctx.lineTo(-11, -11);
    G.ctx.closePath(); G.ctx.fill();
    G.ctx.restore();
  }
  G.ctx.globalAlpha = 1;
  G.ctx.save();
  G.ctx.translate(G.player.x, G.player.y);
  G.ctx.rotate(G.player.angle);
  G.ctx.shadowColor = COLORS.player;
  G.ctx.shadowBlur = 16;
  // Flame
  const flame = 8 + G.player.thrust * 14 + Math.sin(t * 34) * 2.5;
  G.ctx.fillStyle = '#ff9d4d';
  G.ctx.beginPath();
  G.ctx.moveTo(-10, 4); G.ctx.lineTo(-10 - flame, 0); G.ctx.lineTo(-10, -4);
  G.ctx.closePath(); G.ctx.fill();
  // Hull: a wide hammerhead silhouette, readable in small screenshots.
  G.ctx.fillStyle = COLORS.player;
  G.ctx.strokeStyle = 'rgba(3,10,24,0.9)';
  G.ctx.lineWidth = 2;
  G.ctx.beginPath();
  G.ctx.moveTo(20, 0); G.ctx.lineTo(-11, 11); G.ctx.lineTo(-6, 0); G.ctx.lineTo(-11, -11);
  G.ctx.closePath(); G.ctx.fill(); G.ctx.stroke();
  G.ctx.fillStyle = COLORS.playerCore;
  G.ctx.beginPath();
  G.ctx.moveTo(9, 0); G.ctx.lineTo(-5, 4.5); G.ctx.lineTo(-5, -4.5);
  G.ctx.closePath(); G.ctx.fill();
  // Molten forge core: heats from cyan to white-hot as the combo climbs.
  const heat = comboMultiplier();
  G.ctx.fillStyle = heat >= 7 ? '#ffffff' : heat >= 4 ? '#ffd24d' : heat >= 2 ? '#ff9d4d' : '#dffcff';
  G.ctx.shadowColor = '#ff9d4d';
  G.ctx.shadowBlur = 6 + heat * 1.6;
  G.ctx.beginPath();
  G.ctx.arc(1, 0, 4.2 + heat * 0.18, 0, Math.PI * 2);
  G.ctx.fill();
  G.ctx.shadowBlur = 0;
  G.ctx.strokeStyle = 'rgba(255,157,77,0.85)';
  G.ctx.lineWidth = 2.2;
  G.ctx.beginPath();
  G.ctx.arc(1, 0, 9.5, t * 2.4, t * 2.4 + Math.PI * 1.3);
  G.ctx.stroke();
  G.ctx.restore();
  if (G.player.shield) {
    G.ctx.strokeStyle = `rgba(93,242,255,${0.55 + 0.3 * Math.sin(t * 5)})`;
    G.ctx.lineWidth = 2;
    G.ctx.beginPath();
    G.ctx.arc(G.player.x, G.player.y, 22 + Math.sin(t * 5) * 1.6, 0, Math.PI * 2);
    G.ctx.stroke();
  }
  if (G.player.dashCd > 0 && G.state === 'playing') {
    G.ctx.strokeStyle = 'rgba(139,147,201,0.5)';
    G.ctx.lineWidth = 2;
    G.ctx.beginPath();
    G.ctx.arc(G.player.x, G.player.y, 19, -Math.PI / 2, -Math.PI / 2 + (1 - G.player.dashCd / G.player.dashCdMax) * Math.PI * 2);
    G.ctx.stroke();
  }
}

export function drawEnemy(e, t) {
  const def = ENEMIES[e.type];
  if (e.spawnT > 0) { // spawn warning: shrinking ring, ghost body
    const k = clamp(1 - e.spawnT / (e.spawnMax || 0.45), 0, 1);
    G.ctx.save();
    G.ctx.globalAlpha = 0.35 + 0.4 * k;
    G.ctx.strokeStyle = def.color;
    G.ctx.lineWidth = 2;
    G.ctx.beginPath();
    G.ctx.arc(e.x, e.y, Math.max(2, e.radius + 26 * (1 - k)), 0, Math.PI * 2);
    G.ctx.stroke();
    G.ctx.translate(e.x, e.y);
    G.ctx.fillStyle = def.color;
    poly(0, 0, e.radius * (0.5 + 0.5 * k), def.sides, e.angle);
    G.ctx.fill();
    G.ctx.restore();
    return;
  }
  if (e.type === 'lancer' && e.mode === 'windup') { // locked dash line
    G.ctx.save();
    G.ctx.strokeStyle = 'rgba(255,225,77,0.65)';
    G.ctx.lineWidth = 2;
    G.ctx.setLineDash([8, 7]);
    G.ctx.beginPath();
    G.ctx.moveTo(e.x, e.y);
    G.ctx.lineTo(e.x + Math.cos(e.dashA) * 300, e.y + Math.sin(e.dashA) * 300);
    G.ctx.stroke();
    G.ctx.restore();
  }
  G.ctx.save();
  G.ctx.translate(e.x, e.y);
  // Cheap glow: translucent under-shape instead of per-enemy shadowBlur
  // (shadowBlur on dozens of entities collapses the frame rate).
  G.ctx.shadowColor = def.color;
  G.ctx.shadowBlur = e.type === 'boss' ? 26 : e.elite ? 10 : 0;
  if (e.type !== 'boss') {
    G.ctx.globalAlpha = 0.16;
    G.ctx.fillStyle = def.color;
    poly(0, 0, e.radius * 1.3, def.sides, e.angle);
    G.ctx.fill();
    G.ctx.globalAlpha = 1;
  }
  // Hit flash whitens small enemies; the boss keeps its armor and only
  // gains a bright outline so its structure never washes out.
  G.ctx.fillStyle = e.flash > 0 && e.type !== 'boss' ? '#ffffff' : def.color;
  poly(0, 0, e.radius, def.sides, e.angle);
  G.ctx.fill();
  if (e.type === 'boss' && e.flash > 0) {
    G.ctx.strokeStyle = '#ffffff';
    G.ctx.lineWidth = 2.5;
    poly(0, 0, e.radius, def.sides, e.angle);
    G.ctx.stroke();
  }
  G.ctx.fillStyle = 'rgba(5,6,20,0.55)';
  poly(0, 0, e.radius * 0.58, def.sides, -e.angle * 0.7);
  G.ctx.fill();
  G.ctx.fillStyle = e.flash > 0 && e.type !== 'boss' ? def.color : '#ffffff';
  G.ctx.beginPath();
  G.ctx.arc(0, 0, Math.max(2.4, e.radius * 0.2), 0, Math.PI * 2);
  G.ctx.fill();
  if (e.type === 'boss') {
    // Layered armor: counter-rotating arc segments and turret nodes,
    // with a core that heats up as phases advance.
    G.ctx.strokeStyle = def.color;
    G.ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const a0 = t * 0.9 + (i / 3) * Math.PI * 2;
      G.ctx.beginPath();
      G.ctx.arc(0, 0, e.radius + 9, a0, a0 + 1.5);
      G.ctx.stroke();
    }
    G.ctx.fillStyle = '#ffd7e6';
    for (let i = 0; i < 4; i++) {
      const a = -t * 0.6 + (i / 4) * Math.PI * 2;
      G.ctx.beginPath();
      G.ctx.arc(Math.cos(a) * (e.radius + 2), Math.sin(a) * (e.radius + 2), 4.5, 0, Math.PI * 2);
      G.ctx.fill();
    }
    // Forged wing petals and short cannon barrels break the polygon read.
    G.ctx.fillStyle = 'rgba(90,10,40,0.9)';
    for (const s of [-1, 1]) {
      G.ctx.beginPath();
      G.ctx.moveTo(s * (e.radius + 6), -6);
      G.ctx.lineTo(s * (e.radius + 26), -18);
      G.ctx.lineTo(s * (e.radius + 30), 2);
      G.ctx.lineTo(s * (e.radius + 10), 12);
      G.ctx.closePath(); G.ctx.fill();
    }
    G.ctx.fillStyle = '#ffd7e6';
    for (const a of [0.5, 2.6, 3.6, 5.8]) {
      G.ctx.save();
      G.ctx.rotate(a);
      G.ctx.fillRect(e.radius + 4, -2.5, 14, 5);
      G.ctx.restore();
    }
    G.ctx.fillStyle = e.phase === 2 ? '#ffffff' : e.phase === 1 ? '#ffd24d' : '#ffd7e6';
    G.ctx.beginPath();
    G.ctx.arc(0, 0, 9 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    G.ctx.fill();
    if (e.fireCd < 0.35) { // radial burst telegraph
      G.ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      G.ctx.lineWidth = 2;
      G.ctx.beginPath();
      G.ctx.arc(0, 0, e.radius + 18 + (0.35 - e.fireCd) * 60, 0, Math.PI * 2);
      G.ctx.stroke();
    }
  } else if (e.type === 'splitter') { // crack line: it divides on death
    G.ctx.strokeStyle = 'rgba(5,6,20,0.8)';
    G.ctx.lineWidth = 2;
    G.ctx.beginPath();
    G.ctx.moveTo(-e.radius * 0.5, -e.radius * 0.4);
    G.ctx.lineTo(0, 0);
    G.ctx.lineTo(e.radius * 0.45, e.radius * 0.5);
    G.ctx.stroke();
  } else if (e.type === 'shooter') { // targeting ring
    G.ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    G.ctx.lineWidth = 1.6;
    G.ctx.beginPath();
    G.ctx.arc(0, 0, e.radius * 0.72, 0, Math.PI * 2);
    G.ctx.stroke();
  } else if (e.type === 'lancer') { // forward spike along the dash axis
    G.ctx.fillStyle = '#ffffff';
    G.ctx.beginPath();
    G.ctx.moveTo(e.radius * 0.9, 0);
    G.ctx.lineTo(e.radius * 0.2, -3.5);
    G.ctx.lineTo(e.radius * 0.2, 3.5);
    G.ctx.closePath(); G.ctx.fill();
  }
  if (e.type === 'shooter' && e.fireCd < 0.3) { // charge glow before firing
    G.ctx.fillStyle = '#ffffff';
    G.ctx.beginPath();
    G.ctx.arc(0, 0, 3 + (0.3 - e.fireCd) * 10, 0, Math.PI * 2);
    G.ctx.fill();
  }
  if (e.elite) { // gold crown marks elite variants
    G.ctx.fillStyle = COLORS.gold;
    for (let i = -1; i <= 1; i++) {
      G.ctx.beginPath();
      G.ctx.moveTo(i * 7 - 3, -e.radius - 4);
      G.ctx.lineTo(i * 7, -e.radius - 11);
      G.ctx.lineTo(i * 7 + 3, -e.radius - 4);
      G.ctx.closePath(); G.ctx.fill();
    }
  }
  G.ctx.restore();
  if ((e.type === 'tank' || e.elite) && e.hp < e.maxHp) { // boss HP lives in the top bar only
    const w = e.radius * 2;
    G.ctx.fillStyle = 'rgba(0,0,0,0.5)';
    G.ctx.fillRect(e.x - w / 2, e.y - e.radius - 20, w, 5);
    G.ctx.fillStyle = def.color;
    G.ctx.fillRect(e.x - w / 2, e.y - e.radius - 20, w * clamp(e.hp / e.maxHp, 0, 1), 5);
  }
}

const PICKUP_STYLE = {
  weapon: ['W', '#5df2ff'], shield: ['S', '#7dffb0'], bomb: ['B', '#ff5d8f'],
  heal: ['+', '#8dff6e'], magnet: ['M', '#c44dff'], star: ['★', '#ffd94d'],
};

export function drawPickup(p, t) {
  const [glyph, color] = PICKUP_STYLE[p.kind];
  const bob = Math.sin(p.t * 4) * 2.5;
  const blink = p.life < 2.5 && Math.floor(t * 8) % 2 === 0;
  if (blink) return;
  G.ctx.save();
  G.ctx.translate(p.x, p.y + bob);
  G.ctx.shadowColor = color;
  G.ctx.shadowBlur = 12;
  G.ctx.strokeStyle = color;
  G.ctx.lineWidth = 2;
  poly(0, 0, PICKUPS.radius, 4, Math.PI / 4 + Math.sin(p.t * 2) * 0.15);
  G.ctx.stroke();
  G.ctx.fillStyle = color;
  G.ctx.font = 'bold 12px system-ui, sans-serif';
  G.ctx.textAlign = 'center';
  G.ctx.textBaseline = 'middle';
  G.ctx.fillText(glyph, 0, 1);
  G.ctx.restore();
}

export function drawWorld(t) {
  drawBackground(t);
  // Entities never paint over the HUD: clip everything to the arena.
  G.ctx.save();
  G.ctx.beginPath();
  G.ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  G.ctx.clip();
  for (const p of G.pickups) drawPickup(p, t);

  G.ctx.save();
  G.ctx.globalCompositeOperation = 'lighter';
  // No shadowBlur in entity loops: glow comes from translucent under-draws.
  G.ctx.shadowBlur = 0;
  for (const b of G.bullets) {
    G.ctx.strokeStyle = 'rgba(93,242,255,0.25)';
    G.ctx.lineWidth = 7;
    G.ctx.beginPath();
    G.ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    G.ctx.lineTo(b.x, b.y);
    G.ctx.stroke();
    G.ctx.strokeStyle = COLORS.bullet;
    G.ctx.lineWidth = 3;
    G.ctx.beginPath();
    G.ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    G.ctx.lineTo(b.x, b.y);
    G.ctx.stroke();
  }
  for (const b of G.ebullets) {
    if (b.kind === 'needle') { // fast aimed shot: elongated gold dart
      const a = Math.atan2(b.vy, b.vx);
      G.ctx.save();
      G.ctx.translate(b.x, b.y);
      G.ctx.rotate(a);
      G.ctx.fillStyle = 'rgba(255,51,85,0.3)';
      G.ctx.fillRect(-13, -3.4, 26, 6.8);
      G.ctx.fillStyle = '#ff3355';
      G.ctx.beginPath();
      G.ctx.moveTo(12, 0); G.ctx.lineTo(-9, 3); G.ctx.lineTo(-9, -3);
      G.ctx.closePath(); G.ctx.fill();
      G.ctx.fillStyle = '#ffffff';
      G.ctx.fillRect(-6, -1, 12, 2);
      G.ctx.restore();
    } else if (b.kind === 'heavy') { // slow phase-3 ring: big violet orb
      G.ctx.fillStyle = 'rgba(196,77,255,0.25)';
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
      G.ctx.fill();
      G.ctx.fillStyle = '#c44dff';
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
      G.ctx.fill();
      G.ctx.fillStyle = '#f3d9ff';
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
      G.ctx.fill();
    } else { // standard orb
      G.ctx.fillStyle = 'rgba(255,93,143,0.22)';
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 8.5, 0, Math.PI * 2);
      G.ctx.fill();
      G.ctx.fillStyle = COLORS.enemyBullet;
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 4.2, 0, Math.PI * 2);
      G.ctx.fill();
      G.ctx.fillStyle = '#ffd7e6';
      G.ctx.beginPath();
      G.ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
      G.ctx.fill();
    }
  }
  for (const p of G.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    G.ctx.globalAlpha = a;
    G.ctx.fillStyle = p.color;
    G.ctx.beginPath();
    G.ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    G.ctx.fill();
  }
  G.ctx.globalAlpha = 1;
  for (const r of G.rings) {
    const a = clamp(r.life / r.max, 0, 1);
    G.ctx.globalAlpha = a * 0.8;
    G.ctx.strokeStyle = r.color;
    G.ctx.lineWidth = 2.5;
    G.ctx.beginPath();
    G.ctx.arc(r.x, r.y, Math.max(0.1, r.r), 0, Math.PI * 2);
    G.ctx.stroke();
  }
  G.ctx.globalAlpha = 1;
  G.ctx.restore();

  for (const e of G.enemies) drawEnemy(e, t);
  drawPlayer(t);
  // Graze arcs: a short electric snap from ship to the bullet it shaved.
  for (const a of G.arcs) {
    G.ctx.globalAlpha = clamp(a.life / 0.18, 0, 1);
    G.ctx.strokeStyle = '#9ff8ff';
    G.ctx.lineWidth = 1.6;
    const mx = (a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 10;
    const my = (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 10;
    G.ctx.beginPath();
    G.ctx.moveTo(a.x1, a.y1); G.ctx.lineTo(mx, my); G.ctx.lineTo(a.x2, a.y2);
    G.ctx.stroke();
  }
  G.ctx.globalAlpha = 1;
  G.ctx.restore();

  G.ctx.textAlign = 'center';
  for (const tx of G.texts) {
    G.ctx.globalAlpha = clamp(tx.life / tx.max, 0, 1);
    G.ctx.fillStyle = tx.color;
    G.ctx.font = `bold ${tx.size}px system-ui, sans-serif`;
    G.ctx.fillText(tx.str, tx.x, tx.y);
  }
  G.ctx.globalAlpha = 1;
}


export function render(t) {
  G.ctx.save();
  if (G.shake > 0) G.ctx.translate(rand(-G.shake, G.shake) * 0.5, rand(-G.shake, G.shake) * 0.5);
  if (G.state === 'title') drawTitle(t);
  else if (G.state === 'gameover') drawGameOver(t);
  else {
    drawWorld(t);
    drawHUD(t);
    if (G.state === 'paused') {
      G.ctx.fillStyle = 'rgba(4,5,16,0.6)';
      G.ctx.fillRect(0, 0, W, H);
      G.ctx.textAlign = 'center';
      G.ctx.fillStyle = COLORS.text;
      G.ctx.font = 'bold 44px system-ui, sans-serif';
      G.ctx.fillText('PAUSED', W / 2, H / 2 - 10);
      G.ctx.fillStyle = COLORS.dim;
      G.ctx.font = '16px system-ui, sans-serif';
      G.ctx.fillText('P / ESC / click to resume', W / 2, H / 2 + 26);
    }
  }
  G.ctx.restore();
}
