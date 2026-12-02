// Forge mech chassis definitions, pilot selection and active skills.
import { PLAYER } from './config.js';
import { G, dist2, flash } from './state.js';
import { damageEnemy } from './combat.js';
import { burst, ring, capEffects } from './effects.js';
import { damageBarrel } from './hazards.js';

export const PILOTS = {
  spark: {
    id: 'spark',
    name: 'SPARK',
    role: 'ARC STRIKER',
    color: '#5df2ff',
    accent: '#aef7ff',
    coreColor: '#ffd24d',
    speedMul: 1.12,
    hpBonus: -10,
    dashCdMul: 0.80,
    damageMul: 0.95,
    startShield: false,
    skillId: 'arcSurge',
    skillName: 'ARC SURGE',
    skillDesc: 'Chain lightning + bullet purge',
    skillCd: 7.5,
  },
  anvil: {
    id: 'anvil',
    name: 'ANVIL',
    role: 'SLAG BASTION',
    color: '#ff9d4d',
    accent: '#ffd24d',
    coreColor: '#ffffff',
    speedMul: 0.94,
    hpBonus: 30,
    dashCdMul: 1.05,
    damageMul: 1.0,
    startShield: true,
    skillId: 'slagNova',
    skillName: 'SLAG NOVA',
    skillDesc: 'Molten shockwave + knockback',
    skillCd: 8.5,
  },
  ember: {
    id: 'ember',
    name: 'EMBER',
    role: 'FORGE CANNON',
    color: '#ff5d8f',
    accent: '#ff9d4d',
    coreColor: '#fff0a8',
    speedMul: 1.0,
    hpBonus: 0,
    dashCdMul: 1.0,
    damageMul: 1.18,
    startShield: false,
    skillId: 'forgeBeam',
    skillName: 'FORGE BEAM',
    skillDesc: 'Piercing molten rail beam',
    skillCd: 8.0,
  },
};

export const PILOT_ORDER = ['spark', 'anvil', 'ember'];

export function getPilot(id = G.pilotId) {
  return PILOTS[id] ?? PILOTS.spark;
}

export function selectPilot(id) {
  const pilot = PILOTS[id];
  if (!pilot) return;
  G.pilotId = id;
  if (G.state === 'title' && G.player) {
    const maxHp = Math.max(40, PLAYER.maxHp + pilot.hpBonus + (G.runStats?.maxHpBonus ?? 0));
    G.player.maxHp = maxHp;
    G.player.hp = maxHp;
    G.player.shield = pilot.startShield;
    G.player.dashCdMax = PLAYER.dashCooldown * pilot.dashCdMul;
    G.player.skillCdMax = pilot.skillCd * (G.runStats?.skillCdMul ?? 1);
    if (G.runStats) {
      G.runStats.damageMul = pilot.damageMul;
      G.runStats.speedMul = pilot.speedMul;
      G.runStats.dashCdMul = pilot.dashCdMul;
    }
    G.audio?.uiClick?.();
  }
}

export function usePilotSkill() {
  if (G.player.dead || G.player.skillCd > 0) return;
  const pilot = getPilot(G.pilotId);
  const tier = G.runStats?.skillTier ?? 0;
  const dmgMul = G.runStats?.damageMul ?? 1;
  G.trainSkill = true;
  G.player.skillCdMax = pilot.skillCd * (G.runStats?.skillCdMul ?? 1);
  G.player.skillCd = G.player.skillCdMax;

  if (pilot.skillId === 'arcSurge') {
    const maxTargets = 6 + tier * 2;
    const range = 280 + tier * 35;
    const range2 = range * range;
    const candidates = G.enemies.filter(
      (e) => !e.dead && e.spawnT <= 0 && dist2(G.player.x, G.player.y, e.x, e.y) <= range2
    );
    let ax = G.player.x;
    let ay = G.player.y;
    const hit = new Set();
    const arcDmg = (8 + tier * 3) * dmgMul;
    for (let step = 0; step < maxTargets; step++) {
      let best = null;
      let bd = Infinity;
      for (const e of candidates) {
        if (hit.has(e)) continue;
        const d = dist2(ax, ay, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      hit.add(best);
      G.arcs.push({ x1: ax, y1: ay, x2: best.x, y2: best.y, life: 0.36, max: 0.36, thick: true, color: '#5df2ff' });
      damageEnemy(best, arcDmg);
      burst(best.x, best.y, '#5df2ff', 6, 180, 0.28, 2.0);
      ax = best.x;
      ay = best.y;
    }
    for (const br of G.barrels) {
      if (!br.dead && dist2(G.player.x, G.player.y, br.x, br.y) <= range2) damageBarrel(br, 2);
    }
    const purge2 = (145 + tier * 15) ** 2;
    G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > purge2);
    ring(G.player.x, G.player.y, '#5df2ff', 150 + tier * 20, 0.36);
    burst(G.player.x, G.player.y, '#5df2ff', 22, 300, 0.45, 2.5);
    (G.audio.skillArc ? G.audio.skillArc() : G.audio.bomb());
    flash('ARC SURGE');
  } else if (pilot.skillId === 'slagNova') {
    const rad = 220 + tier * 30;
    const rad2 = rad * rad;
    const novaDmg = (10 + tier * 4) * dmgMul;
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const dx = e.x - G.player.x;
      const dy = e.y - G.player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= rad2) {
        if (e.type !== 'boss') {
          const d = Math.sqrt(d2) || 1;
          e.vx += (dx / d) * 290;
          e.vy += (dy / d) * 290;
        }
        damageEnemy(e, novaDmg);
      }
    }
    for (const br of G.barrels) {
      if (!br.dead && dist2(G.player.x, G.player.y, br.x, br.y) <= rad2) damageBarrel(br, 4);
    }
    G.ebullets = G.ebullets.filter((b) => dist2(b.x, b.y, G.player.x, G.player.y) > rad2);
    G.player.invuln = Math.max(G.player.invuln, 0.5);
    G.warps.push({ x: G.player.x, y: G.player.y, t: 0, amp: 36 });
    ring(G.player.x, G.player.y, '#ff9d4d', rad, 0.45);
    ring(G.player.x, G.player.y, '#ffd24d', rad * 0.65, 0.32);
    burst(G.player.x, G.player.y, '#ff9d4d', 36, 380, 0.55, 3);
    G.shake = Math.min(16, G.shake + 9);
    (G.audio.skillNova ? G.audio.skillNova() : G.audio.bomb());
    flash('SLAG NOVA');
  } else {
    G.beams.push({
      owner: 'player',
      x: G.player.x,
      y: G.player.y,
      angle: G.player.angle,
      len: 680,
      width: 28 + tier * 6,
      life: 0.48,
      max: 0.48,
      color: '#ff9d4d',
      hitTick: 0,
      warnT: 0,
      maxWarn: 0,
    });
    const mx = G.player.x + Math.cos(G.player.angle) * 20;
    const my = G.player.y + Math.sin(G.player.angle) * 20;
    burst(mx, my, '#ffd24d', 14, 240, 0.35, 2.4);
    G.shake = Math.min(14, G.shake + 6);
    (G.audio.skillBeam ? G.audio.skillBeam() : G.audio.bomb());
    flash('FORGE BEAM');
  }
  capEffects();
}
