// Active-play HUD strip, boss gauge, pilot skill indicator, build tags, and banners.
import { W, H, COMBO, ENEMIES, COLORS, waveScaling } from './config.js';
import { G, clamp, comboMultiplier } from './state.js';
import { getPilot } from './pilots.js';
import { drawMechIcon } from './sprites.js';

const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
export const toRoman = (n) => NUMERALS[n] ?? String(n);

export function formatBuildTags() {
  const rs = G.runStats;
  if (!rs) return [];
  const list = [];
  if (rs.damageMul > 1) list.push(`DMG x${rs.damageMul.toFixed(2)}`);
  if (rs.speedMul > 1) list.push(`SPD x${rs.speedMul.toFixed(2)}`);
  if (rs.dashCdMul < 1) list.push(`DASH x${rs.dashCdMul.toFixed(2)}`);
  if (rs.maxHpBonus > 0) list.push(`HULL +${rs.maxHpBonus}`);
  if (rs.pierce > 0) list.push(`PIERCE ${rs.pierce}`);
  if (rs.trailBlaze) list.push('TRAIL BLAZE');
  if (rs.grazeCharge) list.push('GRAZE→BOMB');
  if (rs.skillTier > 0) list.push(`SKILL +${rs.skillTier}`);
  return list;
}

function drawTopTelemetry(ctx, scale) {
  ctx.fillStyle = 'rgba(7,6,14,0.86)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = 'rgba(255,157,77,0.36)';
  ctx.fillRect(0, 56, W, 1.5);

  ctx.textBaseline = 'alphabetic';
  const hi = Math.max(G.hiScore, G.score);
  const cols = [
    ['left', 18, 'SCORE', String(G.score).padStart(6, '0'), COLORS.text, 28],
    ['center', W * 0.5, 'WAVE  ·  THREAT', `WAVE ${G.wave}  ·  TIER ${toRoman(scale.tier)}`, COLORS.text, 26],
    ['right', W - 18, 'HI-SCORE', String(hi).padStart(6, '0'), COLORS.gold, 28],
  ];
  for (const [align, x, label, val, valCol, size] of cols) {
    ctx.textAlign = align;
    ctx.fillStyle = '#aeb6dc';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, x, 19);
    ctx.fillStyle = valCol;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.fillText(val, x, 48);
  }
}

function drawComboAndCredit(ctx, pilot) {
  const mult = comboMultiplier();
  if (G.combo > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(7,6,14,0.74)';
    ctx.fillRect(14, 60, 198, 24);
    ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult} · GRAZE ${G.grazes}`, 20, 76);

    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(20, 79, 132, 4);
    ctx.fillStyle = mult >= 4 ? COLORS.gold : pilot.color;
    ctx.fillRect(20, 79, 132 * clamp(G.comboTimer / COMBO.window, 0, 1), 4);
  }

  const tags = formatBuildTags();
  if (tags.length > 0 && G.waveState !== 'choice') {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,217,77,0.88)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(tags.join(' · '), 20, 102);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CREDIT 01', W - 18, 76);
}

function drawBossBar(ctx) {
  const boss = G.bossRef;
  if (!boss || boss.dead) return;
  const width = 420;
  const left = W * 0.5 - width * 0.5;
  ctx.fillStyle = 'rgba(7,6,14,0.86)';
  ctx.fillRect(W * 0.5 - 144, 57, 288, 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`THE WARDEN  ·  PHASE ${toRoman((boss.phase || 0) + 1)}`, W * 0.5, 70);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(left, 74, width, 11);
  ctx.fillStyle = ENEMIES.boss.color;
  ctx.fillRect(left, 74, width * clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1), 11);
  ctx.strokeStyle = 'rgba(255,220,235,0.88)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(left, 74, width, 11);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(left + width / 3, 74, 2.2, 11);
  ctx.fillRect(left + (width * 2) / 3, 74, 2.2, 11);
}

function drawBottomBar(ctx, pilot, hpFrac) {
  ctx.fillStyle = 'rgba(7,6,14,0.90)';
  ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = 'rgba(255,157,77,0.36)';
  ctx.fillRect(0, H - 40, W, 1.5);

  const livesShown = Math.max(0, G.lives);
  ctx.textAlign = 'left';
  ctx.fillStyle = pilot.color;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${pilot.name}  ·  LIVES ×${livesShown}`, 18, H - 24);
  for (let i = 0; i < Math.min(5, livesShown); i++) {
    drawMechIcon(ctx, G.pilotId, 28 + i * 24, H - 10, 0.48, -Math.PI / 2);
  }

  const hw = 240;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d4dcf7';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`HULL  ${Math.max(0, Math.round(G.player.hp))}/${Math.round(G.player.maxHp)}`, W * 0.5, H - 24);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(W * 0.5 - hw * 0.5, H - 18, hw, 11);
  ctx.fillStyle = hpFrac > 0.3 ? pilot.color : '#ff4d6d';
  ctx.fillRect(W * 0.5 - hw * 0.5, H - 18, hw * hpFrac, 11);
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 1;
  ctx.strokeRect(W * 0.5 - hw * 0.5, H - 18, hw, 11);

  const ready = G.player.skillCd <= 0;
  const skillTag = ready ? `[Q] ${pilot.skillName} READY` : `[Q] ${pilot.skillName} ${G.player.skillCd.toFixed(1)}s`;
  ctx.textAlign = 'right';
  ctx.fillStyle = ready ? pilot.color : '#aeb6dc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${skillTag}   ·   WPN LV ${G.player.weapon}`, W - 18, H - 24);

  ctx.fillStyle = '#aeb6dc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('BOMBS', W - 18 - G.player.bombs * 18 - 8, H - 7);
  for (let i = 0; i < G.player.bombs; i++) {
    ctx.fillStyle = COLORS.enemyBullet;
    ctx.beginPath();
    ctx.arc(W - 24 - i * 18, H - 11, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBattleHUD(ctx, time) {
  if (!G.player) return;
  const pilot = getPilot(G.pilotId);
  const scale = waveScaling(G.wave);
  const hpFrac = clamp(G.player.hp / Math.max(1, G.player.maxHp), 0, 1);

  drawTopTelemetry(ctx, scale);
  drawComboAndCredit(ctx, pilot);
  drawBossBar(ctx);
  drawBottomBar(ctx, pilot, hpFrac);

  if (G.waveState === 'banner' && G.state === 'playing') {
    const fade = clamp(G.bannerTimer / 0.4, 0, 1) * clamp((1.6 - G.bannerTimer) / 0.3 + 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(G.banner, W * 0.5, H * 0.5 - 30);
    ctx.restore();
  }

  if (G.flashTimer > 0 && G.flashText) {
    ctx.save();
    ctx.globalAlpha = clamp(G.flashTimer / 0.5, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(G.flashText, W * 0.5, 136);
    ctx.restore();
  }

  if (hpFrac < 0.3 && G.state === 'playing' && !G.player.dead) {
    const danger = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.32, W * 0.5, H * 0.5, H * 0.72);
    danger.addColorStop(0, 'rgba(0,0,0,0)');
    danger.addColorStop(1, `rgba(255,45,90,${0.16 + 0.1 * Math.sin(time * 6)})`);
    ctx.fillStyle = danger;
    ctx.fillRect(0, 0, W, H);
  }
}
