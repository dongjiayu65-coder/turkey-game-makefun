// Director module: the 0-90 second show. It fires the timeline events
// (net unlock, Biscuit, Grandma, nightfall, the second Fred, the finale),
// paces everybody's attacks through one queue so the screen never becomes
// unfair, and keeps corn, gold corn and power-ups flowing.

import { CFG } from './config.js';
import { STR } from './strings.js';
import { laneHazard } from './hazards.js';
import { createFred, createGertie, createBiscuit, createChef, startAttack } from './enemies.js';

export function createDirector() {
  return {
    lastTelegraphAt: -10,
    fired: new Set(),
    cornT: 0,
    goldNextAt: CFG.GOLD_CORN_INTERVAL,
    powerNextAt: CFG.POWERUP_INTERVAL,
    tractorNextAt: -1, // set when the first tractor event fires
  };
}

function attackIntervalAt(time) {
  let interval = CFG.ATTACK_PHASES[0][1];
  for (const [start, value] of CFG.ATTACK_PHASES) {
    if (time >= start) interval = value;
  }
  return interval;
}

function fire(world, d, id, fn) {
  if (d.fired.has(id)) return;
  d.fired.add(id);
  world.events.push({ t: world.time, id });
  fn();
}

export function updateDirector(world, dt) {
  const d = world.director;
  const t = world.time;
  const fx = world.fx;

  // --- the timeline ---------------------------------------------------------
  if (t >= CFG.T_NET_UNLOCK) {
    fire(world, d, 'net-unlock', () => {});
  }
  if (t >= CFG.T_DOG) {
    fire(world, d, 'dog', () => {
      world.enemies.push(createBiscuit(world));
      fx.sfx('bark');
    });
  }
  if (t >= CFG.T_GERTIE) {
    fire(world, d, 'gertie', () => {
      world.enemies.push(createGertie(world));
      fx.banner(STR.BANNER_GERTIE);
    });
  }
  if (t >= CFG.T_TRACTOR) {
    fire(world, d, 'night', () => {
      world.night = true;
      fx.banner(STR.BANNER_NIGHT);
    });
    fire(world, d, 'tractor-first', () => {
      scheduleTractor(world, d);
      d.tractorNextAt = t + CFG.TRACTOR_INTERVAL;
    });
  }
  if (t >= CFG.T_FRED_JR) {
    fire(world, d, 'fredjr', () => {
      world.enemies.push(createFred(world, true));
      fx.banner(STR.BANNER_DINNER_30);
    });
  }
  if (t >= CFG.T_FINALE) {
    fire(world, d, 'finale', () => {
      world.beginFinale();
      world.enemies.push(createChef(world));
      fx.banner(STR.BANNER_FINALE);
    });
  }
  if (t >= CFG.T_GATE_START) {
    fire(world, d, 'gate', () => {
      fx.banner(STR.BANNER_GATE);
    });
  }
  if (t >= CFG.T_GATE_OPEN) {
    fire(world, d, 'gate-open', () => {});
  }

  // Recurring tractors.
  if (d.tractorNextAt > 0 && t >= d.tractorNextAt) {
    scheduleTractor(world, d);
    d.tractorNextAt = t + (t >= CFG.T_FRED_JR ? CFG.TRACTOR_INTERVAL_LATE : CFG.TRACTOR_INTERVAL);
  }

  // --- attack pacing ----------------------------------------------------------
  // One queue for everybody: an enemy may only start a telegraph when the
  // phase interval has elapsed since the last one — or immediately when the
  // yard has been quiet for too long (no dead air, no pile-ups).
  const sinceLast = t - d.lastTelegraphAt;
  const interval = attackIntervalAt(t);
  if (sinceLast >= interval || sinceLast > CFG.FORCE_ATTACK_GAP) {
    const candidates = [];
    for (const e of world.enemies) {
      if (e.state === 'chase' && !e.passive) candidates.push(e);
    }
    if (candidates.length > 0) {
      // Round-robin fairness: try them in a random order until one bites.
      const order = candidates.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(world.rng() * (i + 1));
        const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }
      for (const e of order) {
        if (startAttack(world, e)) break;
      }
    }
  }

  // --- pickups ------------------------------------------------------------------
  d.cornT -= dt;
  if (d.cornT <= 0) {
    d.cornT = CFG.CORN_RESPAWN;
    if (world.props.corns.length < CFG.CORN_MAX) {
      world.props.spawnCorn(world, false);
    }
  }
  if (t >= d.goldNextAt) {
    d.goldNextAt += CFG.GOLD_CORN_INTERVAL;
    world.props.spawnCorn(world, true);
  }
  if (t >= d.powerNextAt) {
    d.powerNextAt += CFG.POWERUP_INTERVAL;
    world.props.spawnPowerup(world);
  }
}

function scheduleTractor(world, d) {
  // A lane through (or near) the turkey's current row or column.
  const t = world.turkey;
  const horizontal = world.rng() < 0.62;
  const fromLeft = world.rng() < 0.5;
  let lane;
  if (horizontal) {
    const center = Math.max(210, Math.min(CFG.CANVAS_H - 90, t.y + (world.rng() * 130 - 65)));
    lane = laneHazard(true, center, fromLeft, CFG.TRACTOR_TELEGRAPH);
  } else {
    const center = Math.max(90, Math.min(CFG.CANVAS_W - 90, t.x + (world.rng() * 130 - 65)));
    lane = laneHazard(false, center, fromLeft, CFG.TRACTOR_TELEGRAPH);
  }
  // Lanes bypass the telegraph cap (they are slow and wide) but never the
  // escape-route rule.
  if (!world.hazardsModule.hasEscape(world, lane)) return;
  world.hazards.push(lane);
  world.events.push({ t: world.time, id: 'tractor' });
  d.lastTelegraphAt = world.time;
  world.fx.banner(STR.BANNER_TRACTOR);
  world.fx.sfx('horn');
}
