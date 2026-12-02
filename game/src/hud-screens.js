// Full-canvas modal screens: Overclock draft overlay, Title mech selector, and Game Over report.
import { W, H, COLORS, ARENA, waveScaling } from './config.js';
import { G } from './state.js';
import { PILOTS, PILOT_ORDER, getPilot } from './pilots.js';
import { traceAnvilSilhouette, drawForgeEmblem, drawFrameCorners, stampGlow, drawDeathReticle } from './arena-fx.js';
import { drawMechIcon } from './sprites.js';
import { toRoman, formatBuildTags } from './hud.js';

const CARD_PALETTE = {
  firepower: '#5df2ff',
  thrusters: '#ff9d4d',
  plating: '#7dffb0',
  arsenal: '#ffd94d',
  ordnance: '#ff5d8f',
  piercing: '#5df2ff',
  trailblaze: '#ff9d4d',
  grazecharge: '#c44dff',
  skillboost: '#ffd94d',
  slagdet: '#ff5d8f',
};

const PILOT_SUMMARY = {
  spark: '+12% SPD · FAST DASH',
  anvil: '+30 HULL · SHIELD',
  ember: '+18% DMG · CANNON',
};

function drawOverclockEmblem(ctx, id, col) {
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2.4;
  ctx.beginPath();

  if (id === 'skillboost') {
    ctx.moveTo(-4, -13); ctx.lineTo(8, -2); ctx.lineTo(1, -2);
    ctx.lineTo(5, 13); ctx.lineTo(-8, 1); ctx.lineTo(-1, 1);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'slagdet') {
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
    ctx.moveTo(0, -14); ctx.lineTo(0, 14);
    ctx.stroke();
  } else if (id === 'grazecharge') {
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'piercing') {
    ctx.moveTo(-16, 0); ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(7, -6); ctx.lineTo(7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-5, 0, 5.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id === 'trailblaze') {
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(11, 0, 5, 10);
    ctx.quadraticCurveTo(0, 14, -5, 10);
    ctx.quadraticCurveTo(-11, 0, 0, -13);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'firepower') {
    ctx.moveTo(-12, 9); ctx.lineTo(0, -12); ctx.lineTo(12, 9); ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'thrusters') {
    ctx.moveTo(-14, -6); ctx.lineTo(7, -6);
    ctx.moveTo(-14, 2); ctx.lineTo(13, 2);
    ctx.moveTo(-14, 10); ctx.lineTo(7, 10);
    ctx.stroke();
  } else if (id === 'plating') {
    ctx.moveTo(0, -12); ctx.lineTo(11, -6); ctx.lineTo(11, 4);
    ctx.quadraticCurveTo(11, 11, 0, 13); ctx.quadraticCurveTo(-11, 11, -11, 4);
    ctx.lineTo(-11, -6);
    ctx.closePath();
    ctx.stroke();
  } else if (id === 'arsenal') {
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 14);
    ctx.moveTo(-14, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(14, 0);
    ctx.stroke();
  } else {
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(5, -13);
    ctx.stroke();
  }
}

export function drawOverclockOverlay(ctx, _time) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,5,13,0.78)';
  ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('CHOOSE OVERCLOCK', W * 0.5, H * 0.5 - 104);

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(93,242,255,0.65)';
  ctx.beginPath(); ctx.moveTo(W * 0.5 - 202, H * 0.5 - 113); ctx.lineTo(W * 0.5 - 152, H * 0.5 - 113); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,157,77,0.65)';
  ctx.beginPath(); ctx.moveTo(W * 0.5 + 152, H * 0.5 - 113); ctx.lineTo(W * 0.5 + 202, H * 0.5 - 113); ctx.stroke();

  G.choiceOptions.forEach((opt, i) => {
    const cw = 230;
    const ch = 126;
    const x = W * 0.5 + (i - 1) * (cw + 18) - cw * 0.5;
    const y = H * 0.5 - 80;
    const col = CARD_PALETTE[opt.id] ?? COLORS.gold;

    ctx.fillStyle = 'rgba(13,13,28,0.96)';
    ctx.fillRect(x, y, cw, ch);
    const sheen = ctx.createLinearGradient(0, y, 0, y + 66);
    sheen.addColorStop(0, `${col}26`);
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, cw, 66);

    if (i === 1) {
      ctx.strokeStyle = 'rgba(255,217,77,0.22)';
      ctx.lineWidth = 7;
      ctx.strokeRect(x - 3.5, y - 3.5, cw + 7, ch + 7);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x, y, cw, ch);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, cw, 5);

    if (opt.tag === 'SKILL') {
      ctx.fillStyle = 'rgba(255,217,77,0.24)';
      ctx.fillRect(x + cw - 92, y + 10, 84, 18);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + cw - 92, y + 10, 84, 18);
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('SKILL UP', x + cw - 50, y + 22);
    }

    ctx.save();
    ctx.translate(x + (opt.tag === 'SKILL' ? 56 : cw * 0.5), y + 34);
    drawOverclockEmblem(ctx, opt.id, col);
    ctx.restore();

    ctx.fillStyle = col;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${i + 1}]`, x + cw * 0.5, y + 66);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(opt.name, x + cw * 0.5, y + 90);
    ctx.fillStyle = '#dbe4ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(opt.desc, x + cw * 0.5, y + 112);
  });

  ctx.fillStyle = '#c4cde8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Click a card or press 1 / 2 / 3', W * 0.5, H * 0.5 + 74);

  const tags = formatBuildTags();
  if (tags.length > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`BUILD  ${tags.join(' · ')}`, W * 0.5, H * 0.5 + 100);
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, time) {
  ctx.save();
  drawForgeEmblem(ctx, time);

  const scrim = ctx.createLinearGradient(0, 0, W, 0);
  scrim.addColorStop(0, 'rgba(5,4,12,0.22)');
  scrim.addColorStop(0.2, 'rgba(5,4,12,0.72)');
  scrim.addColorStop(0.5, 'rgba(5,4,12,0.84)');
  scrim.addColorStop(0.8, 'rgba(5,4,12,0.72)');
  scrim.addColorStop(1, 'rgba(5,4,12,0.22)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  stampGlow(ctx, W * 0.5 - 150, 165, 175, COLORS.player, 0.24);
  stampGlow(ctx, W * 0.5 + 150, 165, 175, '#ff9d4d', 0.26);
  drawFrameCorners(ctx);

  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 68px system-ui, sans-serif';
  const wA = ctx.measureText('PULSE').width;
  const wB = ctx.measureText('FORGE').width;
  const left = W * 0.5 - (wA + wB) * 0.5;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.player;
  ctx.fillText('PULSE', left, 184);

  const fg = ctx.createLinearGradient(left + wA, 0, left + wA + wB, 0);
  fg.addColorStop(0, '#ff9d4d');
  fg.addColorStop(0.6, '#ffd24d');
  fg.addColorStop(1, '#ffffff');
  ctx.fillStyle = fg;
  ctx.fillText('FORGE', left + wA, 184);

  const seam = ctx.createLinearGradient(left, 0, left + wA + wB, 0);
  seam.addColorStop(0, COLORS.player);
  seam.addColorStop(1, '#ff9d4d');
  ctx.fillStyle = seam;
  ctx.fillRect(left, 198, wA + wB, 5);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#d2daf8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Chain kills. Graze the fire. Break the Warden.', W * 0.5, 228);

  ctx.fillStyle = 'rgba(255,210,120,0.92)';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('COMBO x8 · GRAZE · OVERCLOCK · 3 FORGE MECHS · WARDEN EVERY 5TH WAVE', W * 0.5, 264);

  // Pilot selector cards aligned strictly with main.js click geometry (x = W/2 + (i-1)*232 - 108, y = 286, w = 216, h = 120)
  PILOT_ORDER.forEach((pid, i) => {
    const p = PILOTS[pid];
    const active = G.pilotId === pid;
    const cw = 216;
    const ch = 120;
    const x = W * 0.5 + (i - 1) * 232 - 108;
    const y = 286;

    ctx.fillStyle = active ? 'rgba(24,20,44,0.96)' : 'rgba(11,10,22,0.90)';
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = active ? p.color : 'rgba(139,147,201,0.45)';
    ctx.lineWidth = active ? 2.6 : 1.4;
    ctx.strokeRect(x, y, cw, ch);
    ctx.fillStyle = p.color;
    ctx.fillRect(x, y, cw, 4);

    drawMechIcon(ctx, pid, x + 32, y + 36, 0.95, -Math.PI / 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = p.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${i + 1}] ${p.name}`, x + 58, y + 32);
    ctx.fillStyle = '#c4cce8';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(p.role, x + 58, y + 48);

    ctx.fillStyle = '#e8ecff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(PILOT_SUMMARY[pid] ?? '', x + 14, y + 78);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`[Q] ${p.skillName}`, x + 14, y + 98);

    if (active) {
      ctx.textAlign = 'right';
      ctx.fillStyle = p.color;
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('ACTIVE', x + cw - 10, y + 111);
    }
  });

  ctx.textAlign = 'center';
  const keys = [['WASD', 'move'], ['MOUSE', 'aim/fire'], ['SPACE', 'dash'], ['Q', 'skill'], ['E', 'bomb'], ['1·2·3', 'mech']];
  ctx.font = 'bold 12px system-ui, sans-serif';
  const widths = keys.map(([k]) => ctx.measureText(k).width + 16);
  const rowW = widths.reduce((sum, w) => sum + w, 0) + (keys.length - 1) * 42;
  let kx = W * 0.5 - rowW * 0.5;
  keys.forEach(([keyLabel, hint], idx) => {
    ctx.fillStyle = 'rgba(20,22,46,0.92)';
    ctx.strokeStyle = 'rgba(139,147,201,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(kx, 434, widths[idx], 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.fillText(keyLabel, kx + widths[idx] * 0.5, 451);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(hint, kx + widths[idx] * 0.5, 474);
    ctx.font = 'bold 12px system-ui, sans-serif';
    kx += widths[idx] + 42;
  });

  ctx.globalAlpha = 0.86 + 0.14 * Math.sin(time * 3.2);
  const ctaGrad = ctx.createLinearGradient(W * 0.5 - 190, 502, W * 0.5 + 190, 542);
  ctaGrad.addColorStop(0, 'rgba(255,180,60,0.24)');
  ctaGrad.addColorStop(1, 'rgba(255,217,77,0.10)');
  ctx.fillStyle = ctaGrad;
  ctx.beginPath();
  ctx.roundRect(W * 0.5 - 190, 502, 380, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.84)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO START', W * 0.5, 529);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#aeb6dc';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`HI-SCORE ${String(G.hiScore).padStart(6, '0')}`, W * 0.5, 578);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CREDIT 01', W - 20, 34);
  ctx.restore();
}

export function drawGameOverScreen(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,12,0.56)';
  ctx.fillRect(0, 0, W, H);
  drawDeathReticle(ctx, time);

  const pilot = getPilot(G.pilotId);
  const scale = waveScaling(G.wave);
  const cw = 500;
  const ch = 480;
  let cx = W * 0.5;
  if (G.deathCause) {
    if (G.deathCause.x > 640) cx = W * 0.5 - 105;
    else if (G.deathCause.x < 320) cx = W * 0.5 + 105;
  }
  const px = cx - cw * 0.5;
  const py = 80;

  ctx.fillStyle = 'rgba(11,9,20,0.94)';
  ctx.fillRect(px, py, cw, ch);
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(px, py, cw, ch);
  ctx.fillStyle = '#ff4d6d';
  ctx.fillRect(px, py, cw, 5);

  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const header = `PULSEFORGE  ·  ${pilot.name}`;
  const hw = ctx.measureText(header).width;
  ctx.save();
  ctx.translate(cx - hw * 0.5 - 22, py + 41);
  ctx.scale(0.17, 0.17);
  ctx.fillStyle = '#ff9d4d';
  traceAnvilSilhouette(ctx);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9d4d';
  ctx.fillText(header, cx + 14, py + 45);

  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GAME OVER', cx, py + 114);

  ctx.fillStyle = '#b9c2e8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', cx, py + 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(String(G.score).padStart(6, '0'), cx, py + 204);

  if (G.score >= G.hiScore && G.score > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('★ NEW HI-SCORE ★', cx, py + 230);
  }

  const cause = G.deathCause?.label ?? 'HULL BREACHED';
  ctx.fillStyle = 'rgba(255,59,92,0.18)';
  ctx.fillRect(px + 28, py + 248, cw - 56, 44);
  ctx.strokeStyle = 'rgba(255,77,109,0.78)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(px + 28, py + 248, cw - 56, 44);
  ctx.fillStyle = '#ff9cb0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('CAUSE OF DEATH', cx, py + 264);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(cause, cx, py + 284);

  const acc = G.shotsFired > 0 ? Math.round((G.shotsHit / G.shotsFired) * 100) : 0;
  ctx.fillStyle = '#dfe6ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`WAVE ${G.wave} (TIER ${toRoman(scale.tier)})  ·  KILLS ${G.kills}  ·  GRAZES ${G.grazes}  ·  PEAK x${G.peakMult}`, cx, py + 328);

  const tags = formatBuildTags();
  ctx.fillStyle = tags.length > 0 ? COLORS.gold : '#aeb6dc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(tags.length > 0 ? `BUILD: ${tags.join(' · ')}` : `ACCURACY ${acc}%`, cx, py + 356);

  ctx.fillStyle = 'rgba(255,196,64,0.24)';
  ctx.beginPath();
  ctx.roundRect(cx - 175, py + 388, 350, 46, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('[R] / [ENTER]  INSTANT RETRY', cx, py + 418);
  ctx.restore();
}
