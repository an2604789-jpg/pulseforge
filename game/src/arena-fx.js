// Foundry battlefield layers: glow sprite cache, reactive obsidian-iron floor,
// interactive slag barrels & forge vents, telegraphed beams/slams, lightning arcs, and VFX.
import { W, H, COLORS, ARENA, ARENA_B, WAVE_HUES } from './config.js';
import { G, clamp, comboMultiplier } from './state.js';

const glowCache = new Map();

export function stampGlow(ctx, x, y, radius, hexColor, alpha = 1) {
  if (radius <= 0 || alpha <= 0.005) return;
  let sprite = glowCache.get(hexColor);
  if (!sprite && typeof document !== 'undefined') {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, hexColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    glowCache.set(hexColor, c);
    sprite = c;
  }
  if (!sprite) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

export function traceAnvilSilhouette(ctx) {
  ctx.beginPath();
  ctx.moveTo(-78, -32);
  ctx.lineTo(84, -32);
  ctx.quadraticCurveTo(106, -32, 112, -16);
  ctx.lineTo(64, -2);
  ctx.lineTo(42, 4);
  ctx.lineTo(48, 30);
  ctx.lineTo(68, 42);
  ctx.lineTo(-68, 42);
  ctx.lineTo(-46, 30);
  ctx.lineTo(-40, 4);
  ctx.lineTo(-88, -14);
  ctx.lineTo(-104, -24);
  ctx.closePath();
}

export function drawForgeEmblem(ctx, time) {
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.1);
  ctx.save();
  ctx.translate(W * 0.5, 178);
  ctx.scale(2.1, 2.1);
  traceAnvilSilhouette(ctx);
  ctx.fillStyle = 'rgba(26,18,36,0.52)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = `rgba(255,157,77,${0.26 * pulse})`;
  ctx.stroke();
  ctx.restore();
}

export function drawFrameCorners(ctx) {
  const arm = 22;
  const pad = 16;
  ctx.save();
  ctx.lineWidth = 2.4;
  const corners = [
    [pad, pad, 1, 1, COLORS.player],
    [W - pad, pad, -1, 1, '#ff9d4d'],
    [pad, H - pad, 1, -1, '#ff9d4d'],
    [W - pad, H - pad, -1, -1, COLORS.player],
  ];
  for (const [cx, cy, sx, sy, col] of corners) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx + sx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * arm);
    ctx.stroke();
  }
  ctx.restore();
}

function warpDisplacement(gx, gy) {
  let ox = 0;
  let oy = 0;
  for (let i = 0; i < G.warps.length; i++) {
    const w = G.warps[i];
    const decay = Math.max(0, 1 - w.t / 0.85);
    if (decay <= 0) continue;
    const dx = gx - w.x;
    const dy = gy - w.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1 && dist < 240) {
      const wave = Math.sin(dist * 0.09 - w.t * 18) * w.amp * decay * (1 - dist / 240);
      ox += (dx / dist) * wave;
      oy += (dy / dist) * wave;
    }
  }
  return [gx + ox, gy + oy];
}

export function drawFoundryArena(ctx, time) {
  const hue = WAVE_HUES[Math.max(0, G.wave - 1) % WAVE_HUES.length];
  const bgGrad = ctx.createRadialGradient(W * 0.5, (ARENA.y + ARENA_B) * 0.5, 40, W * 0.5, H * 0.5, W * 0.72);
  bgGrad.addColorStop(0, `hsla(${hue}, 38%, 12%, 1)`);
  bgGrad.addColorStop(0.55, '#0c0916');
  bgGrad.addColorStop(1, '#05040b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Drifting foundry sparks / deep stars
  for (let i = 0; i < G.stars.length; i++) {
    const st = G.stars[i];
    const flicker = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2.2 + st.tw));
    ctx.fillStyle = i % 5 === 0 ? `rgba(255,168,84,${flicker})` : `rgba(170,192,255,${flicker * 0.65})`;
    ctx.fillRect(st.x, st.y, st.s, st.s);
  }

  // Obsidian arena well + reactive heat grid clipped inside playfield
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.clip();

  const mult = comboMultiplier();
  const heat = clamp((mult - 1) / 7, 0, 1);
  const pulse = 0.8 + 0.2 * Math.sin(time * 3.1) + G.audio.intensity * 0.18;

  const step = 48;
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${96 + Math.round(heat * 130)},${102 + Math.round(heat * 36)},${200 - Math.round(heat * 110)},${0.13 + heat * 0.08})`;
  for (let gx = ARENA.x; gx <= ARENA.x + ARENA.w + step; gx += step) {
    ctx.beginPath();
    for (let gy = ARENA.y; gy <= ARENA_B + step; gy += step) {
      const [px, py] = warpDisplacement(gx, gy);
      if (gy === ARENA.y) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  for (let gy = ARENA.y; gy <= ARENA_B + step; gy += step) {
    ctx.beginPath();
    for (let gx = ARENA.x; gx <= ARENA.x + ARENA.w + step; gx += step) {
      const [px, py] = warpDisplacement(gx, gy);
      if (gx === ARENA.x) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Central heated anvil engraving reacting to combo multiplier
  const cx = W * 0.5;
  const cy = (ARENA.y + ARENA_B) * 0.5;
  stampGlow(ctx, cx, cy, 175 + heat * 65, '#ff8e3c', (0.14 + heat * 0.22) * pulse);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.85, 1.85);
  traceAnvilSilhouette(ctx);
  ctx.fillStyle = `rgba(38,20,24,${0.26 + heat * 0.22})`;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = `rgba(255,${148 + Math.round(heat * 70)},${68 + Math.round(heat * 28)},${(0.18 + heat * 0.36) * pulse})`;
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Iron perimeter rail and corner rivets
  ctx.strokeStyle = 'rgba(255,157,77,0.44)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  const rivets = [
    [ARENA.x + 8, ARENA.y + 8],
    [ARENA.x + ARENA.w - 8, ARENA.y + 8],
    [ARENA.x + 8, ARENA_B - 8],
    [ARENA.x + ARENA.w - 8, ARENA_B - 8],
  ];
  ctx.fillStyle = '#ff9d4d';
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawArenaHazards(ctx, time) {
  // Foundry Floor Vents
  for (const v of G.vents) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.fillStyle = '#141020';
    ctx.beginPath();
    ctx.arc(0, 0, v.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = v.phase === 'erupt' ? '#ff9d4d' : v.phase === 'warn' ? '#ffd94d' : '#4f446b';
    ctx.lineWidth = v.phase === 'idle' ? 2 : 3;
    ctx.stroke();

    // Grill slats
    ctx.strokeStyle = '#261e38';
    ctx.lineWidth = 3;
    for (let s = -22; s <= 22; s += 11) {
      const span = Math.sqrt(Math.max(0, (v.r - 8) * (v.r - 8) - s * s));
      ctx.beginPath();
      ctx.moveTo(-span, s);
      ctx.lineTo(span, s);
      ctx.stroke();
    }

    if (v.phase === 'warn') {
      const prog = clamp(1 - v.timer / 1.3, 0, 1);
      stampGlow(ctx, 0, 0, v.r * 1.4, '#ffae34', 0.30 + 0.16 * Math.sin(time * 18));
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, v.r - 4, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,157,77,0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, v.r * (0.35 + prog * 0.65), 0, Math.PI * 2);
      ctx.fill();
    } else if (v.phase === 'erupt') {
      stampGlow(ctx, 0, 0, v.r * 1.8, '#ff7733', 0.68);
      ctx.fillStyle = 'rgba(255,120,42,0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, v.r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b8';
      ctx.beginPath();
      ctx.arc(0, 0, v.r * (0.44 + 0.08 * Math.sin(time * 24)), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,120,48,0.12)';
      ctx.beginPath();
      ctx.arc(0, 0, v.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Explosive Slag Barrels
  for (const b of G.barrels) {
    if (b.dead) continue;
    const damaged = b.hp < b.maxHp;
    const pulse = 0.8 + 0.2 * Math.sin(time * (damaged ? 14 : 6));
    stampGlow(ctx, b.x, b.y, b.r * 2.2, '#ff8e3c', damaged ? 0.52 * pulse : 0.34);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = b.flash > 0 ? '#ffffff' : '#331d28';
    ctx.strokeStyle = '#ff9d4d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hazard chevron band
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.72, -3);
    ctx.lineTo(0, -8);
    ctx.lineTo(b.r * 0.72, -3);
    ctx.moveTo(-b.r * 0.72, 5);
    ctx.lineTo(0, 0);
    ctx.lineTo(b.r * 0.72, 5);
    ctx.stroke();

    // Core fuel dot
    ctx.fillStyle = damaged ? '#ffffff' : '#ff6b3d';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawTelegraphsAndBeams(ctx, time) {
  // Boss Hammer Slams
  for (const s of G.slams) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (!s.done) {
      const rem = clamp(s.warnT / Math.max(0.01, s.maxWarn), 0, 1);
      stampGlow(ctx, 0, 0, s.r * 1.15, '#ff4d6d', 0.24);
      ctx.fillStyle = 'rgba(255,59,92,0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Converging inner ring showing exact strike moment
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, s.r * rem), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const blast = clamp(s.blastT / Math.max(0.01, s.maxBlast), 0, 1);
      stampGlow(ctx, 0, 0, s.r * 1.45, '#ff9d4d', blast * 0.7);
      ctx.fillStyle = `rgba(255,157,77,${blast * 0.38})`;
      ctx.beginPath();
      ctx.arc(0, 0, s.r * (1.15 - blast * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Forge Beam (Player) & Lava Sweep (Boss)
  for (const bm of G.beams) {
    ctx.save();
    ctx.translate(bm.x, bm.y);
    ctx.rotate(bm.angle);
    if (bm.warnT > 0) {
      const blink = 0.55 + 0.45 * Math.sin(time * 24);
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = `rgba(255,77,109,${0.9 * blink})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bm.len, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,217,77,${0.32 * blink})`;
      ctx.lineWidth = bm.width;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bm.len, 0);
      ctx.stroke();
    } else {
      const fade = clamp(bm.life / Math.max(0.01, bm.max), 0, 1);
      const w = bm.width * (0.75 + 0.25 * Math.sin(time * 38));
      stampGlow(ctx, 18, 0, w * 1.8, bm.color, 0.72 * fade);
      ctx.globalAlpha = 0.34 * fade;
      ctx.fillStyle = bm.color;
      ctx.fillRect(0, -w * 0.85, bm.len, w * 1.7);
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillRect(0, -w * 0.45, bm.len, w * 0.9);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(0, -w * 0.18, bm.len, w * 0.36);
    }
    ctx.restore();
  }

  // Chain Lightning / Graze Arcs
  for (const a of G.arcs) {
    const fade = clamp(a.life / (a.max || 0.32), 0, 1);
    const col = a.color || COLORS.player;
    const dx = a.x2 - a.x1;
    const dy = a.y2 - a.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = a.thick ? 6 : 4;
    const amp = a.thick ? 11 : 6;
    const traceBolt = () => {
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      for (let i = 1; i < segs; i++) {
        const u = i / segs;
        const jitter = Math.sin((a.x1 + a.y1) * 0.17 + i * 2.9 + time * 42) * amp;
        ctx.lineTo(a.x1 + dx * u + nx * jitter, a.y1 + dy * u + ny * jitter);
      }
      ctx.lineTo(a.x2, a.y2);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade * 0.85;
    ctx.strokeStyle = col;
    ctx.lineWidth = a.thick ? 5.2 : 2.6;
    traceBolt();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = a.thick ? 2.0 : 1.1;
    traceBolt();
    ctx.stroke();
    if (a.thick) stampGlow(ctx, a.x2, a.y2, 22, col, fade * 0.7);
    ctx.restore();
  }
}

export function drawCombatEffects(ctx, _time) {
  for (const r of G.rings) {
    const fade = clamp(r.life / Math.max(0.01, r.max), 0, 1);
    ctx.save();
    ctx.globalAlpha = fade * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 1.6 + fade * 2.8;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of G.particles) {
    const fade = clamp(p.life / Math.max(0.01, p.max), 0, 1);
    if (p.kind === 'flash') {
      stampGlow(ctx, p.x, p.y, p.size * 2.4, p.color, fade * 0.85);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = fade;
    if (p.kind === 'ember') {
      stampGlow(ctx, p.x, p.y, p.size * 3.1, p.color, fade * 0.45);
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * 0.85);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(p.x - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.7, p.size * 0.7);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const tx of G.texts) {
    const fade = clamp(tx.life / Math.max(0.01, tx.max), 0, 1);
    ctx.globalAlpha = fade;
    ctx.font = `bold ${tx.size || 14}px system-ui, sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5,4,12,0.88)';
    ctx.strokeText(tx.str, tx.x, tx.y);
    ctx.fillStyle = tx.color || COLORS.gold;
    ctx.fillText(tx.str, tx.x, tx.y);
  }
  ctx.restore();
}

export function drawDeathReticle(ctx, time) {
  if (!G.deathCause) return;
  const x = clamp(G.deathCause.x, ARENA.x + 28, ARENA.x + ARENA.w - 28);
  const y = clamp(G.deathCause.y, ARENA.y + 32, ARENA_B - 32);
  const pulse = 1 + 0.14 * Math.sin(time * 8);

  stampGlow(ctx, x, y, 56, '#ff3b5c', 0.55);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ff3b5c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(time * 0.9);
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
  }
  ctx.restore();

  const label = 'LETHAL HIT';
  const lx = clamp(x, 76, W - 76);
  const ly = y < 155 ? y + 46 : y - 42;
  ctx.save();
  ctx.fillStyle = 'rgba(20,6,14,0.92)';
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 1.6;
  ctx.fillRect(lx - 50, ly - 11, 100, 22);
  ctx.strokeRect(lx - 50, ly - 11, 100, 22);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, lx, ly + 0.5);
  ctx.restore();
}
