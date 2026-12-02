// HUD, overclock draft, title and game-over screens.
import { W, H, COMBO, ENEMIES, COLORS, ARENA } from './config.js';
import { G, clamp, comboMultiplier } from './state.js';
import { drawWorld, anvilPath, drawTitleAnvil, drawCornerBrackets, drawGlow } from './render.js';

export function formatBuildTags() {
  const tags = [];
  if (G.runStats.damageMul > 1) tags.push(`DMG x${G.runStats.damageMul.toFixed(2)}`);
  if (G.runStats.speedMul > 1) tags.push(`SPD x${G.runStats.speedMul.toFixed(2)}`);
  if (G.runStats.dashCdMul < 1) tags.push(`DASH x${G.runStats.dashCdMul.toFixed(2)}`);
  if (G.runStats.maxHpBonus > 0) tags.push(`HULL +${G.runStats.maxHpBonus}`);
  if (G.runStats.pierce > 0) tags.push(`PIERCE ${G.runStats.pierce}`);
  if (G.runStats.trailBlaze) tags.push('TRAIL BLAZE');
  if (G.runStats.grazeCharge) tags.push('GRAZE→BOMB');
  return tags;
}

export function drawHUD(t) {
  G.ctx.textBaseline = 'alphabetic';
  // Score, top center-left; hi-score top right; wave top center.
  G.ctx.textAlign = 'left';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 11px system-ui, sans-serif';
  G.ctx.fillText('SCORE', 20, 22);
  G.ctx.fillStyle = COLORS.text;
  G.ctx.font = 'bold 24px system-ui, sans-serif';
  G.ctx.fillText(String(G.score).padStart(6, '0'), 20, 44);

  G.ctx.textAlign = 'center';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 11px system-ui, sans-serif';
  G.ctx.fillText('WAVE', W / 2, 22);
  G.ctx.fillStyle = COLORS.text;
  G.ctx.font = 'bold 24px system-ui, sans-serif';
  G.ctx.fillText(String(G.wave), W / 2, 44);

  G.ctx.textAlign = 'right';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 11px system-ui, sans-serif';
  G.ctx.fillText('HI-SCORE', W - 20, 22);
  G.ctx.fillStyle = COLORS.gold;
  G.ctx.font = 'bold 24px system-ui, sans-serif';
  G.ctx.fillText(String(Math.max(G.hiScore, G.score)).padStart(6, '0'), W - 20, 44);

  // Combo meter under the score.
  const mult = comboMultiplier();
  if (G.combo > 0) {
    G.ctx.textAlign = 'left';
    G.ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.text;
    G.ctx.font = 'bold 17px system-ui, sans-serif';
    G.ctx.fillText(`COMBO x${mult}`, 20, 59);
    G.ctx.fillStyle = 'rgba(255,255,255,0.16)';
    G.ctx.fillRect(20, 64, 110, 5);
    G.ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.player;
    G.ctx.fillRect(20, 64, 110 * clamp(G.comboTimer / COMBO.window, 0, 1), 5);
  }
  // Compact build readout: the draft stays visible during combat.
  {
    const tags = formatBuildTags();
    if (tags.length > 0) {
      G.ctx.textAlign = 'left';
      G.ctx.fillStyle = 'rgba(255,217,77,0.75)';
      G.ctx.font = 'bold 10px system-ui, sans-serif';
      G.ctx.fillText(tags.join(' · '), 20, 80);
    }
  }

  // Boss bar.
  if (G.bossRef && !G.bossRef.dead) {
    const bw = 420;
    G.ctx.textAlign = 'center';
    G.ctx.fillStyle = '#ffd7e6';
    G.ctx.font = 'bold 13px system-ui, sans-serif';
    G.ctx.fillText('THE WARDEN', W / 2, 60);
    G.ctx.fillStyle = 'rgba(0,0,0,0.55)';
    G.ctx.fillRect(W / 2 - bw / 2, 66, bw, 9);
    G.ctx.fillStyle = ENEMIES.boss.color;
    G.ctx.fillRect(W / 2 - bw / 2, 66, bw * clamp(G.bossRef.hp / G.bossRef.maxHp, 0, 1), 9);
    G.ctx.strokeStyle = 'rgba(255,215,230,0.45)';
    G.ctx.lineWidth = 1;
    G.ctx.strokeRect(W / 2 - bw / 2, 66, bw, 9);
    G.ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const f of [1 / 3, 2 / 3]) G.ctx.fillRect(W / 2 - bw / 2 + bw * f, 66, 1.5, 9);
  }

  // Hull bar, bottom center.
  const hw = 240;
  G.ctx.fillStyle = 'rgba(0,0,0,0.5)';
  G.ctx.fillRect(W / 2 - hw / 2, H - 22, hw, 9);
  const hpFrac = clamp(G.player.hp / G.player.maxHp, 0, 1);
  G.ctx.fillStyle = hpFrac > 0.3 ? COLORS.player : '#ff4d6d';
  G.ctx.fillRect(W / 2 - hw / 2, H - 22, hw * hpFrac, 9);
  G.ctx.textAlign = 'center';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 10px system-ui, sans-serif';
  G.ctx.fillText('HULL', W / 2, H - 26);

  // Lives (ship icons), bottom-left corner.
  G.ctx.textAlign = 'left';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 11px system-ui, sans-serif';
  G.ctx.fillText('LIVES', 20, H - 26);
  for (let i = 0; i < Math.max(0, G.lives); i++) {
    G.ctx.save();
    G.ctx.translate(28 + i * 24, H - 14);
    G.ctx.rotate(-Math.PI / 2);
    G.ctx.fillStyle = COLORS.player;
    G.ctx.beginPath();
    G.ctx.moveTo(9, 0); G.ctx.lineTo(-6, 5.5); G.ctx.lineTo(-3, 0); G.ctx.lineTo(-6, -5.5);
    G.ctx.closePath(); G.ctx.fill();
    G.ctx.restore();
  }

  // Bombs + weapon level + credit, bottom-right corner.
  G.ctx.textAlign = 'right';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 11px system-ui, sans-serif';
  G.ctx.fillText(`WEAPON LV ${G.player.weapon}   BOMBS`, W - 20, H - 26);
  for (let i = 0; i < G.player.bombs; i++) {
    G.ctx.fillStyle = COLORS.enemyBullet;
    G.ctx.beginPath();
    G.ctx.arc(W - 26 - i * 18, H - 14, 5.5, 0, Math.PI * 2);
    G.ctx.fill();
  }
  G.ctx.fillStyle = COLORS.gold;
  G.ctx.font = 'bold 12px system-ui, sans-serif';
  G.ctx.fillText('CREDIT 01', W - 20, 68);

  if (G.waveState === 'banner' && G.state === 'playing') {
    const a = clamp(G.bannerTimer / 0.4, 0, 1) * clamp((1.6 - G.bannerTimer) / 0.3 + 0.4, 0, 1);
    G.ctx.globalAlpha = a;
    G.ctx.textAlign = 'center';
    G.ctx.fillStyle = COLORS.text;
    G.ctx.font = 'bold 40px system-ui, sans-serif';
    G.ctx.shadowColor = COLORS.player;
    G.ctx.shadowBlur = 18;
    G.ctx.fillText(G.banner, W / 2, H / 2 - 30);
    G.ctx.shadowBlur = 0;
    G.ctx.globalAlpha = 1;
  }

  if (G.flashTimer > 0) {
    G.ctx.globalAlpha = clamp(G.flashTimer / 0.5, 0, 1);
    G.ctx.textAlign = 'center';
    G.ctx.fillStyle = COLORS.gold;
    G.ctx.font = 'bold 20px system-ui, sans-serif';
    G.ctx.fillText(G.flashText, W / 2, 108);
    G.ctx.globalAlpha = 1;
  }

  // Low-hull warning vignette.
  if (hpFrac < 0.3 && G.state === 'playing' && !G.player.dead) {
    const vg = G.ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
    vg.addColorStop(0, 'transparent');
    vg.addColorStop(1, `rgba(255,45,90,${0.16 + 0.1 * Math.sin(t * 6)})`);
    G.ctx.fillStyle = vg;
    G.ctx.fillRect(0, 0, W, H);
  }

  // Overclock choice cards between waves.
  if (G.waveState === 'choice' && G.state === 'playing') {
    // Dim the field so the draft reads as a decision screen.
    G.ctx.fillStyle = 'rgba(4,5,16,0.72)';
    G.ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    G.ctx.textAlign = 'center';
    G.ctx.fillStyle = COLORS.text;
    G.ctx.font = 'bold 26px system-ui, sans-serif';
    G.ctx.fillText('CHOOSE OVERCLOCK', W / 2, H / 2 - 104);
    G.ctx.lineWidth = 2;
    G.ctx.strokeStyle = 'rgba(93,242,255,0.55)';
    G.ctx.beginPath(); G.ctx.moveTo(W / 2 - 190, H / 2 - 112); G.ctx.lineTo(W / 2 - 142, H / 2 - 112); G.ctx.stroke();
    G.ctx.strokeStyle = 'rgba(255,157,77,0.55)';
    G.ctx.beginPath(); G.ctx.moveTo(W / 2 + 142, H / 2 - 112); G.ctx.lineTo(W / 2 + 190, H / 2 - 112); G.ctx.stroke();
    const CARD_STYLE = {
      firepower: '#5df2ff', thrusters: '#ff9d4d', plating: '#7dffb0', arsenal: '#ffd94d',
      ordnance: '#ff5d8f', piercing: '#5df2ff', trailblaze: '#ff9d4d', grazecharge: '#c44dff',
    };
    G.choiceOptions.forEach((opt, i) => {
      const cw = 230, ch = 126;
      const x = W / 2 + (i - 1) * (cw + 18) - cw / 2;
      const y = H / 2 - 80;
      const accent = CARD_STYLE[opt.id] ?? COLORS.gold;
      G.ctx.fillStyle = 'rgba(10,14,40,0.95)';
      G.ctx.fillRect(x, y, cw, ch);
      const sheen = G.ctx.createLinearGradient(0, y, 0, y + 68);
      sheen.addColorStop(0, accent + '1c');
      sheen.addColorStop(1, 'rgba(0,0,0,0)');
      G.ctx.fillStyle = sheen;
      G.ctx.fillRect(x, y, cw, 68);
      G.ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      G.ctx.lineWidth = 1.4;
      for (const [cx, cy, sx, sy] of [[x + 5, y + ch - 5, 1, -1], [x + cw - 5, y + ch - 5, -1, -1]]) {
        G.ctx.beginPath();
        G.ctx.moveTo(cx + sx * 7, cy); G.ctx.lineTo(cx, cy); G.ctx.lineTo(cx, cy + sy * 7);
        G.ctx.stroke();
      }
      if (i === 1) { // center card carries the focus glow
        G.ctx.strokeStyle = 'rgba(255,217,77,0.14)';
        G.ctx.lineWidth = 8;
        G.ctx.strokeRect(x - 4, y - 4, cw + 8, ch + 8);
        G.ctx.strokeStyle = 'rgba(255,217,77,0.4)';
        G.ctx.lineWidth = 3;
        G.ctx.strokeRect(x - 2, y - 2, cw + 4, ch + 4);
      }
      G.ctx.strokeStyle = accent;
      G.ctx.lineWidth = 2;
      G.ctx.strokeRect(x, y, cw, ch);
      G.ctx.fillStyle = accent;
      G.ctx.fillRect(x, y, cw, 5);
      // Vector icon per card.
      G.ctx.save();
      G.ctx.translate(x + cw / 2, y + 34);
      G.ctx.strokeStyle = accent;
      G.ctx.fillStyle = accent;
      G.ctx.lineWidth = 2.4;
      if (opt.id === 'piercing') {
        G.ctx.beginPath(); G.ctx.moveTo(-16, 0); G.ctx.lineTo(10, 0); G.ctx.stroke();
        G.ctx.beginPath(); G.ctx.moveTo(18, 0); G.ctx.lineTo(8, -6); G.ctx.lineTo(8, 6); G.ctx.closePath(); G.ctx.fill();
        G.ctx.beginPath(); G.ctx.arc(-4, 0, 6, 0, Math.PI * 2); G.ctx.stroke();
      } else if (opt.id === 'trailblaze') {
        G.ctx.beginPath();
        G.ctx.moveTo(0, -13); G.ctx.quadraticCurveTo(11, 0, 5, 10); G.ctx.quadraticCurveTo(2, 13, 0, 9);
        G.ctx.quadraticCurveTo(-2, 13, -5, 10); G.ctx.quadraticCurveTo(-11, 0, 0, -13); G.ctx.fill();
        G.ctx.fillStyle = '#ffd94d';
        G.ctx.beginPath();
        G.ctx.moveTo(0, -4); G.ctx.quadraticCurveTo(5, 3, 2, 9); G.ctx.quadraticCurveTo(0, 11, -2, 9);
        G.ctx.quadraticCurveTo(-5, 3, 0, -4); G.ctx.fill();
      } else if (opt.id === 'grazecharge') {
        G.ctx.beginPath(); G.ctx.arc(0, 0, 9, 0, Math.PI * 2); G.ctx.stroke();
        G.ctx.beginPath(); G.ctx.arc(0, 0, 3, 0, Math.PI * 2); G.ctx.fill();
      } else if (opt.id === 'firepower') {
        G.ctx.beginPath(); G.ctx.moveTo(-12, 8); G.ctx.lineTo(0, -12); G.ctx.lineTo(12, 8); G.ctx.lineTo(0, 3); G.ctx.closePath(); G.ctx.fill();
      } else if (opt.id === 'thrusters') {
        G.ctx.beginPath(); G.ctx.moveTo(-14, -6); G.ctx.lineTo(6, -6); G.ctx.moveTo(-14, 2); G.ctx.lineTo(12, 2); G.ctx.moveTo(-14, 10); G.ctx.lineTo(6, 10); G.ctx.stroke();
      } else if (opt.id === 'plating') {
        G.ctx.beginPath(); G.ctx.moveTo(0, -12); G.ctx.lineTo(11, -6); G.ctx.lineTo(11, 4); G.ctx.quadraticCurveTo(11, 11, 0, 13); G.ctx.quadraticCurveTo(-11, 11, -11, 4); G.ctx.lineTo(-11, -6); G.ctx.closePath(); G.ctx.stroke();
      } else if (opt.id === 'arsenal') {
        G.ctx.beginPath(); G.ctx.arc(0, 0, 10, 0, Math.PI * 2); G.ctx.stroke();
        G.ctx.beginPath(); G.ctx.moveTo(0, -14); G.ctx.lineTo(0, -6); G.ctx.moveTo(0, 6); G.ctx.lineTo(0, 14); G.ctx.moveTo(-14, 0); G.ctx.lineTo(-6, 0); G.ctx.moveTo(6, 0); G.ctx.lineTo(14, 0); G.ctx.stroke();
      } else { // ordnance
        G.ctx.beginPath(); G.ctx.arc(0, 2, 9, 0, Math.PI * 2); G.ctx.fill();
        G.ctx.beginPath(); G.ctx.moveTo(0, -7); G.ctx.lineTo(5, -13); G.ctx.stroke();
      }
      G.ctx.restore();
      G.ctx.fillStyle = accent;
      G.ctx.font = 'bold 15px system-ui, sans-serif';
      G.ctx.fillText(`[${i + 1}]`, x + cw / 2, y + 66);
      G.ctx.fillStyle = COLORS.text;
      G.ctx.font = 'bold 19px system-ui, sans-serif';
      G.ctx.fillText(opt.name, x + cw / 2, y + 90);
      G.ctx.fillStyle = COLORS.dim;
      G.ctx.font = '13px system-ui, sans-serif';
      G.ctx.fillText(opt.desc, x + cw / 2, y + 112);
    });
    G.ctx.fillStyle = COLORS.dim;
    G.ctx.font = '14px system-ui, sans-serif';
    G.ctx.fillText('Click a card or press 1 / 2 / 3', W / 2, H / 2 + 74);
    const build = formatBuildTags();
    if (build.length > 0) {
      G.ctx.fillStyle = COLORS.gold;
      G.ctx.font = 'bold 13px system-ui, sans-serif';
      G.ctx.fillText(`BUILD  ${build.join(' · ')}`, W / 2, H / 2 + 100);
    }
  }

}

export function drawTitle(t) {
  // Real attract mode: the live simulation runs dimmed behind the wordmark.
  drawWorld(t);
  // Center band protects the text; the wings stay bright with the fight.
  const band = G.ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, 'rgba(3,4,14,0.18)');
  band.addColorStop(0.23, 'rgba(3,4,14,0.62)');
  band.addColorStop(0.5, 'rgba(3,4,14,0.78)');
  band.addColorStop(0.77, 'rgba(3,4,14,0.62)');
  band.addColorStop(1, 'rgba(3,4,14,0.18)');
  G.ctx.fillStyle = band;
  G.ctx.fillRect(0, 0, W, H);
  drawGlow(W / 2 - 150, 190, 170, COLORS.player, 0.20);
  drawGlow(W / 2 + 150, 190, 170, '#ff9d4d', 0.20);
  drawTitleAnvil(t);
  drawCornerBrackets();
  G.ctx.textAlign = 'center';
  // Two-tone wordmark: cyan PULSE, molten FORGE, centered by measured width.
  G.ctx.font = 'bold 74px system-ui, sans-serif';
  const wPulse = G.ctx.measureText('PULSE').width;
  const wForge = G.ctx.measureText('FORGE').width;
  const x0 = W / 2 - (wPulse + wForge) / 2;
  G.ctx.textAlign = 'left';
  G.ctx.fillStyle = COLORS.player;
  G.ctx.shadowColor = COLORS.player;
  G.ctx.shadowBlur = 26;
  G.ctx.fillText('PULSE', x0, 210);
  const fg = G.ctx.createLinearGradient(x0 + wPulse, 0, x0 + wPulse + wForge, 0);
  fg.addColorStop(0, '#ff9d4d');
  fg.addColorStop(0.6, '#ffd24d');
  fg.addColorStop(1, '#ffffff');
  G.ctx.fillStyle = fg;
  G.ctx.shadowColor = '#ff9d4d';
  G.ctx.fillText('FORGE', x0 + wPulse, 210);
  G.ctx.shadowBlur = 0;
  G.ctx.textAlign = 'center';
  // Molten seam under the wordmark.
  const seam = G.ctx.createLinearGradient(x0, 0, x0 + wPulse + wForge, 0);
  seam.addColorStop(0, COLORS.player);
  seam.addColorStop(1, '#ff9d4d');
  G.ctx.fillStyle = seam;
  G.ctx.fillRect(x0, 226, wPulse + wForge, 5);
  G.ctx.fillStyle = '#c2c9f0';
  G.ctx.font = '17px system-ui, sans-serif';
  G.ctx.fillText('Chain kills. Graze the fire. Break the Warden.', W / 2, 258);

  G.ctx.fillStyle = 'rgba(159,216,255,0.85)';
  G.ctx.font = 'bold 15px system-ui, sans-serif';
  G.ctx.fillText('COMBO x8 · GRAZE · OVERCLOCK · WARDEN EVERY 5TH WAVE', W / 2, 408);
  // Keycap control bar along the bottom.
  const caps = [['WASD', 'move'], ['MOUSE', 'aim + fire'], ['SPACE', 'dash'], ['E', 'nova bomb'], ['1·2·3', 'overclock']];
  G.ctx.font = 'bold 12px system-ui, sans-serif';
  const widths = caps.map(([k]) => G.ctx.measureText(k).width + 18);
  const totalW = widths.reduce((a, b) => a + b, 0) + (caps.length - 1) * 54;
  let cx = W / 2 - totalW / 2;
  caps.forEach(([k, label], i) => {
    G.ctx.fillStyle = 'rgba(20,26,64,0.9)';
    G.ctx.strokeStyle = 'rgba(139,147,201,0.7)';
    G.ctx.lineWidth = 1.5;
    G.ctx.beginPath();
    G.ctx.roundRect(cx, 452, widths[i], 26, 6);
    G.ctx.fill(); G.ctx.stroke();
    G.ctx.fillStyle = COLORS.text;
    G.ctx.fillText(k, cx + widths[i] / 2, 469);
    G.ctx.fillStyle = COLORS.dim;
    G.ctx.font = '11px system-ui, sans-serif';
    G.ctx.fillText(label, cx + widths[i] / 2, 492);
    G.ctx.font = 'bold 12px system-ui, sans-serif';
    cx += widths[i] + 54;
  });

  G.ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 3.2);
  G.ctx.fillStyle = COLORS.gold;
  G.ctx.font = 'bold 22px system-ui, sans-serif';
  const cta = G.ctx.createLinearGradient(W / 2 - 190, 512, W / 2 + 190, 552);
  cta.addColorStop(0, 'rgba(255,180,60,0.22)');
  cta.addColorStop(1, 'rgba(255,217,77,0.08)');
  G.ctx.fillStyle = cta;
  G.ctx.beginPath();
  G.ctx.roundRect(W / 2 - 190, 512, 380, 40, 10);
  G.ctx.fill();
  G.ctx.strokeStyle = 'rgba(255,217,77,0.35)';
  G.ctx.lineWidth = 3;
  G.ctx.stroke();
  G.ctx.strokeStyle = 'rgba(255,217,77,0.75)';
  G.ctx.lineWidth = 1.2;
  G.ctx.stroke();
  G.ctx.fillStyle = COLORS.gold;
  G.ctx.fillText('PRESS ENTER OR CLICK TO START', W / 2, 540);
  G.ctx.globalAlpha = 1;
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = '14px system-ui, sans-serif';
  G.ctx.fillText(`HI-SCORE ${String(G.hiScore).padStart(6, '0')}`, W / 2, 580);
  G.ctx.textAlign = 'right';
  G.ctx.fillStyle = COLORS.gold;
  G.ctx.font = 'bold 12px system-ui, sans-serif';
  G.ctx.fillText('CREDIT 01', W - 20, 34);
}

export function drawGameOver(t) {
  drawWorld(t);
  G.ctx.fillStyle = 'rgba(4,5,16,0.68)';
  G.ctx.fillRect(0, 0, W, H);
  G.ctx.textAlign = 'center';
  // Small anvil mark ties the final screen to the arena brand.
  G.ctx.save();
  G.ctx.translate(W / 2, 128);
  G.ctx.scale(0.42, 0.42);
  G.ctx.fillStyle = '#ff9d4d';
  anvilPath();
  G.ctx.fill();
  G.ctx.restore();
  G.ctx.fillStyle = '#ff4d6d';
  G.ctx.font = 'bold 58px system-ui, sans-serif';
  G.ctx.shadowColor = '#ff4d6d';
  G.ctx.shadowBlur = 20;
  G.ctx.fillText('GAME OVER', W / 2, 210);
  G.ctx.shadowBlur = 0;
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.font = 'bold 13px system-ui, sans-serif';
  G.ctx.fillText('FINAL SCORE', W / 2, 262);
  G.ctx.fillStyle = COLORS.text;
  G.ctx.font = 'bold 52px system-ui, sans-serif';
  G.ctx.fillText(String(G.score).padStart(6, '0'), W / 2, 314);
  const acc = G.shotsFired > 0 ? Math.round((G.shotsHit / G.shotsFired) * 100) : 0;
  G.ctx.font = '16px system-ui, sans-serif';
  G.ctx.fillStyle = COLORS.dim;
  G.ctx.fillText(`WAVE ${G.wave}   ·   KILLS ${G.kills}   ·   GRAZES ${G.grazes}   ·   ACCURACY ${acc}%`, W / 2, 352);
  if (G.score >= G.hiScore && G.score > 0) {
    G.ctx.fillStyle = COLORS.gold;
    G.ctx.font = 'bold 18px system-ui, sans-serif';
    G.ctx.fillText('NEW HI-SCORE!', W / 2, 386);
  }
  if (Math.floor(t * 1.6) % 2 === 0) {
    G.ctx.fillStyle = COLORS.gold;
    G.ctx.font = 'bold 20px system-ui, sans-serif';
    G.ctx.fillText('PRESS ENTER OR CLICK TO PLAY AGAIN', W / 2, 470);
  }
}
