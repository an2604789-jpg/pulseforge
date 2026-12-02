// Enemy spawning and per-type AI, including the three-phase Warden.
import { W, PLAYER, ENEMIES, ENEMY_NAMES, WAVE, BOSS_ATTACKS, ELITE, ARENA, ARENA_B, waveScaling } from './config.js';
import { G, rand, randInt, clamp, dist2, rng, flash } from './state.js';
import { burst, ring, capEffects } from './effects.js';
import { damageEnemy, hurtPlayer } from './combat.js';

export function spawnEnemy(type) {
  const def = ENEMIES[type];
  const scale = waveScaling(G.wave);
  // Spawn on a ring just inside the arena edges, away from the player.
  let x = 0, y = 0;
  for (let tries = 0; tries < 12; tries++) {
    const edge = randInt(0, 3);
    if (edge === 0) { x = rand(40, W - 40); y = ARENA.y + 18; }
    else if (edge === 1) { x = rand(40, W - 40); y = ARENA_B - 18; }
    else if (edge === 2) { x = ARENA.x + 34; y = rand(ARENA.y + 30, ARENA_B - 30); }
    else { x = ARENA.x + ARENA.w - 34; y = rand(ARENA.y + 30, ARENA_B - 30); }
    if (dist2(x, y, G.player.x, G.player.y) > 200 * 200) break;
  }
  const elite = type !== 'boss' && type !== 'mini' && G.wave >= ELITE.fromWave && rng() < ELITE.chance;
  const e = {
    type, x, y, vx: 0, vy: 0, elite,
    hp: Math.round(def.hp * (type === 'boss' ? 1 + (G.wave / WAVE.bossEvery - 1) * 0.55 : scale.hpMul) * (elite ? ELITE.hpMul : 1)),
    maxHp: 0, radius: def.radius * (elite ? ELITE.scale : 1), angle: rand(0, Math.PI * 2),
    spin: rand(-1.6, 1.6), t: rand(0, 10), fireCd: rand(1.2, 2.4),
    slamCd: BOSS_ATTACKS.slamInitCd, beamCd: BOSS_ATTACKS.sweepInitCd,
    phase: 0, phaseT: 0, flash: 0, seed: rand(0, 100),
    spawnT: type === 'boss' ? 0.8 : 0.45, spawnMax: type === 'boss' ? 0.8 : 0.45, mode: 'chase', modeT: 0, dashA: 0,
  };
  e.maxHp = e.hp;
  G.enemies.push(e);
  burst(x, y, def.color, 10, 130, 0.35, 2.2);
  if (type === 'boss') G.bossRef = e;
  return e;
}


export function updateEnemy(e, dt) {
  const def = ENEMIES[e.type];
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);
  e.angle += e.spin * dt;
  if (e.spawnT > 0) { e.spawnT -= dt; return; } // telegraphed spawn-in: harmless until active
  const dx = G.player.x - e.x, dy = G.player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  let ax = 0, ay = 0;

  const scale = waveScaling(G.wave);
  const dmg = Math.round(10 * scale.dmgMul);
  if (e.type === 'chaser' || e.type === 'splitter') {
    ax = ux * def.speed; ay = uy * def.speed;
  } else if (e.type === 'mini') { // jittery swarmlet
    const sway = Math.sin(e.t * 7 + e.seed) * 0.35;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'tank') { // slow anchor with periodic lunges
    const lunge = Math.sin(e.t * 0.9 + e.seed) > 0.72 ? 2.1 : 1;
    ax = ux * def.speed * lunge; ay = uy * def.speed * lunge;
  } else if (e.type === 'dart') {
    const sway = Math.sin(e.t * 5 + e.seed) * 0.55;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'weaver') {
    const sway = Math.sin(e.t * 3.1 + e.seed) * 0.95;
    ax = (ux - uy * sway) * def.speed; ay = (uy + ux * sway) * def.speed;
  } else if (e.type === 'lancer') {
    // Approach, lock a telegraphed line, then dash through it.
    e.modeT -= dt;
    if (e.mode === 'chase') {
      ax = ux * def.speed; ay = uy * def.speed;
      if (d < 330) { e.mode = 'windup'; e.modeT = 0.55; e.dashA = Math.atan2(dy, dx); }
    } else if (e.mode === 'windup') {
      ax = 0; ay = 0;
      if (e.modeT <= 0) { e.mode = 'dash'; e.modeT = 0.32; G.audio.dash(); }
    } else if (e.mode === 'dash') {
      ax = Math.cos(e.dashA) * 640; ay = Math.sin(e.dashA) * 640;
      if (e.modeT <= 0) { e.mode = 'recover'; e.modeT = 0.7; }
    } else if (e.modeT <= 0) e.mode = 'chase';
  } else if (e.type === 'shooter') {
    const want = 250;
    const radial = d > want + 30 ? 1 : d < want - 30 ? -0.7 : 0;
    const orbit = Math.sin(e.seed) > 0 ? 1 : -1;
    ax = (ux * radial - uy * orbit * 0.55) * def.speed;
    ay = (uy * radial + ux * orbit * 0.55) * def.speed;
    e.fireCd -= dt * scale.fireRateMul;
    if (e.fireCd <= 0 && !G.player.dead) {
      e.fireCd = rand(1.7, 2.6);
      const lead = 0.35;
      const tx = G.player.x + G.player.vx * lead, ty = G.player.y + G.player.vy * lead;
      const a = Math.atan2(ty - e.y, tx - e.x);
      const sp = 230 * scale.bulletSpeedMul;
      G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4, grazed: false, dmg, source: 'RIVET TURRET BOLT' });
      G.audio.enemyShoot();
    }
  } else if (e.type === 'boss') {
    e.phaseT += dt;
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.66 ? 0 : frac > 0.33 ? 1 : 2;
    if (phase !== e.phase) { e.phase = phase; e.phaseT = 0; ring(e.x, e.y, def.color, 160, 0.5); flash('WARDEN ENRAGED'); }
    const hoverY = 195;
    ax = Math.sin(e.t * 0.6) * def.speed * 1.6;
    ay = (hoverY - e.y) * 1.4 + (phase === 2 ? Math.sin(e.t * 1.7) * 40 : 0);
    e.fireCd -= dt * scale.fireRateMul;
    if (e.fireCd <= 0 && !G.player.dead) {
      e.fireCd = phase === 2 ? 1.15 : 1.6;
      const baseA = Math.atan2(dy, dx);
      if (phase === 0) { // even radial ring
        const sp = 165 * scale.bulletSpeedMul;
        for (let i = 0; i < 10; i++) {
          const a = baseA + (i / 10) * Math.PI * 2;
          G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 5, grazed: false, dmg, source: 'WARDEN RADIAL BOLT' });
        }
      } else if (phase === 1) { // rotating spiral
        const sp = 150 * scale.bulletSpeedMul;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + e.phaseT * 2.2;
          G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 5, grazed: false, dmg, source: 'WARDEN SPIRAL ORB' });
        }
      } else { // heavy slow ring plus fast aimed needles
        const heavySp = 140 * scale.bulletSpeedMul;
        const needleSp = 260 * scale.bulletSpeedMul;
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 - e.phaseT * 1.4;
          G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * heavySp, vy: Math.sin(a) * heavySp, life: 5, grazed: false, kind: 'heavy', dmg: Math.round(12 * scale.dmgMul), source: 'WARDEN HEAVY RING' });
        }
        for (let i = -1; i <= 1; i++) {
          const a = baseA + i * 0.16;
          G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * needleSp, vy: Math.sin(a) * needleSp, life: 4, grazed: false, kind: 'needle', dmg: Math.round(11 * scale.dmgMul), source: 'WARDEN NEEDLE SALVO' });
        }
      }
      G.audio.enemyShoot();
    }
    if (phase >= 1) { // Telegraphed hammer slam ring
      e.slamCd -= dt * (0.9 + 0.1 * scale.fireRateMul);
      if (e.slamCd <= 0 && !G.player.dead && G.slams.length < 3) {
        e.slamCd = BOSS_ATTACKS.slamCooldown;
        G.slams.push({
          x: clamp(G.player.x, ARENA.x + 60, ARENA.x + ARENA.w - 60),
          y: clamp(G.player.y, ARENA.y + 60, ARENA_B - 60),
          r: BOSS_ATTACKS.slamRadius,
          warnT: BOSS_ATTACKS.slamWarn,
          maxWarn: BOSS_ATTACKS.slamWarn,
          blastT: BOSS_ATTACKS.slamBlast,
          maxBlast: BOSS_ATTACKS.slamBlast,
          done: false,
        });
        capEffects();
        flash('HAMMER SLAM');
      }
    }
    if (phase === 2) { // Phase-3 telegraphed lava sweep beam
      e.beamCd -= dt * (0.9 + 0.1 * scale.fireRateMul);
      if (e.beamCd <= 0 && !G.player.dead && !G.beams.some((b) => b.owner === 'boss')) {
        e.beamCd = BOSS_ATTACKS.sweepCooldown;
        G.beams.push({
          owner: 'boss',
          x: e.x,
          y: e.y,
          angle: Math.atan2(dy, dx) - 0.55,
          sweepRate: BOSS_ATTACKS.sweepRate,
          len: BOSS_ATTACKS.sweepLen,
          width: BOSS_ATTACKS.sweepWidth,
          warnT: BOSS_ATTACKS.sweepWarn,
          maxWarn: BOSS_ATTACKS.sweepWarn,
          life: BOSS_ATTACKS.sweepLife,
          max: BOSS_ATTACKS.sweepLife,
          color: '#ff3b5c',
          hitTick: 0,
        });
        capEffects();
        flash('LAVA SWEEP');
      }
    }
    e.summonT = (e.summonT ?? 6) - dt;
    if (phase >= 1 && e.summonT <= 0 && G.enemies.length < 10) {
      e.summonT = 6;
      spawnEnemy('chaser'); spawnEnemy('dart');
    }
  }

  // Soft separation so swarms do not stack into one blob.
  for (const o of G.enemies) {
    if (o === e || o.dead) continue;
    const dd = dist2(e.x, e.y, o.x, o.y);
    const min = (e.radius + o.radius + 4) ** 2;
    if (dd > 0.01 && dd < min) {
      ax += ((e.x - o.x) / Math.sqrt(dd)) * 220;
      ay += ((e.y - o.y) / Math.sqrt(dd)) * 220;
    }
  }

  e.vx += (ax - e.vx) * Math.min(1, dt * 3.2);
  e.vy += (ay - e.vy) * Math.min(1, dt * 3.2);
  e.x = clamp(e.x + e.vx * dt, ARENA.x + 10, ARENA.x + ARENA.w - 10);
  e.y = clamp(e.y + e.vy * dt, ARENA.y + 10, ARENA_B - 10);

  if (!G.player.dead && dist2(e.x, e.y, G.player.x, G.player.y) < (e.radius + PLAYER.radius) ** 2) {
    hurtPlayer(Math.round(def.damage * scale.dmgMul), ENEMY_NAMES[e.type] ?? 'ENEMY IMPACT', e.x, e.y, 'enemy');
    damageEnemy(e, e.type === 'boss' || e.type === 'tank' ? 3 : 999);
  }
}
