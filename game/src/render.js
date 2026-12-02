// Top-level frame compositor: world layers, camera trauma shake, and screen overlays.
import { W, H } from './config.js';
import { G } from './state.js';
import { drawFoundryArena, drawArenaHazards, drawTelegraphsAndBeams, drawCombatEffects } from './arena-fx.js';
import { drawPlayerShip, drawEnemies, drawProjectilesAndPickups } from './sprites.js';
import { drawBattleHUD } from './hud.js';
import { drawOverclockOverlay, drawTitleScreen, drawGameOverScreen } from './hud-screens.js';

export function drawWorld(time) {
  const ctx = G.ctx;
  if (!ctx) return;

  ctx.save();
  ctx.shadowBlur = 0;

  if (G.state === 'playing' && G.shake > 0.2) {
    const ox = Math.sin(time * 73.1) * G.shake;
    const oy = Math.cos(time * 61.7) * G.shake;
    ctx.translate(ox, oy);
  }

  drawFoundryArena(ctx, time);
  drawArenaHazards(ctx, time);
  drawProjectilesAndPickups(ctx, time);
  drawEnemies(ctx, time);
  drawPlayerShip(ctx, time);
  drawTelegraphsAndBeams(ctx, time);
  drawCombatEffects(ctx, time);
  ctx.restore();
}

export function render(time) {
  const ctx = G.ctx;
  if (!ctx) return;
  ctx.shadowBlur = 0;

  drawWorld(time);

  if (G.state === 'title') {
    drawTitleScreen(ctx, time);
    return;
  }

  if (G.state === 'gameover') {
    drawGameOverScreen(ctx, time);
    return;
  }

  drawBattleHUD(ctx, time);

  if (G.waveState === 'choice' && G.state === 'playing') {
    drawOverclockOverlay(ctx, time);
  } else if (G.state === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(6,5,13,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 14);
    ctx.fillStyle = '#aeb6dc';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('PRESS P OR CLICK TO RESUME  ·  R TO RESTART', W / 2, H / 2 + 24);
    ctx.restore();
  }
}
