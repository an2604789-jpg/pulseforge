// Wave composition, foundry sector switching, and spawn queue construction.
import { WAVE, SECTORS, sectorForWave } from './config.js';
import { G, randInt } from './state.js';
import { spawnWaveHazards } from './hazards.js';

export function nextWave() {
  G.wave++;
  const nextSec = sectorForWave(G.wave);
  if (G.wave > 1) {
    G.prevSectorId = G.sectorId;
    G.sectorId = nextSec;
    G.gateT = G.gateMax;
    G.decals = [];
    G.audio.gateShift?.();
  } else {
    G.sectorId = nextSec;
    G.prevSectorId = nextSec;
    G.gateT = 0;
  }
  const sec = SECTORS[G.sectorId];
  G.waveState = 'banner';
  G.bannerTimer = 1.65;
  G.spawnQueue = [];
  if (G.wave % WAVE.bossEvery === 0) {
    G.banner = `WAVE ${G.wave} · ${sec.name}`;
    G.spawnQueue.push('boss');
    G.audio.bossAlarm();
  } else {
    G.banner = `WAVE ${G.wave} · ${sec.name}`;
    let budget = WAVE.baseBudget + WAVE.budgetPerWave * (G.wave - 1);
    const pool = Object.keys(WAVE.costs).filter((t) => WAVE.unlock[t] <= G.wave);
    while (budget >= 1) {
      const affordable = pool.filter((t) => WAVE.costs[t] <= budget);
      if (affordable.length === 0) break;
      const t = affordable[randInt(0, affordable.length - 1)];
      G.spawnQueue.push(t);
      budget -= WAVE.costs[t];
    }
    // Shuffle so tanky types do not always arrive last.
    for (let i = G.spawnQueue.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [G.spawnQueue[i], G.spawnQueue[j]] = [G.spawnQueue[j], G.spawnQueue[i]];
    }
  }
  spawnWaveHazards(G.wave);
  G.spawnTimer = 0.4;
}
