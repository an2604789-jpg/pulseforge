// Comic-Cel x Heavy-Metal Foundry Arena: 3 baked sector decks (Smelting Deck, Arc Reactor Bay,
// Warden Crucible), diagonal blast-shutter transitions, scorch decals, 2.5D hazards, beams, and VFX.
import { W, H, COLORS, ARENA, ARENA_B, SECTORS, sectorForWave } from './config.js';
import { G, clamp, comboMultiplier } from './state.js';

const INK = '#08050d';
const TAU = Math.PI * 2;
const glowSprites = new Map();
const deckCache = new Map();

const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ringStroke = (c, x, y, r, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };

export function chamferPath(ctx, x, y, w, h, cut = 10) {
  const c = Math.min(cut, w * 0.45, h * 0.45);
  ctx.beginPath();
  ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.lineTo(x, y + c);
  ctx.closePath();
}

export function drawComicPanel(ctx, x, y, w, h, cut, fill, stroke, shadow = 5) {
  ctx.save();
  if (shadow > 0) { chamferPath(ctx, x + shadow, y + shadow, w, h, cut); ctx.fillStyle = INK; ctx.fill(); }
  chamferPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
}

export function stampGlow(ctx, x, y, radius, hexColor, alpha = 1) {
  if (radius <= 0 || alpha <= 0.005) return;
  let sp = glowSprites.get(hexColor);
  if (!sp && typeof document !== 'undefined') {
    const off = document.createElement('canvas');
    off.width = 96; off.height = 96;
    const g = off.getContext('2d');
    const rad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    rad.addColorStop(0, '#ffffff'); rad.addColorStop(0.28, hexColor);
    rad.addColorStop(0.65, `${hexColor}33`); rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad; g.fillRect(0, 0, 96, 96);
    glowSprites.set(hexColor, off);
    sp = off;
  }
  if (!sp) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sp, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

export function traceAnvilSilhouette(ctx) {
  ctx.beginPath();
  ctx.moveTo(-78, -32); ctx.lineTo(84, -32); ctx.quadraticCurveTo(108, -32, 114, -15);
  ctx.lineTo(64, -1); ctx.lineTo(42, 6); ctx.lineTo(50, 31); ctx.lineTo(70, 44);
  ctx.lineTo(-70, 44); ctx.lineTo(-48, 31); ctx.lineTo(-40, 6); ctx.lineTo(-90, -14); ctx.lineTo(-106, -24);
  ctx.closePath();
}

function drawGratedTrench(g, x1, y1, x2, y2, w, sec) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
  g.fillStyle = INK; g.fillRect(0, -w * 0.5 - 4, len, w + 8);
  g.fillStyle = sec.trenchLo; g.fillRect(0, -w * 0.5, len, w);
  g.fillStyle = sec.trenchMid; g.fillRect(0, -w * 0.28, len, w * 0.56);
  g.fillStyle = sec.trenchHi; g.fillRect(0, -w * 0.11, len, w * 0.22);
  g.fillStyle = '#181421';
  for (let gx = 8; gx < len - 6; gx += 13) g.fillRect(gx, -w * 0.56, 4.5, w * 1.12);
  g.fillStyle = 'rgba(255,235,210,0.22)'; g.fillRect(0, -w * 0.5 - 3, len, 1.8);
  g.restore();
}

function drawHazardStrip(g, x, y, w, h, col) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#14101a'; g.fillRect(x, y, w, h);
  g.fillStyle = col;
  for (let s = -h; s < w + h; s += 14) {
    g.beginPath(); g.moveTo(x + s, y + h); g.lineTo(x + s + 7, y + h);
    g.lineTo(x + s + h + 7, y); g.lineTo(x + s + h, y); g.closePath(); g.fill();
  }
  g.restore();
}

function drawHalftoneCorner(g, cx, cy, col) {
  g.fillStyle = col;
  for (let dy = -64; dy <= 64; dy += 12) {
    for (let dx = -64; dx <= 64; dx += 12) {
      const dist = Math.hypot(dx, dy);
      if (dist <= 72) { g.beginPath(); g.arc(cx + dx, cy + dy, clamp((1 - dist / 74) * 3.1, 0.7, 3.1), 0, TAU); g.fill(); }
    }
  }
}

function getBakedSectorDeck(sectorId) {
  const sec = SECTORS[sectorId] || SECTORS.smelt;
  if (deckCache.has(sec.id)) return deckCache.get(sec.id);
  if (typeof document === 'undefined') return null;

  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const g = off.getContext('2d');
  const [br, bg, bb] = sec.slabRgb;
  g.fillStyle = INK; g.fillRect(0, 0, W, H);

  // Staggered cel-shaded forged steel deck plates + corner rivets
  let row = 0;
  for (let py = ARENA.y; py < ARENA_B; py += 64) {
    for (let px = ARENA.x - (row % 2) * 40; px < ARENA.x + ARENA.w; px += 80) {
      const v = Math.floor((Math.abs(Math.sin(px * 0.17 + py * 0.31)) * 100) % 7) - 3;
      g.fillStyle = `rgb(${br + v},${bg + v},${bb + v})`; g.fillRect(px + 2, py + 2, 76, 60);
      g.fillStyle = 'rgba(255,235,215,0.09)'; g.fillRect(px + 2, py + 2, 76, 2.2); g.fillRect(px + 2, py + 2, 2.2, 60);
      g.fillStyle = 'rgba(4,2,8,0.82)'; g.fillRect(px + 2, py + 60, 76, 2.5); g.fillRect(px + 76, py + 2, 2.5, 60);
      for (const [rx, ry] of [[px + 7, py + 7], [px + 73, py + 7], [px + 7, py + 57], [px + 73, py + 57]]) {
        g.fillStyle = INK; g.fillRect(rx - 1, ry - 1, 3.2, 3.2);
        g.fillStyle = sec.rim; g.fillRect(rx - 1.5, ry - 1.5, 2.4, 2.4);
      }
    }
    row++;
  }

  const cx = W * 0.5, cy = (ARENA.y + ARENA_B) * 0.5;
  if (sec.id === 'reactor') {
    for (const seg of [
      [ARENA.x + 30, ARENA.y + 52, W - 42, ARENA.y + 52], [ARENA.x + 30, ARENA_B - 52, W - 42, ARENA_B - 52],
      [ARENA.x + 90, ARENA.y + 52, cx, cy], [ARENA.x + ARENA.w - 90, ARENA.y + 52, cx, cy],
      [ARENA.x + 90, ARENA_B - 52, cx, cy], [ARENA.x + ARENA.w - 90, ARENA_B - 52, cx, cy],
    ]) drawGratedTrench(g, seg[0], seg[1], seg[2], seg[3], 14, sec);
  } else if (sec.id === 'crucible') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      drawGratedTrench(g, cx + Math.cos(a) * 115, cy + Math.sin(a) * 115, cx + Math.cos(a) * 440, cy + Math.sin(a) * 260, 16, sec);
    }
  } else {
    for (const [x1, y1, x2, y2, w] of [
      [ARENA.x + 28, ARENA.y + 62, ARENA.x + ARENA.w - 28, ARENA.y + 62, 16],
      [ARENA.x + 28, ARENA_B - 62, ARENA.x + ARENA.w - 28, ARENA_B - 62, 16],
      [178, ARENA.y + 62, 178, ARENA_B - 62, 16], [W - 178, ARENA.y + 62, W - 178, ARENA_B - 62, 16],
      [178, cy, W - 178, cy, 14], [cx, ARENA.y + 62, cx, ARENA_B - 62, 14],
    ]) drawGratedTrench(g, x1, y1, x2, y2, w, sec);
  }

  for (const [hx, hy] of [
    [ARENA.x + 42, ARENA.y + 42], [ARENA.x + ARENA.w - 42, ARENA.y + 42],
    [ARENA.x + 42, ARENA_B - 42], [ARENA.x + ARENA.w - 42, ARENA_B - 42],
  ]) drawHalftoneCorner(g, hx, hy, sec.halftone);

  // Sunken Central Crucible Ring & Embossed Anvil Relief
  g.save(); g.translate(cx, cy);
  dot(g, 0, 0, 128, INK);
  ringStroke(g, 0, 0, 108, sec.trenchMid, 14);
  ringStroke(g, 0, 0, 108, sec.trenchHi, 4.5);
  g.strokeStyle = '#181421'; g.lineWidth = 5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    g.beginPath(); g.moveTo(Math.cos(a) * 94, Math.sin(a) * 94); g.lineTo(Math.cos(a) * 124, Math.sin(a) * 124); g.stroke();
  }
  dot(g, 0, 0, 94, `rgb(${br + 8},${bg + 6},${bb + 12})`);
  ringStroke(g, 0, 0, 94, INK, 4);
  ringStroke(g, 0, 0, 125, sec.rim, 4.5);
  for (let i = 0; i < 12; i++) dot(g, Math.cos((i / 12) * TAU) * 125, Math.sin((i / 12) * TAU) * 125, 3, sec.accent);
  g.scale(0.68, 0.68);
  g.translate(4, 6); traceAnvilSilhouette(g); g.fillStyle = INK; g.fill();
  g.translate(-4, -6); traceAnvilSilhouette(g);
  g.fillStyle = `rgb(${br + 16},${bg + 13},${bb + 22})`; g.fill();
  g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
  g.strokeStyle = sec.accent; g.lineWidth = 2; g.stroke();
  g.restore();

  // Heavy Fortress Perimeter Bulkheads + Hazard Stripes + Corner Braziers/Pylons
  g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  g.strokeStyle = sec.rim; g.lineWidth = 3; g.strokeRect(ARENA.x + 2, ARENA.y + 2, ARENA.w - 4, ARENA.h - 4);
  g.strokeStyle = sec.accent; g.lineWidth = 1.6; g.strokeRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2);
  for (const [sx, sy] of [
    [ARENA.x + 18, ARENA.y + 3], [ARENA.x + ARENA.w - 94, ARENA.y + 3],
    [ARENA.x + 18, ARENA_B - 9.5], [ARENA.x + ARENA.w - 94, ARENA_B - 9.5],
  ]) drawHazardStrip(g, sx, sy, 76, 6.5, sec.stripe);

  for (const [bx, by] of [
    [ARENA.x + 22, ARENA.y + 22], [ARENA.x + ARENA.w - 22, ARENA.y + 22],
    [ARENA.x + 22, ARENA_B - 22], [ARENA.x + ARENA.w - 22, ARENA_B - 22],
  ]) {
    dot(g, bx, by, 13.5, INK); ringStroke(g, bx, by, 13.5, sec.rim, 2.6);
    dot(g, bx, by, 7.5, sec.trenchMid); dot(g, bx, by, 3.6, sec.trenchHi);
  }

  const vig = g.createRadialGradient(cx, cy, 180, cx, cy, W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(0.76, 'rgba(8,5,13,0.18)'); vig.addColorStop(1, 'rgba(4,2,7,0.58)');
  g.fillStyle = vig; g.fillRect(0, 0, W, H);
  deckCache.set(sec.id, off);
  return off;
}

export function drawForgeEmblem(ctx, time) {
  const pulse = 0.8 + 0.2 * Math.sin(time * 2.5);
  ctx.save(); ctx.translate(W * 0.5, 178); ctx.scale(2.15, 2.15);
  ctx.translate(4, 5); traceAnvilSilhouette(ctx); ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
  ctx.translate(-4, -5); traceAnvilSilhouette(ctx);
  ctx.fillStyle = 'rgba(34,26,46,0.78)'; ctx.fill();
  ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = `rgba(255,157,77,${0.48 * pulse})`; ctx.stroke();
  ctx.restore();
}

export function drawFrameCorners(ctx) {
  const arm = 28, pad = 16;
  ctx.save();
  for (const [cx, cy, sx, sy, col] of [
    [pad, pad, 1, 1, '#5df2ff'], [W - pad, pad, -1, 1, '#ff9d4d'],
    [pad, H - pad, 1, -1, '#ff9d4d'], [W - pad, H - pad, -1, -1, '#5df2ff'],
  ]) {
    ctx.strokeStyle = INK; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + sx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * arm); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx + sx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * arm); ctx.stroke();
  }
  ctx.restore();
}

export function drawFoundryArena(ctx, time) {
  const activeId = G.gateT > G.gateMax * 0.5 ? (G.prevSectorId || sectorForWave(G.wave)) : (G.sectorId || sectorForWave(G.wave));
  const sec = SECTORS[activeId] || SECTORS.smelt;
  const deck = getBakedSectorDeck(sec.id);
  if (deck) ctx.drawImage(deck, 0, 0);
  else { ctx.fillStyle = '#120e18'; ctx.fillRect(0, 0, W, H); }

  const cx = W * 0.5, cy = (ARENA.y + ARENA_B) * 0.5;
  const mult = comboMultiplier(), heat = clamp((mult - 1) / 7, 0, 1);
  const pulse = 0.84 + 0.16 * Math.sin(time * 3.5);

  for (let i = 0; i < 4; i++) {
    stampGlow(ctx, i % 2 === 0 ? ARENA.x + 22 : ARENA.x + ARENA.w - 22, i < 2 ? ARENA.y + 22 : ARENA_B - 22, 58, sec.accent, 0.22 + 0.08 * Math.sin(time * 7 + i * 1.6));
  }

  stampGlow(ctx, cx, cy, 162 + heat * 56, sec.accent, (0.14 + heat * 0.24) * pulse);
  ctx.save(); ctx.translate(cx, cy);
  for (let seg = 0; seg < 8; seg++) {
    const lit = seg < mult;
    ctx.strokeStyle = lit ? (mult >= 6 ? '#ffd94d' : sec.accent) : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = lit ? 4.4 : 2;
    ctx.beginPath(); ctx.arc(0, 0, 99, -Math.PI * 0.5 + (seg / 8) * TAU + 0.07, -Math.PI * 0.5 + ((seg + 1) / 8) * TAU - 0.07); ctx.stroke();
  }
  if (heat > 0.05) {
    ctx.scale(0.68, 0.68); traceAnvilSilhouette(ctx);
    ctx.strokeStyle = mult >= 6 ? '#ffd94d' : sec.accent; ctx.lineWidth = 3.2; ctx.stroke();
  }
  ctx.restore();

  for (const w of G.warps) {
    const p = clamp(w.t / 0.85, 0, 1);
    ctx.save(); ctx.globalAlpha = (1 - p) * 0.38;
    ringStroke(ctx, w.x, w.y, 18 + p * 180, sec.trenchHi, 3.6 * (1 - p) + 1.2);
    ctx.restore();
  }

  for (const d of G.decals) {
    const fade = clamp(d.life / Math.max(1, d.max), 0, 1);
    const glow = clamp((d.life - d.max * 0.45) / (d.max * 0.55), 0, 1) * d.heat;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    ctx.globalAlpha = fade * 0.64; ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(0, 0, d.r, d.r * 0.82, 0, 0, TAU); ctx.fill();
    if (glow > 0.04) {
      ctx.globalAlpha = glow * 0.78; ctx.strokeStyle = sec.accent; ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * d.r * 0.45, Math.sin(a) * d.r * 0.45);
        ctx.lineTo(Math.cos(a + 0.25) * d.r * 0.78, Math.sin(a + 0.25) * d.r * 0.78); ctx.stroke();
      }
    }
    ctx.restore();
  }

  for (let i = 0; i < G.stars.length; i++) {
    const st = G.stars[i];
    if (st.y < ARENA.y || st.y > ARENA_B) continue;
    ctx.fillStyle = i % 3 === 0 ? sec.accent : '#ffe6ba';
    ctx.globalAlpha = (0.2 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.8 + st.tw))) * 0.55;
    ctx.fillRect(st.x, st.y, st.s, st.s);
  }
  ctx.globalAlpha = 1;
}

export function drawSectorTransition(ctx, _time) {
  if (!G.gateT || G.gateT <= 0) return;
  const p = clamp(1 - G.gateT / Math.max(0.01, G.gateMax), 0, 1);
  let closed = 1;
  if (p < 0.42) closed = 1 - (1 - p / 0.42) ** 3;
  else if (p > 0.58) closed = 1 - ((p - 0.58) / 0.42) ** 2.4;
  if (closed <= 0.01) return;

  const sec = SECTORS[G.sectorId] || SECTORS.smelt;
  const midX = ARENA.x + ARENA.w * 0.5, midY = ARENA.y + ARENA.h * 0.5;
  const travel = ARENA.w * 0.56 * (1 - closed), slant = 96;

  ctx.save();
  ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
  for (const [dir, fillCol, edgeCol, off] of [[-1, '#1d1726', sec.stripe, -8], [1, '#15111e', sec.accent, 8]]) {
    ctx.save(); ctx.translate(dir * travel, 0);
    ctx.beginPath();
    if (dir < 0) { ctx.moveTo(ARENA.x - 20, ARENA.y); ctx.lineTo(midX + slant, ARENA.y); ctx.lineTo(midX - slant, ARENA_B); ctx.lineTo(ARENA.x - 20, ARENA_B); }
    else { ctx.moveTo(midX + slant, ARENA.y); ctx.lineTo(ARENA.x + ARENA.w + 20, ARENA.y); ctx.lineTo(ARENA.x + ARENA.w + 20, ARENA_B); ctx.lineTo(midX - slant, ARENA_B); }
    ctx.closePath(); ctx.fillStyle = fillCol; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = edgeCol; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(midX + slant + off, ARENA.y); ctx.lineTo(midX - slant + off, ARENA_B); ctx.stroke();
    ctx.restore();
  }

  if (closed > 0.65) {
    ctx.save(); ctx.globalAlpha = clamp((closed - 0.65) / 0.35, 0, 1);
    ctx.translate(midX, midY); ctx.rotate(-0.045);
    drawComicPanel(ctx, -230, -44, 460, 88, 14, '#120d1a', sec.accent, 6);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = sec.stripe; ctx.font = "900 14px 'Arial Black',system-ui,sans-serif";
    ctx.fillText(`${sec.code}  //  WAVE ${G.wave}`, 0, -18);
    ctx.fillStyle = '#ffffff'; ctx.font = "900 32px Impact,'Arial Black',system-ui,sans-serif";
    ctx.fillText(sec.name, 0, 14);
    ctx.restore();
  }
  ctx.restore();
}

export function drawArenaHazards(ctx, time) {
  for (const v of G.vents) {
    ctx.save(); ctx.translate(v.x, v.y);
    dot(ctx, 0, 0, v.r + 3.5, INK); dot(ctx, 0, 0, v.r, '#211a2c');
    ringStroke(ctx, 0, 0, v.r, v.phase === 'erupt' ? '#ff9d4d' : v.phase === 'warn' ? '#ffd94d' : '#655476', v.phase === 'idle' ? 2.8 : 3.8);
    dot(ctx, 0, 0, v.r - 6, v.phase === 'erupt' ? '#ff6a1f' : v.phase === 'warn' ? '#7a2216' : '#180c14');
    ctx.strokeStyle = '#2d233a'; ctx.lineWidth = 3.8;
    for (let s = -22; s <= 22; s += 11) {
      const span = Math.sqrt(Math.max(0, (v.r - 8) ** 2 - s * s));
      ctx.beginPath(); ctx.moveTo(-span, s); ctx.lineTo(span, s); ctx.stroke();
    }
    if (v.phase === 'warn') {
      const prog = clamp(1 - v.timer / 1.3, 0, 1);
      stampGlow(ctx, 0, 0, v.r * 1.5, '#ff9d36', 0.36 + 0.16 * Math.sin(time * 18));
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.arc(0, 0, v.r - 4, -Math.PI * 0.5, -Math.PI * 0.5 + prog * TAU); ctx.stroke();
      ctx.setLineDash([6, 6]); ringStroke(ctx, 0, 0, v.r + 6, 'rgba(255,217,77,0.8)', 2.2); ctx.setLineDash([]);
    } else if (v.phase === 'erupt') {
      stampGlow(ctx, 0, 0, v.r * 1.9, '#ff6e24', 0.8);
      dot(ctx, 0, 0, v.r * 0.94, 'rgba(255,112,32,0.62)');
      dot(ctx, 0, 0, v.r * (0.46 + 0.1 * Math.sin(time * 24)), '#fff3b8');
    }
    ctx.restore();
  }

  for (const b of G.barrels) {
    if (b.dead) continue;
    const dmg = b.hp < b.maxHp, pulse = 0.86 + 0.14 * Math.sin(time * (dmg ? 16 : 6));
    stampGlow(ctx, b.x, b.y, b.r * 2.2, '#ff7b24', dmg ? 0.52 * pulse : 0.32);
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.beginPath(); ctx.ellipse(4, 6, b.r * 1.05, b.r * 0.82, 0, 0, TAU); ctx.fill();
    dot(ctx, 0, 0, b.r, '#421c22'); ringStroke(ctx, 0, 0, b.r, INK, 3.6);
    ctx.fillStyle = '#802d28';
    ctx.beginPath(); ctx.arc(-1.5, -1.5, b.r * 0.82, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ringStroke(ctx, 0, 0, b.r - 2.4, b.flash > 0 ? '#fff4b8' : '#ff9c38', 2.6);
    // Bold industrial fuel cap ribs & glowing circular slag core
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-b.r * 0.65, -4); ctx.lineTo(0, -8); ctx.lineTo(b.r * 0.65, -4);
    ctx.moveTo(-b.r * 0.65, 5); ctx.lineTo(0, 9); ctx.lineTo(b.r * 0.65, 5); ctx.stroke();
    dot(ctx, 0, 0, 6.2, INK);
    dot(ctx, 0, 0, 4.6 * pulse, dmg ? '#ffdd55' : '#ff6b1f');
    dot(ctx, -1, -1, 1.9, '#fff7cc');
    ctx.restore();
  }
}

export function drawTelegraphsAndBeams(ctx, time) {
  for (const s of G.slams) {
    ctx.save(); ctx.translate(s.x, s.y);
    if (!s.done) {
      const rem = clamp(s.warnT / Math.max(0.01, s.maxWarn), 0, 1);
      stampGlow(ctx, 0, 0, s.r * 1.25, '#ff385c', 0.3);
      dot(ctx, 0, 0, s.r, 'rgba(255,42,78,0.20)');
      ringStroke(ctx, 0, 0, s.r, INK, 4.6);
      ctx.setLineDash([8, 5]); ringStroke(ctx, 0, 0, s.r, '#ff5d8f', 2.6); ctx.setLineDash([]);
      ringStroke(ctx, 0, 0, Math.max(10, s.r * rem), '#ffd94d', 3.2);
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
    } else {
      const blast = clamp(s.blastT / Math.max(0.01, s.maxBlast), 0, 1);
      stampGlow(ctx, 0, 0, s.r * 1.55, '#ff8e30', blast * 0.8);
      dot(ctx, 0, 0, s.r * (1.16 - blast * 0.16), `rgba(255,148,54,${blast * 0.44})`);
    }
    ctx.restore();
  }

  for (const bm of G.beams) {
    ctx.save(); ctx.translate(bm.x, bm.y); ctx.rotate(bm.angle);
    if (bm.warnT > 0) {
      const blink = 0.55 + 0.45 * Math.sin(time * 24);
      ctx.strokeStyle = `rgba(255,217,77,${0.3 * blink})`; ctx.lineWidth = bm.width;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bm.len, 0); ctx.stroke();
      ctx.setLineDash([12, 8]); ctx.strokeStyle = `rgba(255,64,96,${0.95 * blink})`; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bm.len, 0); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const fade = clamp(bm.life / Math.max(0.01, bm.max), 0, 1);
      const w = bm.width * (0.82 + 0.18 * Math.sin(time * 40));
      stampGlow(ctx, 20, 0, w * 2.1, bm.color, 0.82 * fade);
      ctx.globalAlpha = 0.4 * fade; ctx.fillStyle = bm.color; ctx.fillRect(0, -w * 0.94, bm.len, w * 1.88);
      ctx.globalAlpha = 0.92 * fade; ctx.fillRect(0, -w * 0.46, bm.len, w * 0.92);
      ctx.globalAlpha = fade; ctx.fillStyle = '#fff9d8'; ctx.fillRect(0, -w * 0.2, bm.len, w * 0.4);
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.2;
      for (let bx = 28 + ((time * 420) % 64); bx < bm.len; bx += 64) { ctx.beginPath(); ctx.ellipse(bx, 0, 4, w * 0.58, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }

  for (const a of G.arcs) {
    const fade = clamp(a.life / (a.max || 0.32), 0, 1), col = a.color || COLORS.player;
    const dx = a.x2 - a.x1, dy = a.y2 - a.y1, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, segs = a.thick ? 7 : 4, amp = a.thick ? 12 : 6;
    const trace = () => {
      ctx.beginPath(); ctx.moveTo(a.x1, a.y1);
      for (let i = 1; i < segs; i++) {
        const u = i / segs, off = Math.sin((a.x1 + a.y1) * 0.17 + i * 3.1 + time * 44) * amp;
        ctx.lineTo(a.x1 + dx * u + nx * off, a.y1 + dy * u + ny * off);
      }
      ctx.lineTo(a.x2, a.y2);
    };
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * 0.92;
    ctx.strokeStyle = col; ctx.lineWidth = a.thick ? 6.2 : 2.8; trace(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = a.thick ? 2.4 : 1.2; trace(); ctx.stroke();
    if (a.thick) stampGlow(ctx, a.x2, a.y2, 26, col, fade * 0.8);
    ctx.restore();
  }
}

export function drawCombatEffects(ctx, _time) {
  for (const r of G.rings) {
    const fade = clamp(r.life / Math.max(0.01, r.max), 0, 1);
    ctx.save(); ctx.globalAlpha = fade * 0.92; ringStroke(ctx, r.x, r.y, r.r, r.color, 2 + fade * 3.2); ctx.restore();
  }
  for (const p of G.particles) {
    const fade = clamp(p.life / Math.max(0.01, p.max), 0, 1);
    if (p.kind === 'flash') {
      stampGlow(ctx, p.x, p.y, p.size * 2.5, p.color, fade * 0.85);
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y);
      ctx.fillStyle = '#fff9d6'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, rad = i % 2 === 0 ? p.size * 1.4 : p.size * 0.45;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      continue;
    }
    ctx.save(); ctx.globalAlpha = fade;
    if (p.kind === 'ember') {
      stampGlow(ctx, p.x, p.y, p.size * 3.1, p.color, fade * 0.5);
      dot(ctx, p.x, p.y, p.size * 0.65, '#fff0b8');
    } else {
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1.6, p.size * 0.92); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.036, p.y - p.vy * 0.036); ctx.stroke();
      dot(ctx, p.x, p.y, p.size * 0.42, '#ffffff');
    }
    ctx.restore();
  }
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const tx of G.texts) {
    ctx.globalAlpha = clamp(tx.life / Math.max(0.01, tx.max), 0, 1);
    ctx.font = `900 ${tx.size || 15}px 'Arial Black',system-ui,sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(tx.str, tx.x, tx.y);
    ctx.fillStyle = tx.color || COLORS.gold; ctx.fillText(tx.str, tx.x, tx.y);
  }
  ctx.restore();
}

export function drawDeathReticle(ctx, time) {
  if (!G.deathCause) return;
  const x = clamp(G.deathCause.x, ARENA.x + 28, ARENA.x + ARENA.w - 28);
  const y = clamp(G.deathCause.y, ARENA.y + 32, ARENA_B - 32);
  const pulse = 1 + 0.14 * Math.sin(time * 8);
  stampGlow(ctx, x, y, 60, '#ff3558', 0.62);
  ctx.save(); ctx.translate(x, y);
  ringStroke(ctx, 0, 0, 26 * pulse, INK, 5.4);
  ringStroke(ctx, 0, 0, 26 * pulse, '#ff3b5c', 2.8);
  ctx.rotate(time * 0.9); ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI * 0.5); ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(35, 0); ctx.stroke(); }
  ctx.restore();

  const lx = clamp(x, 78, W - 78), ly = y < 155 ? y + 46 : y - 42;
  drawComicPanel(ctx, lx - 54, ly - 12, 108, 24, 6, '#260814', '#ff4d6d', 3);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = "900 11px 'Arial Black',system-ui,sans-serif";
  ctx.fillText('LETHAL HIT', lx, ly + 0.5); ctx.restore();
}
