// Comic-Cel x Heavy-Metal 2.5D sprites: grounded shadows, thick ink outlines, hard 2-tone
// cel armor splits, 3 Forge Mechs, 7 unique foundry enemies, the Warden Titan Boss, and pods.
import { COLORS, ENEMIES, ARENA } from './config.js';
import { G, clamp, dist2, comboMultiplier } from './state.js';
import { getPilot } from './pilots.js';
import { stampGlow } from './arena-fx.js';

const INK = '#08050d';

function polyPath(ctx, sides, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function drawShadow(ctx, x, y, rx, ry, ox = 4, oy = 7) {
  ctx.fillStyle = 'rgba(0,0,0,0.56)';
  ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawMechIcon(ctx, pilotId, x, y, scale = 1, angle = -Math.PI / 2) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);

  if (pilotId === 'anvil') {
    ctx.fillStyle = '#ff9c38';
    ctx.beginPath();
    ctx.moveTo(-13, -8); ctx.lineTo(-21, -5.5); ctx.lineTo(-13, -3);
    ctx.moveTo(-13, 3); ctx.lineTo(-21, 5.5); ctx.lineTo(-13, 8);
    ctx.fill();
    ctx.fillStyle = '#2d253a'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, -5); ctx.lineTo(15, 5); ctx.lineTo(8, 12); ctx.lineTo(-12, 13);
    ctx.lineTo(-15, 7); ctx.lineTo(-15, -7); ctx.lineTo(-12, -13); ctx.lineTo(8, -12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = s < 0 ? '#ffb84d' : '#d66820';
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(9, s * 6); ctx.lineTo(3, s * 15); ctx.lineTo(-10, s * 14); ctx.lineTo(-12, s * 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.fillRect(-5, s * 9.5 - 1.5, 6, 3);
    }
    ctx.fillStyle = '#4c405c'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(1, 0, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff5b0'; ctx.fillRect(3.5, -4.5, 3.8, 9);
  } else if (pilotId === 'ember') {
    ctx.fillStyle = '#ffae42';
    ctx.beginPath();
    ctx.moveTo(-11, -9); ctx.lineTo(-19, -7); ctx.lineTo(-11, -5);
    ctx.moveTo(-11, -2); ctx.lineTo(-22, 0); ctx.lineTo(-11, 2);
    ctx.moveTo(-11, 5); ctx.lineTo(-19, 7); ctx.lineTo(-11, 9);
    ctx.fill();
    ctx.fillStyle = '#332033'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.fillRect(4, -4.2, 18, 8.4); ctx.strokeRect(4, -4.2, 18, 8.4);
    ctx.fillStyle = '#ff9c38'; ctx.fillRect(8, -1.6, 13, 3.2);
    ctx.fillStyle = '#fff9cc'; ctx.fillRect(10, -0.8, 10, 1.6);
    ctx.fillStyle = '#cc265c'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(10, -5); ctx.lineTo(1, -15); ctx.lineTo(-13, -12);
    ctx.lineTo(-9, 0); ctx.lineTo(-13, 12); ctx.lineTo(1, 15); ctx.lineTo(10, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hard cel top lit plate
    ctx.fillStyle = '#ff6b9b';
    ctx.beginPath();
    ctx.moveTo(9, -5); ctx.lineTo(1, -13.5); ctx.lineTo(-11, -10.5); ctx.lineTo(-6, -2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff0a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-1, 0, 4.8, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#5df2ff';
    ctx.beginPath();
    ctx.moveTo(-10, -6); ctx.lineTo(-20, -4.5); ctx.lineTo(-10, -2.5);
    ctx.moveTo(-10, 2.5); ctx.lineTo(-20, 4.5); ctx.lineTo(-10, 6);
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(18, -4.5); ctx.moveTo(4, 6); ctx.lineTo(18, 4.5); ctx.stroke();
    ctx.strokeStyle = '#d4fcff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(18, -4.5); ctx.moveTo(4, 6); ctx.lineTo(18, 4.5); ctx.stroke();
    ctx.fillStyle = '#158ea8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-4, -14); ctx.lineTo(-13, -9);
    ctx.lineTo(-7, 0); ctx.lineTo(-13, 9); ctx.lineTo(-4, 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hard cel cyan highlight wing
    ctx.fillStyle = '#70f7ff';
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-4, -12.5); ctx.lineTo(-11, -8); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -1.6, 12, 3.2);
    ctx.fillStyle = '#0d1e33'; ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-1, 0, 5.2, 3.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(-1, 0, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawThreatArc(ctx, pl) {
  let bestD2 = 190 * 190, tx = null, ty = null;
  for (const b of G.ebullets) {
    if (b.life <= 0) continue;
    const d2 = dist2(pl.x, pl.y, b.x, b.y);
    if (d2 < bestD2) { bestD2 = d2; tx = b.x; ty = b.y; }
  }
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0) continue;
    const d2 = dist2(pl.x, pl.y, e.x, e.y);
    if (d2 < bestD2) { bestD2 = d2; tx = e.x; ty = e.y; }
  }
  if (tx === null) return;
  const urg = clamp(1 - (Math.sqrt(bestD2) - 36) / 154, 0.25, 1);
  const ang = Math.atan2(ty - pl.y, tx - pl.x);
  ctx.save();
  ctx.translate(pl.x, pl.y);
  ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.arc(0, 0, 29, ang - 0.56, ang + 0.56); ctx.stroke();
  ctx.strokeStyle = urg > 0.62 ? '#ff3558' : '#ffb838'; ctx.lineWidth = 3.2; ctx.globalAlpha = 0.55 + 0.45 * urg;
  ctx.beginPath(); ctx.arc(0, 0, 29, ang - 0.56, ang + 0.56); ctx.stroke();
  ctx.rotate(ang);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(37, 0); ctx.lineTo(30, -4.5); ctx.lineTo(31.5, 0); ctx.lineTo(30, 4.5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawPlayerShip(ctx, time) {
  const pl = G.player;
  if (!pl || pl.dead) return;
  const pilot = getPilot(G.pilotId);
  for (const tp of pl.trail) {
    const a = clamp(tp.life / 0.45, 0, 1);
    ctx.save();
    ctx.globalAlpha = a * (G.runStats?.trailBlaze ? 0.62 : 0.36);
    drawMechIcon(ctx, G.pilotId, tp.x, tp.y, 0.94, tp.angle);
    if (G.runStats?.trailBlaze) stampGlow(ctx, tp.x, tp.y, 20, '#ff8528', a * 0.48);
    ctx.restore();
  }
  const blinkOff = pl.invuln > 0 && Math.floor(time * 22) % 2 === 1 && pl.dashT <= 0;
  const mult = comboMultiplier();
  stampGlow(ctx, pl.x, pl.y, 36 + mult * 3, pilot.color, 0.44);
  drawShadow(ctx, pl.x, pl.y, 17, 13, 4, 8);

  if (pl.magnetT > 0) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,217,77,0.55)'; ctx.setLineDash([5, 6]); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(pl.x, pl.y, 25 + 3 * Math.sin(time * 9), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (pl.shield) {
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(time * 1.4);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.8; polyPath(ctx, 6, 23, 0); ctx.stroke();
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2.4; polyPath(ctx, 6, 23, 0); ctx.stroke();
    ctx.restore();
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
  drawShadow(ctx, e.x, e.y, e.radius * 1.44, e.radius * 0.96, 7, 14);

  ctx.save();
  ctx.translate(e.x, e.y);

  // Rotating molten foundry gear ring
  ctx.save(); ctx.rotate(time * (0.45 + ph * 0.5));
  ctx.strokeStyle = ph >= 1 ? 'rgba(255,217,77,0.68)' : 'rgba(255,112,150,0.48)';
  ctx.lineWidth = 2.6; ctx.setLineDash([14, 8]);
  ctx.beginPath(); ctx.arc(0, 0, e.radius + 13, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Triple crowned top smokestacks venting hot furnace jets
  for (const sx of [-20, 0, 20]) {
    const sy = sx === 0 ? -e.radius - 2 : -e.radius + 4;
    ctx.fillStyle = '#ff9c38';
    ctx.beginPath(); ctx.moveTo(sx - 5, sy); ctx.lineTo(sx, sy - 14 - Math.sin(time * 18 + sx) * 3); ctx.lineTo(sx + 5, sy); ctx.fill();
    ctx.fillStyle = '#382a44'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.fillRect(sx - 6, sy - 2, 12, 14); ctx.strokeRect(sx - 6, sy - 2, 12, 14);
    ctx.fillStyle = '#c9935a'; ctx.fillRect(sx - 7, sy - 3, 14, 3);
  }

  // Twin Articulated Piston Hammer-Claws (hard cel-shaded gauntlets)
  const spread = 32 + ph * 5, bob = Math.sin(time * (3.5 + ph * 2)) * 3;
  for (const dir of [-1, 1]) {
    ctx.save(); ctx.scale(dir, 1);
    ctx.fillStyle = '#8b6246'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.fillRect(20, -10, 22, 18); ctx.strokeRect(20, -10, 22, 18);
    ctx.fillStyle = fl ? '#ffffff' : '#2a1e36'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(26, -24 + bob); ctx.lineTo(spread + 26, -14 + bob);
    ctx.lineTo(spread + 22, 22 + bob); ctx.lineTo(spread + 4, 32 + bob); ctx.lineTo(24, 18 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fl ? '#ffffff' : '#4f3b62';
    ctx.beginPath(); ctx.moveTo(28, -22 + bob); ctx.lineTo(spread + 23, -13 + bob); ctx.lineTo(spread + 21, 0 + bob); ctx.lineTo(27, -2 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = armorHi; ctx.lineWidth = 2.2;
    ctx.strokeRect(spread + 1, -7 + bob, 16, 16);
    ctx.fillStyle = coreCol; ctx.fillRect(spread + 2, -6 + bob, 14, 14);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(spread + 5, -2 + bob, 8, 6);
    ctx.restore();
  }

  // Cathedral-Iron Main Carapace (hard 2-tone cel split)
  ctx.fillStyle = fl ? '#ffffff' : '#24182e'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  polyPath(ctx, 8, e.radius * 0.96, Math.PI / 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fl ? '#ffffff' : '#4a365c';
  ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.88, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();

  // Layered crimson cathedral chest armor plates
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  for (const dir of [-1, 1]) {
    ctx.fillStyle = dir < 0 ? armorHi : armorLo;
    ctx.beginPath();
    ctx.moveTo(dir * 30, -18); ctx.lineTo(dir * 10, -28); ctx.lineTo(dir * 10, 26); ctx.lineTo(dir * 28, 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Forward iron pincer fangs
  ctx.fillStyle = '#402f4d'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 24, 20); ctx.lineTo(dir * 12, e.radius + 11); ctx.lineTo(dir * 5, 25);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Exposed Ribbed Smelting Reactor Core
  ctx.fillStyle = INK; ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = coreCol; ctx.beginPath(); ctx.arc(0, 0, 13.5 + Math.sin(time * 9) * 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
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
      ctx.save(); ctx.translate(e.x, e.y);
      ctx.strokeStyle = def.color; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(0, 0, e.radius * (1 + rem * 0.95), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      continue;
    }
    if (e.type === 'boss') { drawWardenBoss(ctx, e, time); continue; }

    // Anvil Lancer hazard-chevron laser corridor during windup
    if (e.type === 'lancer' && e.mode === 'windup') {
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dashA);
      ctx.fillStyle = 'rgba(255,217,77,0.14)'; ctx.fillRect(0, -11, 330, 22);
      ctx.strokeStyle = 'rgba(255,217,77,0.92)'; ctx.lineWidth = 2.6; ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, 0); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2.4;
      const shift = (time * 140) % 44;
      for (let cx = 28 + shift; cx < 310; cx += 44) {
        ctx.beginPath(); ctx.moveTo(cx - 7, -7); ctx.lineTo(cx + 2, 0); ctx.lineTo(cx - 7, 7); ctx.stroke();
      }
      ctx.restore();
    }

    const fl = e.flash > 0, bodyCol = fl ? '#ffffff' : def.color;
    const aimA = e.type === 'lancer' && (e.mode === 'windup' || e.mode === 'dash')
      ? e.dashA
      : e.type === 'chaser' || e.type === 'dart' || e.type === 'shooter' || e.type === 'mini'
        ? Math.atan2(G.player.y - e.y, G.player.x - e.x) : e.angle;

    stampGlow(ctx, e.x, e.y, e.radius * 1.9, def.color, e.elite ? 0.56 : 0.30);
    drawShadow(ctx, e.x, e.y, e.radius * 1.05, e.radius * 0.78, 3.5, 6);

    if (e.type === 'weaver') {
      const mA = Math.atan2(e.vy, e.vx);
      for (let seg = 2; seg >= 1; seg--) {
        const sw = Math.sin(time * 7 + e.seed + seg * 1.2) * 5;
        const tx = e.x - Math.cos(mA) * seg * 12 - Math.sin(mA) * sw;
        const ty = e.y - Math.sin(mA) * seg * 12 + Math.cos(mA) * sw;
        const sr = e.radius * (0.72 - seg * 0.14);
        ctx.fillStyle = fl ? '#ffffff' : '#2e1d44'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(tx, ty, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyCol; ctx.beginPath(); ctx.arc(tx, ty, sr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.save(); ctx.translate(e.x, e.y);
    if (e.elite) {
      ctx.save(); ctx.rotate(-time * 1.8);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; polyPath(ctx, 4, e.radius + 8, 0); ctx.stroke();
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4; polyPath(ctx, 4, e.radius + 8, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(aimA);
    const r = e.radius;

    if (e.type === 'chaser') {
      ctx.fillStyle = fl ? '#ffffff' : '#3a1a28'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(2, -r * 0.72); ctx.lineTo(r + 4, -r * 0.95); ctx.lineTo(r * 0.45, -2);
      ctx.moveTo(2, r * 0.72); ctx.lineTo(r + 4, r * 0.95); ctx.lineTo(r * 0.45, 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff9c38'; ctx.fillRect(-r * 0.45, -3, r * 0.55, 6);
      ctx.fillStyle = '#fff5a8';
      ctx.beginPath(); ctx.arc(r * 0.34, -3.5, 2.4, 0, Math.PI * 2); ctx.arc(r * 0.34, 3.5, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'dart') {
      const flap = 0.75 + 0.25 * Math.sin(time * 42 + e.seed);
      ctx.fillStyle = 'rgba(255,220,120,0.52)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-2, -r * 0.95 * flap, r * 0.65, r * 0.32, -0.45, 0, Math.PI * 2);
      ctx.ellipse(-2, r * 0.95 * flap, r * 0.65, r * 0.32, 0.45, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(r + 5, 0); ctx.lineTo(1, -r * 0.65); ctx.lineTo(-r, -r * 0.32);
      ctx.lineTo(-r - 3, 0); ctx.lineTo(-r, r * 0.32); ctx.lineTo(1, r * 0.65);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.fillRect(-r * 0.55, -r * 0.34, 3, r * 0.68); ctx.fillRect(-r * 0.1, -r * 0.48, 3, r * 0.96);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(r * 0.35, -1.6, 4.5, 3.2);
    } else if (e.type === 'mini') {
      ctx.fillStyle = bodyCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(r + 4, 0); ctx.lineTo(-r * 0.3, -r * 0.8); ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.3, r * 0.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -1.2, r * 0.65, 2.4);
    } else if (e.type === 'weaver') {
      ctx.fillStyle = fl ? '#ffffff' : '#2e1d44'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      polyPath(ctx, 6, r * 0.96, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(r * 0.2, -r * 0.72); ctx.lineTo(r + 5, -r * 0.35); ctx.lineTo(r * 0.35, -2);
      ctx.moveTo(r * 0.2, r * 0.72); ctx.lineTo(r + 5, r * 0.35); ctx.lineTo(r * 0.35, 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5d0ff'; ctx.beginPath(); ctx.arc(2, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'shooter') {
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      for (const a of [0.7, 2.4, -0.7, -2.4]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); ctx.stroke(); }
      ctx.strokeStyle = '#8b6852'; ctx.lineWidth = 2.4;
      for (const a of [0.7, 2.4, -0.7, -2.4]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3)); ctx.stroke(); }
      ctx.fillStyle = fl ? '#ffffff' : '#35263d'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      polyPath(ctx, 8, r * 0.88, Math.PI / 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol; ctx.fillRect(2, -4.5, r + 4, 9); ctx.strokeRect(2, -4.5, r + 4, 9);
      ctx.fillStyle = e.fireCd < 0.45 ? '#ffd94d' : '#ffffff';
      ctx.beginPath(); ctx.arc(r + 5, 0, e.fireCd < 0.45 ? 4.4 : 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9ec4'; ctx.beginPath(); ctx.arc(-2, 0, 4.2, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'splitter') {
      ctx.fillStyle = fl ? '#ffffff' : '#262d26'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      polyPath(ctx, 7, r * 1.02, 0.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol;
      for (const a of [0.4, 2.5, 4.6]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.3) * r * 0.5, Math.sin(a - 0.3) * r * 0.5);
        ctx.lineTo(Math.cos(a) * (r + 4.5), Math.sin(a) * (r + 4.5));
        ctx.lineTo(Math.cos(a + 0.3) * r * 0.5, Math.sin(a + 0.3) * r * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = '#e8ff9c'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.4); ctx.lineTo(0, 0); ctx.lineTo(r * 0.6, -r * 0.2);
      ctx.moveTo(0, 0); ctx.lineTo(-r * 0.2, r * 0.6); ctx.stroke();
    } else if (e.type === 'lancer') {
      ctx.fillStyle = '#ff8528';
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -4); ctx.lineTo(-r - 9, 0); ctx.lineTo(-r * 0.6, 4); ctx.fill();
      ctx.fillStyle = fl ? '#ffffff' : '#5e402c'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(6, -r * 0.95); ctx.lineTo(-r * 0.85, -r * 0.72); ctx.lineTo(-r * 0.45, 0);
      ctx.lineTo(-r * 0.85, r * 0.72); ctx.lineTo(6, r * 0.95);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.moveTo(r + 9, 0); ctx.lineTo(-2, -6.5); ctx.lineTo(-2, 6.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(6, 4); ctx.moveTo(8, -2.5); ctx.lineTo(11, 2.5); ctx.stroke();
    } else {
      ctx.rotate(-aimA);
      ctx.fillStyle = '#1b1420'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.fillRect(-r - 2, -r * 0.75, 8, r * 1.5); ctx.strokeRect(-r - 2, -r * 0.75, 8, r * 1.5);
      ctx.fillRect(r - 6, -r * 0.75, 8, r * 1.5); ctx.strokeRect(r - 6, -r * 0.75, 8, r * 1.5);
      ctx.fillStyle = fl ? '#ffffff' : '#3d262f'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
      polyPath(ctx, 8, r * 0.94, Math.PI / 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = fl ? '#ffffff' : '#663c3e';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
      ctx.fillStyle = '#9b6c4a';
      ctx.fillRect(-r * 0.62, -r * 0.78, 8, 12); ctx.strokeRect(-r * 0.62, -r * 0.78, 8, 12);
      ctx.fillRect(r * 0.62 - 8, -r * 0.78, 8, 12); ctx.strokeRect(r * 0.62 - 8, -r * 0.78, 8, 12);
      ctx.fillStyle = '#ff6e24'; ctx.fillRect(-11, -5, 22, 12);
      ctx.fillStyle = '#fff0a8'; ctx.fillRect(-8, -2, 16, 6);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      for (const bx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(bx, -5); ctx.lineTo(bx, 7); ctx.stroke(); }
      ctx.strokeRect(-11, -5, 22, 12);
    }
    ctx.restore();

    if ((e.type === 'tank' || e.elite) && e.hp < e.maxHp) {
      const bw = e.radius * 2.1;
      ctx.fillStyle = INK; ctx.fillRect(e.x - bw * 0.5 - 1, e.y - e.radius - 13, bw + 2, 6);
      ctx.fillStyle = e.elite ? COLORS.gold : def.color;
      ctx.fillRect(e.x - bw * 0.5, e.y - e.radius - 12, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    }
  }
}

export function drawProjectilesAndPickups(ctx, time) {
  const badges = {
    weapon: ['#5df2ff', 'W'], star: ['#ffd94d', '★'], heal: ['#7dffb0', '+'],
    bomb: ['#ff5d8f', 'B'], magnet: ['#c44dff', 'M'], shield: ['#7dffb0', 'S'],
  };
  for (const p of G.pickups) {
    const [col, sym] = badges[p.kind] || ['#ffd94d', '•'];
    const bob = Math.sin(time * 6 + p.t) * 2.8;
    stampGlow(ctx, p.x, p.y + bob, 22, col, 0.52);
    drawShadow(ctx, p.x, p.y, 10, 6, 2, 10);
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = '#191426'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    polyPath(ctx, 8, 12, Math.PI / 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; polyPath(ctx, 8, 10.2, Math.PI / 8); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = "900 12px 'Arial Black', system-ui, sans-serif";
    ctx.fillText(sym, 0, 0.5);
    ctx.restore();
  }

  ctx.save(); ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (b.x < ARENA.x - 10) continue;
    const vx = b.vx * 0.025, vy = b.vy * 0.025;
    ctx.strokeStyle = INK; ctx.lineWidth = 6.8;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - vx, b.y - vy); ctx.stroke();
    ctx.strokeStyle = COLORS.bullet; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - vx, b.y - vy); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - vx * 0.6, b.y - vy * 0.6); ctx.stroke();
  }
  ctx.restore();

  for (const b of G.ebullets) {
    if (b.kind === 'needle') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = '#ff3558'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-8, -4.5); ctx.lineTo(-4, 0); ctx.lineTo(-8, 4.5); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff5bd'; ctx.fillRect(-2, -1.3, 9, 2.6);
      ctx.restore();
      continue;
    }
    const r = b.kind === 'heavy' ? 7.6 : 5.2;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(b.x, b.y, r + 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.kind === 'heavy' ? '#ff8e2b' : '#ff4d84';
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.5, 0, Math.PI * 2); ctx.fill();
  }
}
