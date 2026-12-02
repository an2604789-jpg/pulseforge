// Top-level frame compositor: world layers, camera trauma shake, sector shutter transition, and overlays.
import { W, H } from './config.js';
import { G } from './state.js';
import { drawFoundryArena, drawArenaHazards, drawTelegraphsAndBeams, drawCombatEffects, drawSectorTransition } from './arena-fx.js';
import { drawPlayerShip, drawEnemies, drawProjectilesAndPickups } from './sprites.js';
import { drawBattleHUD } from './hud.js';
import { drawOverclockOverlay, drawTitleScreen, drawGameOverScreen, drawVictoryScreen } from './hud-screens.js';

export function drawWorld(time) {
  const ctx = G.ctx;
  if (!ctx) return;

  ctx.save();
  ctx.shadowBlur = 0;

  if (G.state === 'playing' && G.shake > 0.2) {
    ctx.translate(Math.sin(time * 73.1) * G.shake, Math.cos(time * 61.7) * G.shake);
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

  if (G.state === 'victory') {
    drawVictoryScreen(ctx, time);
    return;
  }

  drawBattleHUD(ctx, time);

  if (G.waveState === 'choice' && G.state === 'playing') {
    drawOverclockOverlay(ctx, time);
  }
  drawSectorTransition(ctx, time);
  if (G.state === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,5,13,0.74)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 44px 'Impact', 'Arial Black', system-ui, sans-serif";
    ctx.fillText('PAUSED', W * 0.5, H * 0.5 - 12);
    ctx.fillStyle = '#ffd94d';
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText('PRESS P OR CLICK TO RESUME  ·  R TO RESTART', W * 0.5, H * 0.5 + 24);
    ctx.restore();
  }
}
