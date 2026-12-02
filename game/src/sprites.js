// Actor and projectile rendering: 3 selectable Forge Mechs, 7 readable enemy
// archetypes, the segmented Warden Boss, nearest-threat indicator, and glowing pickups.
import { COLORS, ENEMIES, ARENA } from './config.js';
import { G, clamp, dist2, comboMultiplier } from './state.js';
import { getPilot } from './pilots.js';
import { stampGlow } from './arena-fx.js';

function polygonPath(ctx, sides, radius, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawMechIcon(ctx, pilotId, x, y, scale = 1, angle = -Math.PI / 2) {
  const p = getPilot(pilotId);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  ctx.fillStyle = p.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;

  if (pilotId === 'anvil') {
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(6, -13);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-15, -6);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-10, 14);
    ctx.lineTo(6, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.fillRect(-6, -12, 9, 4);
    ctx.fillRect(-6, 8, 9, 4);
  } else if (pilotId === 'ember') {
    ctx.beginPath();
    ctx.moveTo(19, -2.5);
    ctx.lineTo(19, 2.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(-2, 14);
    ctx.lineTo(-14, 11);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-2, -14);
    ctx.lineTo(5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.fillRect(4, -2, 13, 4);
  } else {
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-5, -13);
    ctx.lineTo(-13, -7);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-13, 7);
    ctx.lineTo(-5, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(3, -8);
    ctx.moveTo(16, 4);
    ctx.lineTo(3, 8);
    ctx.stroke();
  }

  ctx.fillStyle = p.coreColor;
  ctx.beginPath();
  ctx.arc(-1, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThreatArc(ctx, pl) {
  let bestD2 = 190 * 190;
  let tx = null;
  let ty = null;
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
  const dist = Math.sqrt(bestD2);
  const urg = clamp(1 - (dist - 36) / 154, 0.25, 1);
  const ang = Math.atan2(ty - pl.y, tx - pl.x);
  ctx.save();
  ctx.translate(pl.x, pl.y);
  ctx.strokeStyle = urg > 0.65 ? '#ff3b5c' : '#ffae34';
  ctx.lineWidth = 3.2;
  ctx.globalAlpha = 0.45 + 0.55 * urg;
  ctx.beginPath();
  ctx.arc(0, 0, 27, ang - 0.55, ang + 0.55);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(Math.cos(ang) * 31, Math.sin(ang) * 31, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayerShip(ctx, time) {
  const pl = G.player;
  if (!pl || pl.dead) return;
  const pilot = getPilot(G.pilotId);

  // Dash afterimages
  for (const tp of pl.trail) {
    const a = clamp(tp.life / 0.45, 0, 1);
    ctx.save();
    ctx.globalAlpha = a * (G.runStats?.trailBlaze ? 0.58 : 0.34);
    drawMechIcon(ctx, G.pilotId, tp.x, tp.y, 0.94, tp.angle);
    if (G.runStats?.trailBlaze) stampGlow(ctx, tp.x, tp.y, 18, '#ff8e3c', a * 0.42);
    ctx.restore();
  }

  const blinkOff = pl.invuln > 0 && Math.floor(time * 22) % 2 === 1 && pl.dashT <= 0;
  const mult = comboMultiplier();
  stampGlow(ctx, pl.x, pl.y, 32 + mult * 3, pilot.color, 0.42);

  if (pl.magnetT > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,217,77,0.45)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, 24 + 3 * Math.sin(time * 9), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (pl.shield) {
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    polygonPath(ctx, 6, 22, 0);
    ctx.stroke();
    ctx.restore();
  }

  if (!blinkOff) {
    drawMechIcon(ctx, G.pilotId, pl.x, pl.y, 1.05, pl.angle);
    if (mult >= 3) {
      const heatCol = mult >= 6 ? '#ffd94d' : '#ff9d4d';
      stampGlow(ctx, pl.x, pl.y, 14 + mult * 1.5, heatCol, 0.55);
    }
  }

  if (G.state === 'playing') drawThreatArc(ctx, pl);
}

function drawWardenBoss(ctx, e, time) {
  const def = ENEMIES.boss;
  const flash = e.flash > 0;
  const phase = e.phase || 0;
  const hullColor = flash ? '#ffffff' : '#2a182d';
  const armorColor = flash ? '#ffffff' : (phase === 2 ? '#ff3b5c' : def.color);
  const glowColor = phase === 2 ? '#ffd94d' : '#ff9d4d';

  stampGlow(ctx, e.x, e.y, e.radius * 2.1, armorColor, 0.48);
  ctx.save();
  ctx.translate(e.x, e.y);

  // Outer rotating forge-gear aura
  ctx.save();
  ctx.rotate(time * (0.5 + phase * 0.45));
  ctx.strokeStyle = phase >= 1 ? 'rgba(255,217,77,0.55)' : 'rgba(255,93,143,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Articulated shoulder pauldrons
  const wingSpread = 28 + phase * 5;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = hullColor;
    ctx.strokeStyle = armorColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, -22);
    ctx.lineTo(wingSpread + 20, -10);
    ctx.lineTo(wingSpread + 14, 18);
    ctx.lineTo(22, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = glowColor;
    ctx.fillRect(24, -6, 12, 12);
    ctx.restore();
  }

  // Segmented main chassis armor
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = armorColor;
  ctx.lineWidth = 3.2;
  polygonPath(ctx, 8, e.radius * 0.92, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // Front pincer rams
  ctx.fillStyle = armorColor;
  ctx.beginPath();
  ctx.moveTo(-22, 20);
  ctx.lineTo(-10, e.radius + 8);
  ctx.lineTo(-4, 24);
  ctx.moveTo(22, 20);
  ctx.lineTo(10, e.radius + 8);
  ctx.lineTo(4, 24);
  ctx.fill();

  // Molten furnace reactor core
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(0, 0, 14 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawEnemies(ctx, time) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    const def = ENEMIES[e.type];

    // Non-damaging spawn-in telegraph
    if (e.spawnT > 0) {
      const rem = clamp(e.spawnT / Math.max(0.01, e.spawnMax), 0, 1);
      stampGlow(ctx, e.x, e.y, e.radius * 1.9, def.color, 0.35);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * (1 + rem * 0.9), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (e.type === 'boss') {
      drawWardenBoss(ctx, e, time);
      continue;
    }

    // Lancer locked dash sightline while winding up
    if (e.type === 'lancer' && e.mode === 'windup') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,225,77,0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.dashA) * 320, e.y + Math.sin(e.dashA) * 320);
      ctx.stroke();
      ctx.restore();
    }

    const bodyCol = e.flash > 0 ? '#ffffff' : def.color;
    const trimCol = e.flash > 0 ? '#ffffff' : '#1b1124';
    const aimA = e.type === 'lancer' && (e.mode === 'windup' || e.mode === 'dash')
      ? e.dashA
      : e.type === 'chaser' || e.type === 'dart' || e.type === 'shooter' || e.type === 'mini'
        ? Math.atan2(G.player.y - e.y, G.player.x - e.x)
        : e.angle;

    stampGlow(ctx, e.x, e.y, e.radius * 1.75, def.color, e.elite ? 0.50 : 0.28);

    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.elite) {
      ctx.save();
      ctx.rotate(-time * 1.8);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      polygonPath(ctx, 4, e.radius + 7, 0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(aimA);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = bodyCol;
    ctx.fillStyle = trimCol;

    if (e.type === 'chaser') {
      // Horned Slag Imp wedge
      ctx.beginPath();
      ctx.moveTo(e.radius + 2, 0);
      ctx.lineTo(-e.radius * 0.4, -e.radius * 0.95);
      ctx.lineTo(-e.radius * 0.9, -e.radius * 0.45);
      ctx.lineTo(-e.radius * 0.45, 0);
      ctx.lineTo(-e.radius * 0.9, e.radius * 0.45);
      ctx.lineTo(-e.radius * 0.4, e.radius * 0.95);
      ctx.closePath();
      ctx.fillStyle = bodyCol;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fff5bd';
      ctx.beginPath();
      ctx.arc(e.radius * 0.25, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'dart' || e.type === 'mini') {
      // Swept Spark Wasp striker
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius * 0.85, -e.radius * 0.72);
      ctx.lineTo(-e.radius * 0.45, 0);
      ctx.lineTo(-e.radius * 0.85, e.radius * 0.72);
      ctx.closePath();
      ctx.fillStyle = bodyCol;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -1.5, e.radius * 0.7, 3);
    } else if (e.type === 'weaver') {
      // Twin-pod Chain Viper
      polygonPath(ctx, 5, e.radius * 0.95, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.arc(0, -e.radius * 0.72, 3.6, 0, Math.PI * 2);
      ctx.arc(0, e.radius * 0.72, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'shooter') {
      // Octagonal Rivet Turret + aiming cannon
      polygonPath(ctx, 8, e.radius * 0.95, Math.PI / 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bodyCol;
      ctx.fillRect(2, -3.5, e.radius + 3, 7);
      ctx.fillStyle = e.fireCd < 0.4 ? COLORS.gold : '#ffffff';
      ctx.beginPath();
      ctx.arc(e.radius + 3, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'splitter') {
      // Cracked crystal Ore Splitter
      polygonPath(ctx, 6, e.radius, Math.PI / 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e8ff9c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-e.radius * 0.55, -e.radius * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(e.radius * 0.6, -e.radius * 0.25);
      ctx.moveTo(0, 0);
      ctx.lineTo(-e.radius * 0.2, e.radius * 0.65);
      ctx.stroke();
    } else if (e.type === 'lancer') {
      // Heavy arrowhead Anvil Lancer
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(-e.radius * 0.7, -e.radius * 0.92);
      ctx.lineTo(-e.radius * 0.35, 0);
      ctx.lineTo(-e.radius * 0.7, e.radius * 0.92);
      ctx.closePath();
      ctx.fillStyle = bodyCol;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else {
      // Boiler Colossus Tank
      ctx.rotate(-aimA);
      polygonPath(ctx, 8, e.radius, Math.PI / 8);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ff9d4d';
      ctx.fillRect(-e.radius * 0.65, -e.radius * 0.55, 6, 10);
      ctx.fillRect(e.radius * 0.65 - 6, -e.radius * 0.55, 6, 10);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(-9, -4, 18, 8);
    }
    ctx.restore();

    // Small overhead HP gauge for tank / elite enemies
    if ((e.type === 'tank' || e.elite) && e.hp < e.maxHp) {
      const bw = e.radius * 2;
      const frac = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 11, bw, 4);
      ctx.fillStyle = e.elite ? COLORS.gold : def.color;
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 11, bw * frac, 4);
    }
  }
}

export function drawProjectilesAndPickups(ctx, time) {
  // Pickups
  const badgeMap = {
    weapon: ['#5df2ff', 'W'],
    star: ['#ffd94d', '★'],
    heal: ['#7dffb0', '+'],
    bomb: ['#ff5d8f', 'B'],
    magnet: ['#c44dff', 'M'],
    shield: ['#7dffb0', 'S'],
  };
  for (const p of G.pickups) {
    const [col, sym] = badgeMap[p.kind] || ['#ffd94d', '•'];
    const bob = Math.sin(time * 6 + p.t) * 2.5;
    stampGlow(ctx, p.x, p.y + bob, 20, col, 0.45);
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = 'rgba(12,10,22,0.92)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(sym, 0, 0.5);
    ctx.restore();
  }

  // Player plasma bolts
  ctx.save();
  ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (b.x < ARENA.x - 10) continue;
    const vx = b.vx * 0.022;
    const vy = b.vy * 0.022;
    ctx.strokeStyle = COLORS.bullet;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - vx, b.y - vy);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - vx * 0.65, b.y - vy * 0.65);
    ctx.stroke();
  }
  ctx.restore();

  // Enemy bullets (dark outline + neon rim + white core for instant thumbnail contrast)
  for (const b of G.ebullets) {
    if (b.kind === 'needle') {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.fillStyle = '#ff3b5c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-7, -4);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const r = b.kind === 'heavy' ? 7.2 : 5.0;
    const rim = b.kind === 'heavy' ? '#ff9d4d' : COLORS.enemyBullet;
    ctx.fillStyle = '#120816';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }
}
