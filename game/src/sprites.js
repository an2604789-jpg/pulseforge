// Comic-Cel x Heavy-Metal 2.5D sprites: grounded shadows, thick ink outlines, hard 2-tone
// cel armor splits, 3 Forge Mechs, 7 unique foundry enemies, the Warden Titan Boss, and pods.
import { COLORS, ENEMIES, ARENA } from './config.js';
import { G, clamp, dist2, comboMultiplier } from './state.js';
import { getPilot } from './pilots.js';
import { stampGlow } from './arena-fx.js';

const INK = '#08050d', TAU = Math.PI * 2;
const circ = (c, x, y, r, fill, st, lw = 2.6) => {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); }
};
const poly = (c, sides, r, rot = 0) => {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * TAU;
    if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
};
const shape = (c, pts, fill, st, lw = 2.6) => {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) { if (i === 0) c.moveTo(pts[i], pts[i + 1]); else c.lineTo(pts[i], pts[i + 1]); }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); }
};
const box = (c, x, y, w, h, fill, st, lw = 2.4) => {
  if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
  if (st) { c.strokeStyle = st; c.lineWidth = lw; c.strokeRect(x, y, w, h); }
};
const shadow = (c, x, y, rx, ry, ox = 4, oy = 7) => {
  c.fillStyle = 'rgba(0,0,0,0.56)'; c.beginPath(); c.ellipse(x + ox, y + oy, rx, ry, 0, 0, TAU); c.fill();
};

export function drawMechIcon(ctx, pilotId, x, y, scale = 1, angle = -Math.PI * 0.5) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  if (pilotId === 'anvil') {
    shape(ctx, [-13, -8, -21, -5.5, -13, -3], '#ff9c38');
    shape(ctx, [-13, 3, -21, 5.5, -13, 8], '#ff9c38');
    shape(ctx, [15, -5, 15, 5, 8, 12, -12, 13, -15, 7, -15, -7, -12, -13, 8, -12], '#2d253a', INK, 3);
    for (const s of [-1, 1]) {
      shape(ctx, [9, s * 6, 3, s * 15, -10, s * 14, -12, s * 6], s < 0 ? '#ffb84d' : '#d66820', INK, 2.2);
      box(ctx, -5, s * 9.5 - 1.5, 6, 3, INK);
    }
    circ(ctx, 1, 0, 7.2, '#4c405c', INK, 2);
    box(ctx, 3.5, -4.5, 3.8, 9, '#fff5b0');
  } else if (pilotId === 'ember') {
    shape(ctx, [-11, -9, -19, -7, -11, -5], '#ffae42');
    shape(ctx, [-11, -2, -22, 0, -11, 2], '#ffae42');
    shape(ctx, [-11, 5, -19, 7, -11, 9], '#ffae42');
    box(ctx, 4, -4.2, 18, 8.4, '#332033', INK, 2.6);
    box(ctx, 8, -1.6, 13, 3.2, '#ff9c38'); box(ctx, 10, -0.8, 10, 1.6, '#fff9cc');
    shape(ctx, [10, -5, 1, -15, -13, -12, -9, 0, -13, 12, 1, 15, 10, 5], '#cc265c', INK, 2.8);
    shape(ctx, [9, -5, 1, -13.5, -11, -10.5, -6, -2], '#ff6b9b');
    ctx.fillStyle = '#fff0a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-1, 0, 4.8, 3.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else {
    shape(ctx, [-10, -6, -20, -4.5, -10, -2.5], '#5df2ff');
    shape(ctx, [-10, 2.5, -20, 4.5, -10, 6], '#5df2ff');
    for (const [col, lw] of [[INK, 4.6], ['#d4fcff', 2]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(18, -4.5); ctx.moveTo(4, 6); ctx.lineTo(18, 4.5); ctx.stroke();
    }
    shape(ctx, [15, 0, -4, -14, -13, -9, -7, 0, -13, 9, -4, 14], '#158ea8', INK, 2.8);
    shape(ctx, [13, 0, -4, -12.5, -11, -8, -5, 0], '#70f7ff');
    box(ctx, -3, -1.6, 12, 3.2, '#ffffff');
    ctx.fillStyle = '#0d1e33'; ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-1, 0, 5.2, 3.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    circ(ctx, -1, 0, 2.1, '#ffd94d');
  }
  ctx.restore();
}

function drawThreatArc(ctx, pl) {
  let bestD2 = 190 * 190, tx = null, ty = null;
  for (const b of G.ebullets) if (b.life > 0) { const d = dist2(pl.x, pl.y, b.x, b.y); if (d < bestD2) { bestD2 = d; tx = b.x; ty = b.y; } }
  for (const e of G.enemies) if (!e.dead && e.spawnT <= 0) { const d = dist2(pl.x, pl.y, e.x, e.y); if (d < bestD2) { bestD2 = d; tx = e.x; ty = e.y; } }
  if (tx === null) return;
  const urg = clamp(1 - (Math.sqrt(bestD2) - 36) / 154, 0.25, 1), ang = Math.atan2(ty - pl.y, tx - pl.x);
  ctx.save(); ctx.translate(pl.x, pl.y);
  ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.arc(0, 0, 29, ang - 0.56, ang + 0.56); ctx.stroke();
  ctx.strokeStyle = urg > 0.62 ? '#ff3558' : '#ffb838'; ctx.lineWidth = 3.2; ctx.globalAlpha = 0.55 + 0.45 * urg;
  ctx.beginPath(); ctx.arc(0, 0, 29, ang - 0.56, ang + 0.56); ctx.stroke();
  ctx.rotate(ang); shape(ctx, [37, 0, 30, -4.5, 31.5, 0, 30, 4.5], '#ffffff', INK, 1.8);
  ctx.restore();
}

export function drawPlayerShip(ctx, time) {
  const pl = G.player;
  if (!pl || pl.dead) return;
  const pilot = getPilot(G.pilotId);
  for (const tp of pl.trail) {
    const a = clamp(tp.life / 0.45, 0, 1);
    ctx.save(); ctx.globalAlpha = a * (G.runStats?.trailBlaze ? 0.62 : 0.36);
    drawMechIcon(ctx, G.pilotId, tp.x, tp.y, 0.94, tp.angle);
    if (G.runStats?.trailBlaze) stampGlow(ctx, tp.x, tp.y, 20, '#ff8528', a * 0.48);
    ctx.restore();
  }
  const blinkOff = pl.invuln > 0 && Math.floor(time * 22) % 2 === 1 && pl.dashT <= 0;
  const mult = comboMultiplier();
  stampGlow(ctx, pl.x, pl.y, 36 + mult * 3, pilot.color, 0.44);
  shadow(ctx, pl.x, pl.y, 17, 13, 4, 8);
  if (pl.magnetT > 0) {
    ctx.save(); ctx.setLineDash([5, 6]); circ(ctx, pl.x, pl.y, 25 + 3 * Math.sin(time * 9), null, 'rgba(255,217,77,0.55)', 1.8); ctx.restore();
  }
  if (pl.shield) {
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(time * 1.4);
    poly(ctx, 6, 23); ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.stroke();
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
  }
  if (!blinkOff) {
    drawMechIcon(ctx, G.pilotId, pl.x, pl.y, 1.12, pl.angle);
    if (mult >= 3) stampGlow(ctx, pl.x, pl.y, 15 + mult * 1.6, mult >= 6 ? '#ffd94d' : '#ff9d4d', 0.54);
  }
  if (G.state === 'playing') drawThreatArc(ctx, pl);
}

function drawWardenBoss(ctx, e, time) {
  const fl = e.flash > 0, ph = e.phase || 0;
  const armorHi = fl ? '#ffffff' : (ph === 2 ? '#ff466e' : '#ff3d84');
  const armorLo = fl ? '#ffffff' : '#7a173d';
  const coreCol = ph === 2 ? '#fff4b0' : ph === 1 ? '#ffd04d' : '#ff8c32';
  stampGlow(ctx, e.x, e.y, e.radius * 2.5, ph === 2 ? '#ff385c' : '#ff6838', 0.56);
  shadow(ctx, e.x, e.y, e.radius * 1.44, e.radius * 0.96, 7, 14);
  ctx.save(); ctx.translate(e.x, e.y);

  ctx.save(); ctx.rotate(time * (0.45 + ph * 0.5)); ctx.setLineDash([14, 8]);
  circ(ctx, 0, 0, e.radius + 13, null, ph >= 1 ? 'rgba(255,217,77,0.68)' : 'rgba(255,112,150,0.48)', 2.6);
  ctx.restore();

  for (const sx of [-20, 0, 20]) {
    const sy = sx === 0 ? -e.radius - 2 : -e.radius + 4;
    shape(ctx, [sx - 5, sy, sx, sy - 14 - Math.sin(time * 18 + sx) * 3, sx + 5, sy], '#ff9c38');
    box(ctx, sx - 6, sy - 2, 12, 14, '#382a44', INK, 2.6);
    box(ctx, sx - 7, sy - 3, 14, 3, '#c9935a');
  }

  const sp = 32 + ph * 5, bob = Math.sin(time * (3.5 + ph * 2)) * 3;
  for (const dir of [-1, 1]) {
    ctx.save(); ctx.scale(dir, 1);
    box(ctx, 20, -10, 22, 18, '#8b6246', INK, 2.8);
    shape(ctx, [26, -24 + bob, sp + 26, -14 + bob, sp + 22, 22 + bob, sp + 4, 32 + bob, 24, 18 + bob], fl ? '#ffffff' : '#2a1e36', INK, 3.4);
    shape(ctx, [28, -22 + bob, sp + 23, -13 + bob, sp + 21, bob, 27, -2 + bob], fl ? '#ffffff' : '#4f3b62');
    box(ctx, sp + 1, -7 + bob, 16, 16, null, armorHi, 2.2);
    box(ctx, sp + 2, -6 + bob, 14, 14, coreCol); box(ctx, sp + 5, -2 + bob, 8, 6, '#ffffff');
    ctx.restore();
  }

  poly(ctx, 8, e.radius * 0.96, Math.PI / 8);
  ctx.fillStyle = fl ? '#ffffff' : '#24182e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = fl ? '#ffffff' : '#4a365c'; ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.88, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();

  for (const dir of [-1, 1]) {
    shape(ctx, [dir * 30, -18, dir * 10, -28, dir * 10, 26, dir * 28, 18], dir < 0 ? armorHi : armorLo, INK, 2.6);
    shape(ctx, [dir * 24, 20, dir * 12, e.radius + 11, dir * 5, 25], '#402f4d', INK, 2.8);
  }
  circ(ctx, 0, 0, 17, INK, '#ffd94d', 2.6);
  circ(ctx, 0, 0, 13.5 + Math.sin(time * 9) * 1.8, coreCol);
  circ(ctx, 0, 0, 6.8, '#ffffff');
  ctx.strokeStyle = '#241528'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(14, -5); ctx.moveTo(-14, 5); ctx.lineTo(14, 5); ctx.stroke();
  ctx.restore();
}

export function drawEnemies(ctx, time) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    const def = ENEMIES[e.type];
    if (e.spawnT > 0) {
      const rem = clamp(e.spawnT / Math.max(0.01, e.spawnMax), 0, 1);
      stampGlow(ctx, e.x, e.y, e.radius * 2.1, def.color, 0.42);
      ctx.save(); ctx.setLineDash([5, 4]); circ(ctx, e.x, e.y, e.radius * (1 + rem * 0.95), null, def.color, 2.4); ctx.restore();
      continue;
    }
    if (e.type === 'boss') { drawWardenBoss(ctx, e, time); continue; }

    if (e.type === 'lancer' && e.mode === 'windup') {
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dashA);
      box(ctx, 0, -11, 330, 22, 'rgba(255,217,77,0.14)');
      ctx.strokeStyle = 'rgba(255,217,77,0.92)'; ctx.lineWidth = 2.6; ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, 0); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2.4;
      for (let cx = 28 + ((time * 140) % 44); cx < 310; cx += 44) {
        ctx.beginPath(); ctx.moveTo(cx - 7, -7); ctx.lineTo(cx + 2, 0); ctx.lineTo(cx - 7, 7); ctx.stroke();
      }
      ctx.restore();
    }

    const fl = e.flash > 0, col = fl ? '#ffffff' : def.color, r = e.radius;
    const aimA = e.type === 'lancer' && (e.mode === 'windup' || e.mode === 'dash') ? e.dashA
      : ['chaser', 'dart', 'shooter', 'mini'].includes(e.type) ? Math.atan2(G.player.y - e.y, G.player.x - e.x) : e.angle;

    stampGlow(ctx, e.x, e.y, r * 1.9, def.color, e.elite ? 0.56 : 0.30);
    shadow(ctx, e.x, e.y, r * 1.05, r * 0.78, 3.5, 6);

    if (e.type === 'weaver') {
      const mA = Math.atan2(e.vy, e.vx);
      for (let seg = 2; seg >= 1; seg--) {
        const sw = Math.sin(time * 7 + e.seed + seg * 1.2) * 5, sr = r * (0.72 - seg * 0.14);
        const tx = e.x - Math.cos(mA) * seg * 12 - Math.sin(mA) * sw, ty = e.y - Math.sin(mA) * seg * 12 + Math.cos(mA) * sw;
        circ(ctx, tx, ty, sr, fl ? '#ffffff' : '#2e1d44', INK, 2.4); circ(ctx, tx, ty, sr * 0.45, col);
      }
    }

    ctx.save(); ctx.translate(e.x, e.y);
    if (e.elite) {
      ctx.save(); ctx.rotate(-time * 1.8); poly(ctx, 4, r + 8);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
    }
    ctx.rotate(aimA);

    if (e.type === 'chaser') {
      circ(ctx, 0, 0, r * 0.88, fl ? '#ffffff' : '#3a1a28', INK, 2.8);
      shape(ctx, [2, -r * 0.72, r + 4, -r * 0.95, r * 0.45, -2], col, INK, 2.4);
      shape(ctx, [2, r * 0.72, r + 4, r * 0.95, r * 0.45, 2], col, INK, 2.4);
      box(ctx, -r * 0.45, -3, r * 0.55, 6, '#ff9c38');
      circ(ctx, r * 0.34, -3.5, 2.4, '#fff5a8'); circ(ctx, r * 0.34, 3.5, 2.4, '#fff5a8');
    } else if (e.type === 'dart') {
      const flap = 0.75 + 0.25 * Math.sin(time * 42 + e.seed);
      ctx.fillStyle = 'rgba(255,220,120,0.52)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-2, s * r * 0.95 * flap, r * 0.65, r * 0.32, s * 0.45, 0, TAU); ctx.fill(); ctx.stroke(); }
      shape(ctx, [r + 5, 0, 1, -r * 0.65, -r, -r * 0.32, -r - 3, 0, -r, r * 0.32, 1, r * 0.65], col, INK, 2.6);
      box(ctx, -r * 0.55, -r * 0.34, 3, r * 0.68, INK); box(ctx, -r * 0.1, -r * 0.48, 3, r * 0.96, INK);
      box(ctx, r * 0.35, -1.6, 4.5, 3.2, '#ffffff');
    } else if (e.type === 'mini') {
      shape(ctx, [r + 4, 0, -r * 0.3, -r * 0.8, -r, 0, -r * 0.3, r * 0.8], col, INK, 2.4);
      box(ctx, -1, -1.2, r * 0.65, 2.4, '#ffffff');
    } else if (e.type === 'weaver') {
      poly(ctx, 6, r * 0.96); ctx.fillStyle = fl ? '#ffffff' : '#2e1d44'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
      shape(ctx, [r * 0.2, -r * 0.72, r + 5, -r * 0.35, r * 0.35, -2], col, INK, 2.4);
      shape(ctx, [r * 0.2, r * 0.72, r + 5, r * 0.35, r * 0.35, 2], col, INK, 2.4);
      circ(ctx, 2, 0, 3.6, '#f5d0ff');
    } else if (e.type === 'shooter') {
      for (const [st, lw, ex] of [[INK, 5.4, 4], ['#8b6852', 2.4, 3]]) {
        ctx.strokeStyle = st; ctx.lineWidth = lw;
        for (const a of [0.7, 2.4, -0.7, -2.4]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r + ex), Math.sin(a) * (r + ex)); ctx.stroke(); }
      }
      poly(ctx, 8, r * 0.88, Math.PI / 8); ctx.fillStyle = fl ? '#ffffff' : '#35263d'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
      box(ctx, 2, -4.5, r + 4, 9, col, INK, 2.6);
      circ(ctx, r + 5, 0, e.fireCd < 0.45 ? 4.4 : 3.0, e.fireCd < 0.45 ? '#ffd94d' : '#ffffff');
      circ(ctx, -2, 0, 4.2, '#ff9ec4');
    } else if (e.type === 'splitter') {
      poly(ctx, 7, r * 1.02, 0.2); ctx.fillStyle = fl ? '#ffffff' : '#262d26'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      for (const a of [0.4, 2.5, 4.6]) {
        shape(ctx, [Math.cos(a - 0.3) * r * 0.5, Math.sin(a - 0.3) * r * 0.5, Math.cos(a) * (r + 4.5), Math.sin(a) * (r + 4.5), Math.cos(a + 0.3) * r * 0.5, Math.sin(a + 0.3) * r * 0.5], col, INK, 2.4);
      }
      ctx.strokeStyle = '#e8ff9c'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.4); ctx.lineTo(0, 0); ctx.lineTo(r * 0.6, -r * 0.2); ctx.moveTo(0, 0); ctx.lineTo(-r * 0.2, r * 0.6); ctx.stroke();
    } else if (e.type === 'lancer') {
      shape(ctx, [-r * 0.6, -4, -r - 9, 0, -r * 0.6, 4], '#ff8528');
      shape(ctx, [6, -r * 0.95, -r * 0.85, -r * 0.72, -r * 0.45, 0, -r * 0.85, r * 0.72, 6, r * 0.95], fl ? '#ffffff' : '#5e402c', INK, 2.8);
      shape(ctx, [r + 9, 0, -2, -6.5, -2, 6.5], col, INK, 2.6);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(6, 4); ctx.moveTo(8, -2.5); ctx.lineTo(11, 2.5); ctx.stroke();
    } else {
      ctx.rotate(-aimA);
      box(ctx, -r - 2, -r * 0.75, 8, r * 1.5, '#1b1420', INK, 2.8);
      box(ctx, r - 6, -r * 0.75, 8, r * 1.5, '#1b1420', INK, 2.8);
      poly(ctx, 8, r * 0.94, Math.PI / 8); ctx.fillStyle = fl ? '#ffffff' : '#3d262f'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.fillStyle = fl ? '#ffffff' : '#663c3e'; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
      box(ctx, -r * 0.62, -r * 0.78, 8, 12, '#9b6c4a', INK, 2.6); box(ctx, r * 0.62 - 8, -r * 0.78, 8, 12, '#9b6c4a', INK, 2.6);
      box(ctx, -11, -5, 22, 12, '#ff6e24', INK, 2.2); box(ctx, -8, -2, 16, 6, '#fff0a8');
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      for (const bx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(bx, -5); ctx.lineTo(bx, 7); ctx.stroke(); }
    }
    ctx.restore();

    if ((e.type === 'tank' || e.elite) && e.hp < e.maxHp) {
      const bw = r * 2.1;
      box(ctx, e.x - bw * 0.5 - 1, e.y - r - 13, bw + 2, 6, INK);
      box(ctx, e.x - bw * 0.5, e.y - r - 12, bw * clamp(e.hp / e.maxHp, 0, 1), 4, e.elite ? COLORS.gold : def.color);
    }
  }
}

export function drawProjectilesAndPickups(ctx, time) {
  const badges = { weapon: ['#5df2ff', 'W'], star: ['#ffd94d', '★'], heal: ['#7dffb0', '+'], bomb: ['#ff5d8f', 'B'], magnet: ['#c44dff', 'M'], shield: ['#7dffb0', 'S'] };
  for (const p of G.pickups) {
    const [col, sym] = badges[p.kind] || ['#ffd94d', '•'], bob = Math.sin(time * 6 + p.t) * 2.8;
    stampGlow(ctx, p.x, p.y + bob, 22, col, 0.52); shadow(ctx, p.x, p.y, 10, 6, 2, 10);
    ctx.save(); ctx.translate(p.x, p.y + bob);
    poly(ctx, 8, 12, Math.PI / 8); ctx.fillStyle = '#191426'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
    poly(ctx, 8, 10.2, Math.PI / 8); ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
    ctx.font = "900 12px 'Arial Black',system-ui,sans-serif"; ctx.fillText(sym, 0, 0.5); ctx.restore();
  }

  ctx.save(); ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (b.x < ARENA.x - 10) continue;
    const vx = b.vx * 0.025, vy = b.vy * 0.025;
    for (const [col, lw, k] of [[INK, 6.8, 1], [COLORS.bullet, 4.2, 1], ['#ffffff', 2, 0.6]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - vx * k, b.y - vy * k); ctx.stroke();
    }
  }
  ctx.restore();

  for (const b of G.ebullets) {
    if (b.kind === 'needle') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      shape(ctx, [11, 0, -8, -4.5, -4, 0, -8, 4.5], '#ff3558', INK, 2.4);
      box(ctx, -2, -1.3, 9, 2.6, '#fff5bd'); ctx.restore();
      continue;
    }
    const r = b.kind === 'heavy' ? 7.6 : 5.2;
    circ(ctx, b.x, b.y, r + 2.4, INK);
    circ(ctx, b.x, b.y, r, b.kind === 'heavy' ? '#ff8e2b' : '#ff4d84');
    circ(ctx, b.x, b.y, r * 0.5, '#fff8dc');
  }
}
