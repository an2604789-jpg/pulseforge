// Comic-Industrial active-play HUD: chamfered steel strips, sector telemetry,
// segmented armored hull & boss bars, build tags, and callouts.
import { W, H, COMBO, ENEMIES, COLORS, SECTORS, CAMPAIGN_WAVES, waveScaling, sectorForWave } from './config.js';
import { G, clamp, comboMultiplier } from './state.js';
import { getPilot } from './pilots.js';
import { drawComicPanel } from './arena-fx.js';
import { drawMechIcon } from './sprites.js';
import { TRAIN_STEPS } from './training.js';

const INK = '#08050d';
const F_DISP = (n) => `900 ${n}px Impact,'Arial Black',system-ui,sans-serif`;
const F_BOLD = (n) => `900 ${n}px 'Arial Black',system-ui,sans-serif`;
const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
export const toRoman = (n) => NUMERALS[n] ?? String(n);

export function formatBuildTags() {
  const rs = G.runStats;
  if (!rs) return [];
  const out = [];
  if (rs.damageMul > 1) out.push(`DMG x${rs.damageMul.toFixed(2)}`);
  if (rs.speedMul > 1) out.push(`SPD x${rs.speedMul.toFixed(2)}`);
  if (rs.dashCdMul < 1) out.push(`DASH x${rs.dashCdMul.toFixed(2)}`);
  if (rs.maxHpBonus > 0) out.push(`HULL +${rs.maxHpBonus}`);
  if (rs.pierce > 0) out.push(`PIERCE ${rs.pierce}`);
  if (rs.trailBlaze) out.push('TRAIL BLAZE');
  if (rs.grazeCharge) out.push('GRAZE→BOMB');
  if (rs.skillTier > 0) out.push(`SKILL +${rs.skillTier}`);
  return out;
}

function drawShadowText(ctx, text, x, y, fill, s = 2.5) {
  ctx.fillStyle = INK; ctx.fillText(text, x + s, y + s);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

function drawSegmentedBar(ctx, x, y, w, h, frac, fillCol, segs) {
  ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w, h);
  const fw = w * clamp(frac, 0, 1);
  if (fw > 0) {
    ctx.fillStyle = fillCol; ctx.fillRect(x, y, fw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y, fw, Math.max(2, h * 0.3));
  }
  ctx.fillStyle = INK;
  for (let i = 1; i < segs; i++) ctx.fillRect(x + (w * i) / segs - 1, y, 2, h);
  ctx.strokeStyle = 'rgba(255,235,240,0.78)'; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, w, h);
}

export function drawBattleHUD(ctx, time) {
  if (!G.player) return;
  const pilot = getPilot(G.pilotId);
  const scale = waveScaling(G.wave);
  const sec = SECTORS[G.sectorId || sectorForWave(G.wave)] || SECTORS.smelt;
  const hpFrac = clamp(G.player.hp / Math.max(1, G.player.maxHp), 0, 1);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#120d1a'; ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, 0, W, 3);
  ctx.fillStyle = INK; ctx.fillRect(0, 54, W, 4);
  ctx.fillStyle = sec.accent; ctx.fillRect(0, 55, W, 2.2);

  ctx.textAlign = 'left'; ctx.fillStyle = '#b4bedf'; ctx.font = F_BOLD(11); ctx.fillText('SCORE', 18, 17);
  ctx.font = F_DISP(28); drawShadowText(ctx, String(G.score).padStart(6, '0'), 18, 47, '#ffffff');

  ctx.textAlign = 'center'; ctx.fillStyle = sec.accent; ctx.font = F_BOLD(11);
  ctx.fillText(G.mode === 'training' ? 'TRAINING RANGE  ·  GUIDED DRILL' : `${sec.code}  ·  ${sec.name}`, W * 0.5, 17);
  ctx.font = F_DISP(26);
  const waveTitle = G.mode === 'training'
    ? (G.trainDone ? 'TRAINING COMPLETE' : `DRILL ${G.trainStep + 1} / ${TRAIN_STEPS.length}`)
    : G.mode === 'campaign'
      ? `WAVE ${G.wave}/${CAMPAIGN_WAVES}  ·  TIER ${toRoman(scale.tier)}`
      : `WAVE ${G.wave}  ·  ENDLESS`;
  drawShadowText(ctx, waveTitle, W * 0.5, 47, '#ffffff');

  ctx.textAlign = 'right'; ctx.fillStyle = '#b4bedf'; ctx.font = F_BOLD(11); ctx.fillText('HI-SCORE', W - 18, 17);
  ctx.font = F_DISP(28); drawShadowText(ctx, String(Math.max(G.hiScore, G.score)).padStart(6, '0'), W - 18, 47, COLORS.gold);

  const mult = comboMultiplier();
  if (G.combo > 0) {
    drawComicPanel(ctx, 14, 60, 204, 24, 6, '#140f1e', mult >= 4 ? COLORS.gold : pilot.color, 3);
    ctx.textAlign = 'left'; ctx.fillStyle = mult >= 4 ? COLORS.gold : '#ffffff'; ctx.font = F_BOLD(13);
    ctx.fillText(`COMBO x${mult} · GRAZE ${G.grazes}`, 22, 75);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(22, 78, 184, 3.5);
    ctx.fillStyle = mult >= 4 ? COLORS.gold : pilot.color;
    ctx.fillRect(22, 78, 184 * clamp(G.comboTimer / COMBO.window, 0, 1), 3.5);
  }

  const tags = formatBuildTags();
  if (tags.length > 0 && G.waveState !== 'choice') {
    ctx.textAlign = 'left'; ctx.font = F_BOLD(11); ctx.lineWidth = 3.2; ctx.strokeStyle = INK;
    ctx.strokeText(tags.join(' · '), 20, 102); ctx.fillStyle = COLORS.gold; ctx.fillText(tags.join(' · '), 20, 102);
  }

  drawComicPanel(ctx, W - 98, 61, 84, 20, 5, '#140f1e', COLORS.gold, 2.5);
  ctx.textAlign = 'center'; ctx.fillStyle = COLORS.gold; ctx.font = F_BOLD(11); ctx.fillText('CREDIT 01', W - 56, 75);

  const boss = G.bossRef;
  if (boss && !boss.dead) {
    const bw = 420, left = W * 0.5 - bw * 0.5;
    drawComicPanel(ctx, W * 0.5 - 182, 56, 364, 17, 5, '#1c0b16', '#ff466e', 2);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = F_BOLD(12);
    const bhp = `${Math.max(0, Math.ceil(boss.hp))}/${Math.round(boss.maxHp)}`;
    ctx.fillText(`THE WARDEN  ·  PHASE ${toRoman((boss.phase || 0) + 1)}  ·  HP ${bhp}`, W * 0.5, 69);
    drawSegmentedBar(ctx, left, 75, bw, 12, boss.hp / Math.max(1, boss.maxHp), ENEMIES.boss.color, 12);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(left + bw / 3 - 1, 74, 2.6, 14); ctx.fillRect(left + (bw * 2) / 3 - 1, 74, 2.6, 14);
  }

  ctx.fillStyle = '#120d1a'; ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = INK; ctx.fillRect(0, H - 42, W, 4);
  ctx.fillStyle = sec.accent; ctx.fillRect(0, H - 40, W, 2.2);

  const lives = Math.max(0, G.lives);
  ctx.textAlign = 'left'; ctx.font = F_BOLD(12);
  drawShadowText(ctx, `${pilot.name}  ·  LIVES ×${lives}`, 18, H - 23, pilot.color, 1.8);
  for (let i = 0; i < Math.min(5, lives); i++) drawMechIcon(ctx, G.pilotId, 28 + i * 25, H - 10, 0.48, -Math.PI * 0.5);

  const hw = 240;
  ctx.textAlign = 'center'; ctx.fillStyle = '#e8ecff'; ctx.font = F_BOLD(11);
  ctx.fillText(`HULL  ${Math.max(0, Math.round(G.player.hp))}/${Math.round(G.player.maxHp)}`, W * 0.5, H - 24);
  drawSegmentedBar(ctx, W * 0.5 - hw * 0.5, H - 18, hw, 12, hpFrac, hpFrac > 0.3 ? pilot.color : '#ff385c', 10);

  const ready = G.player.skillCd <= 0;
  const skillTxt = ready ? `[Q] ${pilot.skillName} READY` : `[Q] ${pilot.skillName} ${G.player.skillCd.toFixed(1)}s`;
  ctx.textAlign = 'right'; ctx.font = F_BOLD(11);
  drawShadowText(ctx, `${skillTxt}  ·  WPN LV ${G.player.weapon}`, W - 18, H - 23, ready ? pilot.color : '#aeb6dc', 1.8);
  ctx.fillStyle = '#b4bedf'; ctx.font = F_BOLD(10);
  ctx.fillText('BOMBS', W - 18 - G.player.bombs * 18 - 8, H - 7);
  for (let i = 0; i < G.player.bombs; i++) {
    const bx = W - 24 - i * 18, by = H - 11;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(bx, by, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.enemyBullet; ctx.beginPath(); ctx.arc(bx, by, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5bd'; ctx.beginPath(); ctx.arc(bx - 1.5, by - 1.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }

  if (G.waveState === 'banner' && G.state === 'playing' && G.banner && G.gateT <= 0.01) {
    const a = clamp(G.bannerTimer / 0.4, 0, 1) * clamp((1.65 - G.bannerTimer) / 0.3 + 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = F_DISP(36);
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(G.banner, W * 0.5, H * 0.5 - 30);
    ctx.fillStyle = '#ffffff'; ctx.fillText(G.banner, W * 0.5, H * 0.5 - 30); ctx.restore();
  }

  if (G.mode === 'training') {
    const step = TRAIN_STEPS[Math.min(G.trainStep, TRAIN_STEPS.length - 1)];
    const col = G.trainDone ? '#7dffb0' : COLORS.gold;
    drawComicPanel(ctx, W * 0.5 - 265, 62, 530, 56, 8, '#140f1e', col, 4);
    ctx.textAlign = 'center';
    for (let i = 0; i < TRAIN_STEPS.length; i++) {
      const sx = W * 0.5 - 150 + i * 100;
      const done = i < G.trainStep || G.trainDone;
      const cur = !G.trainDone && i === G.trainStep;
      ctx.fillStyle = done ? '#7dffb0' : cur ? COLORS.gold : 'rgba(255,255,255,0.22)';
      ctx.fillRect(sx - 36, 69, 72, 4);
    }
    ctx.fillStyle = col; ctx.font = F_BOLD(13);
    ctx.fillText(G.trainDone ? 'ALL 4 DRILLS CLEARED! PRESS [ENTER] FOR CAMPAIGN' : `STEP ${G.trainStep + 1}/4  ·  ${step.tag}`, W * 0.5, 92);
    ctx.fillStyle = '#e5ecff'; ctx.font = 'bold 12px system-ui,sans-serif';
    ctx.fillText(G.trainDone ? 'Or press [R] to practice again' : step.hint, W * 0.5, 110);
  } else if (G.wave === 1 && G.elapsed < 7.5 && G.waveState !== 'choice' && G.state === 'playing') {
    ctx.save(); ctx.globalAlpha = clamp((7.5 - G.elapsed) / 1.5, 0, 1) * 0.9;
    drawComicPanel(ctx, W * 0.5 - 236, H - 70, 472, 22, 5, '#140f1e', '#5df2ff', 2);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e5ecff'; ctx.font = F_BOLD(10.5);
    ctx.fillText('WASD MOVE · CLICK FIRE · SPACE DASH · Q SKILL · E BOMB', W * 0.5, H - 55);
    ctx.restore();
  }

  if (G.flashTimer > 0 && G.flashText && G.waveState !== 'choice') {
    ctx.save(); ctx.globalAlpha = clamp(G.flashTimer / 0.5, 0, 1); ctx.textAlign = 'center'; ctx.font = F_DISP(22);
    ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.strokeText(G.flashText, W * 0.5, 136);
    ctx.fillStyle = COLORS.gold; ctx.fillText(G.flashText, W * 0.5, 136); ctx.restore();
  }

  if (hpFrac < 0.3 && G.state === 'playing' && !G.player.dead) {
    const v = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.32, W * 0.5, H * 0.5, H * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(255,35,75,${0.18 + 0.1 * Math.sin(time * 6)})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
}
