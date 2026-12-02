// Comic-Industrial modal screens: slanted Overclock blueprint cards, Mech Hangar Title,
// and Forensic Game Over dossier (aligned strictly with main.js hitboxes).
import { W, H, COLORS, ARENA, MODE_ORDER, CAMPAIGN_WAVES, waveScaling } from './config.js';
import { G } from './state.js';
import { PILOTS, PILOT_ORDER, getPilot } from './pilots.js';
import { traceAnvilSilhouette, drawForgeEmblem, drawFrameCorners, drawComicPanel, stampGlow, drawDeathReticle } from './arena-fx.js';
import { drawMechIcon } from './sprites.js';
import { toRoman, formatBuildTags } from './hud.js';

const INK = '#08050d';
const F_DISP = (n) => `900 ${n}px Impact,'Arial Black',system-ui,sans-serif`;
const F_BOLD = (n) => `900 ${n}px 'Arial Black',system-ui,sans-serif`;
const CARD_COLOR = {
  firepower: '#5df2ff', thrusters: '#ff9d4d', plating: '#7dffb0', arsenal: '#ffd94d',
  ordnance: '#ff5d8f', piercing: '#5df2ff', trailblaze: '#ff9d4d', grazecharge: '#c44dff',
  skillboost: '#ffd94d', slagdet: '#ff5d8f',
};
const PILOT_TAG = { spark: '+12% SPD · FAST DASH', anvil: '+30 HULL · SHIELD', ember: '+18% DMG · CANNON' };

function drawOverclockGlyph(ctx, id, col) {
  ctx.fillStyle = '#0f0b18'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 17.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = col; ctx.lineWidth = 2.6; ctx.beginPath();
  if (id === 'skillboost') {
    ctx.moveTo(-4, -12); ctx.lineTo(8, -2); ctx.lineTo(1, -2); ctx.lineTo(5, 12); ctx.lineTo(-8, 1); ctx.lineTo(-1, 1); ctx.closePath(); ctx.fill();
  } else if (id === 'slagdet') {
    ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.moveTo(0, -13); ctx.lineTo(0, 13); ctx.stroke();
  } else if (id === 'grazecharge') {
    ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'piercing') {
    ctx.moveTo(-13, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(5, -5.5); ctx.lineTo(5, 5.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(-5, 0, 5, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'trailblaze') {
    ctx.moveTo(0, -12); ctx.quadraticCurveTo(10, 0, 5, 9); ctx.quadraticCurveTo(0, 13, -5, 9); ctx.quadraticCurveTo(-10, 0, 0, -12); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 3, 4.2, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'firepower') {
    ctx.moveTo(-10, 8); ctx.lineTo(0, -11); ctx.lineTo(10, 8); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
  } else if (id === 'thrusters') {
    ctx.moveTo(-12, -5); ctx.lineTo(6, -5); ctx.moveTo(-12, 2); ctx.lineTo(11, 2); ctx.moveTo(-12, 9); ctx.lineTo(6, 9); ctx.stroke();
  } else if (id === 'plating') {
    ctx.moveTo(0, -11); ctx.lineTo(10, -5); ctx.lineTo(10, 4); ctx.quadraticCurveTo(10, 10, 0, 12);
    ctx.quadraticCurveTo(-10, 10, -10, 4); ctx.lineTo(-10, -5); ctx.closePath(); ctx.stroke();
  } else if (id === 'arsenal') {
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -5); ctx.moveTo(0, 5); ctx.lineTo(0, 12);
    ctx.moveTo(-12, 0); ctx.lineTo(-5, 0); ctx.moveTo(5, 0); ctx.lineTo(12, 0); ctx.stroke();
  } else {
    ctx.arc(0, 2, 8, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, -11); ctx.stroke();
  }
}

export function drawOverclockOverlay(ctx, _time) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,14,0.78)'; ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

  ctx.save(); ctx.translate(W * 0.5, H * 0.5 - 116); ctx.rotate(-0.018);
  drawComicPanel(ctx, -184, -22, 368, 42, 10, '#161124', COLORS.gold, 5);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = F_DISP(28);
  ctx.fillStyle = INK; ctx.fillText('CHOOSE OVERCLOCK', 2.5, 2.5);
  ctx.fillStyle = '#ffffff'; ctx.fillText('CHOOSE OVERCLOCK', 0, 0);
  ctx.restore();

  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
  G.choiceOptions.forEach((opt, i) => {
    const cw = 230, ch = 126, x = W * 0.5 + (i - 1) * (cw + 18) - cw * 0.5, y = H * 0.5 - 80;
    const col = CARD_COLOR[opt.id] ?? COLORS.gold;
    if (i === 1) { ctx.strokeStyle = 'rgba(255,217,77,0.28)'; ctx.lineWidth = 8; ctx.strokeRect(x - 4, y - 4, cw + 8, ch + 8); }
    drawComicPanel(ctx, x, y, cw, ch, 12, '#171226', col, 6);
    ctx.fillStyle = col; ctx.fillRect(x + 12, y + 2, cw - 24, 5);

    if (opt.tag === 'SKILL') {
      ctx.save(); ctx.translate(x + cw - 48, y + 20); ctx.rotate(0.06);
      drawComicPanel(ctx, -40, -10, 80, 20, 4, COLORS.gold, INK, 2.5);
      ctx.fillStyle = INK; ctx.font = F_BOLD(10); ctx.fillText('SKILL UP!', 0, 4); ctx.restore();
    }
    ctx.save(); ctx.translate(x + (opt.tag === 'SKILL' ? 54 : cw * 0.5), y + 32);
    drawOverclockGlyph(ctx, opt.id, col); ctx.restore();

    drawComicPanel(ctx, x + 10, y + 10, 28, 22, 4, '#0c0814', col, 2);
    ctx.fillStyle = col; ctx.font = F_BOLD(13); ctx.fillText(`${i + 1}`, x + 24, y + 26);
    ctx.fillStyle = '#ffffff'; ctx.font = F_BOLD(17); ctx.fillText(opt.name, x + cw * 0.5, y + 84);
    ctx.fillStyle = '#dce4ff'; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.fillText(opt.desc, x + cw * 0.5, y + 108);
  });

  ctx.fillStyle = '#d0d8f5'; ctx.font = 'bold 14px system-ui,sans-serif';
  ctx.fillText('Click a card or press 1 / 2 / 3', W * 0.5, H * 0.5 + 76);

  const tags = formatBuildTags();
  if (tags.length > 0) {
    drawComicPanel(ctx, W * 0.5 - 240, H * 0.5 + 88, 480, 26, 6, '#140f1e', COLORS.gold, 3);
    ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(12);
    ctx.fillText(`BUILD  //  ${tags.join(' · ')}`, W * 0.5, H * 0.5 + 105);
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, time) {
  ctx.save();
  drawForgeEmblem(ctx, time);
  const scrim = ctx.createLinearGradient(0, 0, W, 0);
  scrim.addColorStop(0, 'rgba(6,4,12,0.22)'); scrim.addColorStop(0.18, 'rgba(6,4,12,0.76)');
  scrim.addColorStop(0.5, 'rgba(6,4,12,0.88)'); scrim.addColorStop(0.82, 'rgba(6,4,12,0.76)'); scrim.addColorStop(1, 'rgba(6,4,12,0.22)');
  ctx.fillStyle = scrim; ctx.fillRect(0, 0, W, H);
  stampGlow(ctx, W * 0.5 - 150, 165, 175, COLORS.player, 0.24);
  stampGlow(ctx, W * 0.5 + 150, 165, 175, '#ff9d4d', 0.28);
  drawFrameCorners(ctx);

  ctx.textBaseline = 'alphabetic'; ctx.font = F_DISP(72);
  const wA = ctx.measureText('PULSE').width, wB = ctx.measureText('FORGE').width, left = W * 0.5 - (wA + wB) * 0.5;
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText('PULSEFORGE', left + 5, 190);
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText('PULSEFORGE', left, 184);
  ctx.fillStyle = COLORS.player; ctx.fillText('PULSE', left, 184);
  const fg = ctx.createLinearGradient(left + wA, 125, left + wA, 188);
  fg.addColorStop(0, '#fff2b0'); fg.addColorStop(0.45, '#ffae38'); fg.addColorStop(1, '#ff5522');
  ctx.fillStyle = fg; ctx.fillText('FORGE', left + wA, 184);

  ctx.fillStyle = INK; ctx.fillRect(left + 3, 198, wA + wB, 7);
  const seam = ctx.createLinearGradient(left, 0, left + wA + wB, 0);
  seam.addColorStop(0, COLORS.player); seam.addColorStop(1, '#ff7b24');
  ctx.fillStyle = seam; ctx.fillRect(left, 196, wA + wB, 6);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0e6ff'; ctx.font = 'bold 15px system-ui,sans-serif';
  ctx.fillText('Chain kills. Graze the fire. Break the Warden.', W * 0.5, 224);
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(11.5);
  ctx.fillText('3 SECTORS · 3 MECHS · 10-WAVE CAMPAIGN · ENDLESS · GUIDED TRAINING', W * 0.5, 250);

  PILOT_ORDER.forEach((pid, i) => {
    const p = PILOTS[pid], active = G.pilotId === pid;
    const cw = 216, ch = 110, x = W * 0.5 + (i - 1) * 232 - 108, y = 266;
    drawComicPanel(ctx, x, y, cw, ch, 10, active ? '#211936' : '#130f20', active ? p.color : '#5a5f88', active ? 6 : 4);
    ctx.fillStyle = p.color; ctx.fillRect(x + 10, y + 2, cw - 20, 4.5);
    ctx.fillStyle = '#0c0814'; ctx.strokeStyle = p.color; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(x + 32, y + 35, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawMechIcon(ctx, pid, x + 32, y + 35, 0.88, -Math.PI * 0.25);

    ctx.textAlign = 'left'; ctx.fillStyle = p.color; ctx.font = F_DISP(16); ctx.fillText(`[${i + 1}] ${p.name}`, x + 58, y + 32);
    ctx.fillStyle = '#c4cce8'; ctx.font = F_BOLD(9.5); ctx.fillText(p.role, x + 58, y + 47);
    ctx.fillStyle = '#eef2ff'; ctx.font = 'bold 12px system-ui,sans-serif'; ctx.fillText(PILOT_TAG[pid] ?? '', x + 14, y + 73);
    ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(11); ctx.fillText(`[Q] ${p.skillName}`, x + 14, y + 93);
    if (active) {
      ctx.fillStyle = p.color; ctx.fillRect(x + cw - 58, y + 88, 48, 16);
      ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = F_BOLD(9.5); ctx.fillText('ACTIVE', x + cw - 34, y + 100);
    }
  });

  // 3 Mode Selector Pills aligned strictly with main.js (y=388..420)
  const MODE_META = {
    campaign: ['CAMPAIGN · 10 WAVES', COLORS.gold],
    endless: ['ENDLESS · HI-SCORE', '#5df2ff'],
    training: ['TRAINING · 4 DRILLS', '#7dffb0'],
  };
  MODE_ORDER.forEach((mid, i) => {
    const [label, col] = MODE_META[mid], active = G.mode === mid;
    const x = W * 0.5 + (i - 1) * 232 - 108, y = 388;
    drawComicPanel(ctx, x, y, 216, 32, 7, active ? '#251c3c' : '#120e1e', active ? col : '#4f5578', active ? 4 : 2);
    ctx.textAlign = 'center'; ctx.fillStyle = active ? col : '#b4bedf'; ctx.font = F_BOLD(11.5);
    ctx.fillText(active ? `▸ ${label}` : label, x + 108, y + 20);
  });

  ctx.textAlign = 'center';
  const keys = [['WASD', 'move'], ['MOUSE', 'aim/fire'], ['SPACE', 'dash'], ['Q', 'skill'], ['E', 'bomb'], ['TAB', 'mode']];
  ctx.font = F_BOLD(11);
  const widths = keys.map(([k]) => ctx.measureText(k).width + 18);
  let kx = W * 0.5 - (widths.reduce((a, b) => a + b, 0) + (keys.length - 1) * 38) * 0.5;
  keys.forEach(([k, hint], idx) => {
    drawComicPanel(ctx, kx, 438, widths[idx], 26, 5, '#19142b', '#8b93c9', 2.5);
    ctx.fillStyle = '#ffffff'; ctx.fillText(k, kx + widths[idx] * 0.5, 455);
    ctx.fillStyle = '#b4bedf'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.fillText(hint, kx + widths[idx] * 0.5, 478);
    ctx.font = F_BOLD(11); kx += widths[idx] + 38;
  });

  ctx.save(); ctx.globalAlpha = 0.88 + 0.12 * Math.sin(time * 3.2);
  drawComicPanel(ctx, W * 0.5 - 194, 498, 388, 42, 10, '#2a1b10', COLORS.gold, 5);
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(18);
  const ctaTxt = G.mode === 'training' ? 'ENTER / CLICK TO START TRAINING' : G.mode === 'endless' ? 'ENTER / CLICK TO START ENDLESS' : 'ENTER / CLICK TO START CAMPAIGN';
  ctx.fillText(ctaTxt, W * 0.5, 526);
  ctx.restore();

  ctx.fillStyle = '#c4cce8'; ctx.font = F_BOLD(13); ctx.fillText(`HI-SCORE  ${String(G.hiScore).padStart(6, '0')}`, W * 0.5, 578);
  drawComicPanel(ctx, W - 104, 18, 86, 22, 5, '#140f1e', COLORS.gold, 2.5);
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(11); ctx.fillText('CREDIT 01', W - 61, 33);
  ctx.restore();
}

export function drawGameOverScreen(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,14,0.56)'; ctx.fillRect(0, 0, W, H);
  drawDeathReticle(ctx, time);

  const pilot = getPilot(G.pilotId), scale = waveScaling(G.wave), cw = 500, ch = 480;
  let cx = W * 0.5;
  if (G.deathCause) cx = G.deathCause.x > 640 ? W * 0.5 - 105 : G.deathCause.x < 320 ? W * 0.5 + 105 : W * 0.5;
  const px = cx - cw * 0.5, py = 80;

  drawComicPanel(ctx, px, py, cw, ch, 16, '#140e1f', '#ff4668', 8);
  ctx.fillStyle = '#ff4668'; ctx.fillRect(px + 16, py + 2, cw - 32, 6);

  ctx.textBaseline = 'alphabetic'; ctx.font = F_BOLD(14);
  const header = `PULSEFORGE  ·  ${pilot.name}`, hw = ctx.measureText(header).width;
  ctx.save(); ctx.translate(cx - hw * 0.5 - 22, py + 41); ctx.scale(0.17, 0.17);
  ctx.fillStyle = '#ff9d4d'; traceAnvilSilhouette(ctx); ctx.fill(); ctx.restore();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ff9d4d'; ctx.fillText(header, cx + 14, py + 45);

  ctx.font = F_DISP(56);
  ctx.fillStyle = INK; ctx.fillText('GAME OVER', cx + 4, py + 118);
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.strokeText('GAME OVER', cx, py + 114);
  ctx.fillStyle = '#ff4668'; ctx.fillText('GAME OVER', cx, py + 114);

  drawComicPanel(ctx, px + 44, py + 132, cw - 88, 86, 10, '#0d0916', '#56446b', 3);
  ctx.fillStyle = '#b9c2e8'; ctx.font = F_BOLD(12); ctx.fillText('FINAL SCORE', cx, py + 152);
  ctx.font = F_DISP(56);
  ctx.fillStyle = INK; ctx.fillText(String(G.score).padStart(6, '0'), cx + 3, py + 207);
  ctx.fillStyle = '#ffffff'; ctx.fillText(String(G.score).padStart(6, '0'), cx, py + 204);

  if (G.score >= G.hiScore && G.score > 0) {
    ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(15); ctx.fillText('★  NEW HI-SCORE  ★', cx, py + 238);
  }

  const cause = G.deathCause?.label ?? 'HULL BREACHED';
  drawComicPanel(ctx, px + 32, py + 250, cw - 64, 48, 8, '#2b0c18', '#ff4668', 4);
  ctx.fillStyle = '#ffa2b5'; ctx.font = F_BOLD(10.5); ctx.fillText('CAUSE OF DEATH', cx, py + 267);
  ctx.fillStyle = '#ffffff'; ctx.font = F_BOLD(16); ctx.fillText(cause, cx, py + 289);

  const acc = G.shotsFired > 0 ? Math.round((G.shotsHit / G.shotsFired) * 100) : 0;
  ctx.fillStyle = '#e5ecff'; ctx.font = 'bold 15px system-ui,sans-serif';
  ctx.fillText(`WAVE ${G.wave} (TIER ${toRoman(scale.tier)})  ·  KILLS ${G.kills}  ·  GRAZES ${G.grazes}  ·  PEAK x${G.peakMult}`, cx, py + 332);

  const tags = formatBuildTags();
  ctx.fillStyle = tags.length > 0 ? COLORS.gold : '#aeb6dc'; ctx.font = F_BOLD(11.5);
  ctx.fillText(tags.length > 0 ? `BUILD: ${tags.join(' · ')}` : `ACCURACY ${acc}%`, cx, py + 360);

  drawComicPanel(ctx, cx - 178, py + 388, 356, 48, 10, '#2e1d0f', COLORS.gold, 5);
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(18); ctx.fillText('[R] / [ENTER]  INSTANT RETRY', cx, py + 419);
  ctx.restore();
}

export function drawVictoryScreen(ctx, _time) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,14,0.68)'; ctx.fillRect(0, 0, W, H);
  const pilot = getPilot(G.pilotId), cw = 524, ch = 480, cx = W * 0.5, px = cx - cw * 0.5, py = 80;

  drawComicPanel(ctx, px, py, cw, ch, 16, '#140f22', COLORS.gold, 8);
  ctx.fillStyle = COLORS.gold; ctx.fillRect(px + 16, py + 2, cw - 32, 6);

  ctx.textBaseline = 'alphabetic'; ctx.font = F_BOLD(13);
  const header = `PULSEFORGE  ·  ${pilot.name}  ·  CAMPAIGN CLEAR`, hw = ctx.measureText(header).width;
  ctx.save(); ctx.translate(cx - hw * 0.5 - 22, py + 41); ctx.scale(0.17, 0.17);
  ctx.fillStyle = COLORS.gold; traceAnvilSilhouette(ctx); ctx.fill(); ctx.restore();
  ctx.textAlign = 'center'; ctx.fillStyle = COLORS.gold; ctx.fillText(header, cx + 12, py + 45);

  ctx.font = F_DISP(56);
  ctx.fillStyle = INK; ctx.fillText('VICTORY!', cx + 4, py + 118);
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.strokeText('VICTORY!', cx, py + 114);
  ctx.fillStyle = COLORS.gold; ctx.fillText('VICTORY!', cx, py + 114);

  const rank = G.lives >= 2 && G.peakMult >= 5 ? 'S' : G.lives >= 1 ? 'A' : 'B';
  drawComicPanel(ctx, px + 36, py + 132, 332, 86, 10, '#0d0916', '#56446b', 3);
  ctx.fillStyle = '#b9c2e8'; ctx.font = F_BOLD(11); ctx.fillText('FINAL SCORE', px + 202, py + 152);
  ctx.font = F_DISP(52);
  ctx.fillStyle = INK; ctx.fillText(String(G.score).padStart(6, '0'), px + 205, py + 204);
  ctx.fillStyle = '#ffffff'; ctx.fillText(String(G.score).padStart(6, '0'), px + 202, py + 201);

  drawComicPanel(ctx, px + 382, py + 132, 106, 86, 10, '#2a1d0f', COLORS.gold, 4);
  ctx.fillStyle = '#ffe596'; ctx.font = F_BOLD(11); ctx.fillText('RANK', px + 435, py + 152);
  ctx.font = F_DISP(54); ctx.fillStyle = COLORS.gold; ctx.fillText(rank, px + 435, py + 205);

  drawComicPanel(ctx, px + 36, py + 240, cw - 72, 46, 8, '#102420', '#7dffb0', 4);
  ctx.fillStyle = '#7dffb0'; ctx.font = F_BOLD(14);
  ctx.fillText(`ALL ${CAMPAIGN_WAVES} WAVES & THE WARDEN CONQUERED!`, cx, py + 269);

  ctx.fillStyle = '#e5ecff'; ctx.font = 'bold 15px system-ui,sans-serif';
  ctx.fillText(`KILLS ${G.kills}  ·  GRAZES ${G.grazes}  ·  PEAK x${G.peakMult}  ·  LIVES ${Math.max(0, G.lives)}`, cx, py + 324);

  const tags = formatBuildTags();
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(11.5);
  ctx.fillText(tags.length > 0 ? `BUILD: ${tags.join(' · ')}` : 'PURE SKILL CLEAR', cx, py + 354);

  drawComicPanel(ctx, px + 28, py + 388, 224, 48, 9, '#0d2230', '#5df2ff', 5);
  ctx.fillStyle = '#5df2ff'; ctx.font = F_BOLD(14); ctx.fillText('[C] CONTINUE ENDLESS', px + 140, py + 418);
  drawComicPanel(ctx, px + 272, py + 388, 224, 48, 9, '#2e1d0f', COLORS.gold, 5);
  ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(14); ctx.fillText('[R] PLAY AGAIN', px + 384, py + 418);
  ctx.restore();
}
