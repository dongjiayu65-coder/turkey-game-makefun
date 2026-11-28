// Enemies module: Farmer Fred (fork pokes and net dives), Fred Jr., Grandma
// Gertie (rolling-pin spin), Biscuit the corgi (pounces), the brake-less
// tractor, the runaway parked tractor, and Chef Pierre (finale pan rain).
//
// One rule shapes everything here: an enemy's body never hurts the turkey.
// Only telegraphed hazard zones do. Enemies ask the hazards module to land
// their attacks, and the Director decides who may start one, and when.

import { CFG } from './config.js';
import { STR } from './strings.js';
import { clamp, dist, angleTo, angleLerp, randRange, pick } from './utils.js';
import { sectorHazard, circleHazard, trySpawnHazard, judgeTurkey } from './hazards.js';

function baseEnemy(kind, x, y, radius, rng) {
  return {
    kind, x, y, radius,
    vx: 0, vy: 0,
    face: kind === 'fred' || kind === 'fredjr' ? 0 : Math.PI,
    state: 'enter',
    showT: CFG.ENEMY_SHOW_TIME,
    stateT: 0,
    pokeCdT: 0, netCdT: 0, spinCdT: 0, pounceCdT: 0,
    stunT: 0, slipT: 0, slipCdT: 0, slipVx: 0, slipVy: 0,
    blindT: 0, distractedT: 0,
    flyVx: 0, flyVy: 0, flyRot: 0, rot: 0,
    jumpH: 0,
    wanderX: x, wanderY: y, wanderT: 0,
    sayT: randRange(rng, 3, 7),
    lungeFrom: null, lungeTo: null, lungeT: 0,
    pounceFrom: null, pounceTo: null,
    chainNetT: 0, netChained: false,
    panT: 1.2,
    passive: false,
  };
}

export function createFred(world, junior) {
  const e = baseEnemy(junior ? 'fredjr' : 'fred', 96, 320, junior ? 28 : 30, world.rng);
  e.face = 0;
  return e;
}

export function createGertie(world) {
  const e = baseEnemy('gertie', CFG.CANVAS_W - 90, 330, 28, world.rng);
  return e;
}

export function createBiscuit(world) {
  const e = baseEnemy('biscuit', 640, CFG.CANVAS_H - 30, 20, world.rng);
  e.face = -Math.PI / 2;
  return e;
}

export function createChef(world) {
  const e = baseEnemy('chef', 356, 430, 30, world.rng);
  e.passive = true; // the Chef throws on his own clock, not the Director's
  e.showT = 1.0;
  return e;
}

export function stunEnemy(e, dur) {
  if (e.state === 'flying' || e.state === 'gone') return;
  e.state = 'stunned';
  e.stunT = Math.max(e.stunT, dur);
}

export function launchEnemy(world, e, angle, power) {
  if (e.kind === 'tractor' || e.kind === 'runaway' || e.state === 'gone') return;
  e.state = 'flying';
  e.flyVx = Math.cos(angle) * power;
  e.flyVy = Math.sin(angle) * power;
  e.flyRot = (world.rng() < 0.5 ? -1 : 1) * randRange(world.rng, 7, 12);
  e.rot = 0;
  world.fx.sfx('launch');
}

// The Director-driven tractor, spawned when a lane telegraph finishes.
export function spawnTractorForLane(world, lane) {
  const e = baseEnemy('tractor', 0, 0, 46, world.rng);
  e.state = 'chase';
  e.showT = 0;
  e.lane = lane;
  e.judgedTurkey = false;
  e.judgedEnemies = new Set();
  if (lane.horizontal) {
    e.y = lane.center;
    e.x = lane.fromLeft ? -110 : CFG.CANVAS_W + 110;
    e.face = lane.fromLeft ? 0 : Math.PI;
  } else {
    e.x = lane.center;
    e.y = lane.fromLeft ? -110 : CFG.CANVAS_H + 110;
    e.face = lane.fromLeft ? Math.PI / 2 : -Math.PI / 2;
  }
  world.enemies.push(e);
  world.fx.sfx('tractor');
  return e;
}

// The parked tractor, smashed into life: it drives off and flattens things.
export function spawnRunawayTractor(world, x, y, dirSign) {
  const e = baseEnemy('runaway', x, y, 46, world.rng);
  e.state = 'chase';
  e.showT = 0;
  e.dirSign = dirSign;
  e.face = dirSign > 0 ? 0 : Math.PI;
  e.judgedEnemies = new Set();
  world.enemies.push(e);
  return e;
}

export const enemiesApi = { launchEnemy, stunEnemy, spawnTractorForLane, spawnRunawayTractor };

// --- shared behaviour ---------------------------------------------------------

function chaseTarget(world, e) {
  const props = world.props;
  if (props.decoy) return { x: props.decoy.x, y: props.decoy.y };
  if (e.distractedT > 0 && props.chickens.length > 0) {
    let best = null;
    let bd = 1e9;
    for (const c of props.chickens) {
      const d = dist(e.x, e.y, c.x, c.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) return { x: best.x, y: best.y };
  }
  const t = world.turkey;
  const farmerType = e.kind === 'fred' || e.kind === 'fredjr' || e.kind === 'gertie';
  if (farmerType && t.tofuT > 0) {
    // The tofurkey disguise works: farmers wander off, deeply unimpressed.
    e.wanderT -= 1 / 60;
    if (e.wanderT <= 0 || dist(e.x, e.y, e.wanderX, e.wanderY) < 24) {
      e.wanderX = clamp(t.x + randRange(world.rng, -420, 420), 70, CFG.CANVAS_W - 70);
      e.wanderY = clamp(t.y + randRange(world.rng, -300, 300), 160, CFG.CANVAS_H - 70);
      e.wanderT = 2.5;
    }
    return { x: e.wanderX, y: e.wanderY };
  }
  return { x: t.x, y: t.y };
}

function moveToward(e, tx, ty, speed, dt) {
  const d = dist(e.x, e.y, tx, ty);
  if (d < 2) { e.vx = 0; e.vy = 0; return; }
  const wantX = ((tx - e.x) / d) * speed;
  const wantY = ((ty - e.y) / d) * speed;
  e.vx += (wantX - e.vx) * Math.min(1, dt * 8);
  e.vy += (wantY - e.vy) * Math.min(1, dt * 8);
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  if (Math.abs(e.vx) + Math.abs(e.vy) > 4) {
    e.face = angleLerp(e.face, Math.atan2(e.vy, e.vx), Math.min(1, dt * 10));
  }
}

function linesFor(kind) {
  if (kind === 'fred' || kind === 'fredjr') return STR.LINES_FRED;
  if (kind === 'gertie') return STR.LINES_GERTIE;
  if (kind === 'chef') return STR.LINES_CHEF;
  if (kind === 'biscuit') return STR.LINES_DOG;
  return null;
}

// --- attacks (called by the Director) ------------------------------------------

function fredAttack(world, e) {
  const t = world.turkey;
  const d = dist(e.x, e.y, t.x, t.y);
  const canNet = world.time >= CFG.T_NET_UNLOCK && e.netCdT <= 0 && d < CFG.NET_RANGE;
  const canPoke = e.pokeCdT <= 0 && d < CFG.FRED_POKE_RANGE;
  if (canPoke) {
    const h = sectorHazard(e.x, e.y, angleTo(e.x, e.y, t.x, t.y), CFG.FRED_POKE_TELEGRAPH, e);
    h.onResolve = () => {
      if (e.state === 'telegraph') e.state = 'chase';
      e.pokeCdT = CFG.FRED_POKE_COOLDOWN;
    };
    if (trySpawnHazard(world, h)) {
      e.state = 'telegraph';
      e.face = h.dir;
      return true;
    }
    return false;
  }
  if (canNet) {
    const px = clamp(t.x + t.vx * CFG.NET_LEAD_TIME, 60, CFG.CANVAS_W - 60);
    const py = clamp(t.y + t.vy * CFG.NET_LEAD_TIME, 150, CFG.CANVAS_H - 60);
    const h = circleHazard(px, py, CFG.NET_RADIUS, CFG.NET_TELEGRAPH, e, 'net');
    h.onResolve = () => {
      e.netCdT = CFG.NET_COOLDOWN;
      if (dist(e.x, e.y, px, py) <= CFG.NET_LUNGE_DIST && e.state !== 'flying') {
        e.lungeFrom = { x: e.x, y: e.y };
        e.lungeTo = { x: px, y: py };
        e.lungeT = 0;
        e.state = 'lunge';
      } else if (e.state === 'telegraph') {
        e.state = 'chase';
      }
      // Late game, Fred dives twice in a row.
      if (world.time >= CFG.T_FRED_JR && !e.netChained) {
        e.chainNetT = 0.55;
      }
    };
    if (trySpawnHazard(world, h)) {
      e.state = 'telegraph';
      e.netChained = false;
      return true;
    }
  }
  return false;
}

function gertieAttack(world, e) {
  const t = world.turkey;
  if (e.spinCdT > 0 || dist(e.x, e.y, t.x, t.y) >= CFG.GERTIE_RANGE) return false;
  const h = circleHazard(e.x, e.y, CFG.GERTIE_SPIN_RADIUS, CFG.GERTIE_CHARGE, e, 'spin');
  h.onResolve = () => {
    if (e.state === 'charge') {
      e.state = 'spin';
      e.stateT = CFG.GERTIE_SPIN_DUR;
    }
    e.spinCdT = CFG.GERTIE_COOLDOWN;
  };
  if (trySpawnHazard(world, h)) {
    e.state = 'charge';
    world.fx.bubble(e, '!!', 0.8);
    return true;
  }
  return false;
}

function biscuitAttack(world, e) {
  const t = world.turkey;
  if (e.pounceCdT > 0 || dist(e.x, e.y, t.x, t.y) >= CFG.DOG_RANGE) return false;
  const total = CFG.DOG_TELEGRAPH + CFG.DOG_POUNCE_TIME;
  const h = circleHazard(t.x, t.y, CFG.DOG_POUNCE_RADIUS, total, e, 'pounce');
  h.onResolve = () => {
    e.x = h.x;
    e.y = h.y;
    e.jumpH = 0;
    if (e.state === 'pounce' || e.state === 'crouch') e.state = 'chase';
    e.pounceCdT = CFG.DOG_COOLDOWN;
  };
  if (trySpawnHazard(world, h)) {
    e.state = 'crouch';
    e.stateT = CFG.DOG_TELEGRAPH;
    e.pounceFrom = { x: e.x, y: e.y };
    e.pounceTo = { x: h.x, y: h.y };
    return true;
  }
  return false;
}

export function startAttack(world, e) {
  if (e.state !== 'chase' || e.passive) return false;
  if (e.kind === 'fred' || e.kind === 'fredjr') return fredAttack(world, e);
  if (e.kind === 'gertie') return gertieAttack(world, e);
  if (e.kind === 'biscuit') return biscuitAttack(world, e);
  return false;
}

// --- per-kind updates -------------------------------------------------------------

function updateFred(world, e, dt) {
  if (e.chainNetT > 0) {
    e.chainNetT -= dt;
    if (e.chainNetT <= 0 && e.state === 'chase') {
      e.netChained = true;
      e.netCdT = 0;
      if (!fredAttack(world, e)) e.netChained = false;
    }
  }
  if (e.state === 'telegraph') return;
  if (e.state === 'lunge') {
    e.lungeT += dt / 0.22;
    const k = Math.min(1, e.lungeT);
    const ease = 1 - (1 - k) * (1 - k);
    e.x = e.lungeFrom.x + (e.lungeTo.x - e.lungeFrom.x) * ease;
    e.y = e.lungeFrom.y + (e.lungeTo.y - e.lungeFrom.y) * ease;
    if (k >= 1) e.state = 'chase';
    return;
  }
  const boost = world.time >= CFG.T_GERTIE ? CFG.FRED_SPEED_BOOST_30S : 1;
  const speed = CFG.FRED_SPEED * boost * (e.kind === 'fredjr' ? 1.07 : 1);
  const target = chaseTarget(world, e);
  moveToward(e, target.x, target.y, e.blindT > 0 ? speed * 0.35 : speed, dt);
}

function updateGertie(world, e, dt) {
  if (e.state === 'charge') return; // winding up, shaking in place
  if (e.state === 'spin') {
    e.rot += dt * 14;
    e.stateT -= dt;
    if (e.stateT <= 0) { e.state = 'chase'; e.rot = 0; }
    return;
  }
  const target = chaseTarget(world, e);
  moveToward(e, target.x, target.y, e.blindT > 0 ? 40 : CFG.GERTIE_SPEED, dt);
}

function updateBiscuit(world, e, dt) {
  if (e.state === 'crouch') {
    e.stateT -= dt;
    if (e.stateT <= 0) {
      e.state = 'pounce';
      e.stateT = CFG.DOG_POUNCE_TIME;
    }
    return;
  }
  if (e.state === 'pounce') {
    e.stateT -= dt;
    const k = 1 - Math.max(0, e.stateT) / CFG.DOG_POUNCE_TIME;
    e.x = e.pounceFrom.x + (e.pounceTo.x - e.pounceFrom.x) * k;
    e.y = e.pounceFrom.y + (e.pounceTo.y - e.pounceFrom.y) * k;
    e.jumpH = Math.sin(k * Math.PI) * 44;
    e.face = angleTo(e.pounceFrom.x, e.pounceFrom.y, e.pounceTo.x, e.pounceTo.y);
    return;
  }
  const target = chaseTarget(world, e);
  moveToward(e, target.x, target.y, e.blindT > 0 ? 120 : CFG.DOG_CHASE_SPEED, dt);
}

function updateChef(world, e, dt) {
  // Wander near the dinner table, and keep the pans coming.
  e.wanderT -= dt;
  if (e.wanderT <= 0) {
    e.wanderX = 356 + randRange(world.rng, -110, 130);
    e.wanderY = 430 + randRange(world.rng, -120, 120);
    e.wanderT = randRange(world.rng, 2, 4);
  }
  moveToward(e, e.wanderX, e.wanderY, 55, dt);
  e.panT -= dt;
  if (e.panT <= 0) {
    e.panT = CFG.CHEF_PAN_INTERVAL;
    let pans = 0;
    for (const h of world.hazards) if (!h.resolved && h.tag === 'pan') pans += 1;
    if (pans < CFG.CHEF_MAX_PANS) {
      const fumble = world.rng() < CFG.CHEF_FUMBLE_CHANCE;
      const tx = fumble ? e.x : clamp(world.turkey.x + randRange(world.rng, -46, 46), 50, CFG.CANVAS_W - 50);
      const ty = fumble ? e.y : clamp(world.turkey.y + randRange(world.rng, -46, 46), 150, CFG.CANVAS_H - 50);
      const h = circleHazard(tx, ty, CFG.CHEF_PAN_RADIUS, CFG.CHEF_PAN_TELEGRAPH, e, 'pan');
      h.fumble = fumble;
      h.onResolve = (w, outcome) => {
        w.panDecals.push({ x: tx, y: ty, rot: w.rng() * 3 });
        for (const other of w.enemies) {
          if (other.kind === 'tractor' || other.kind === 'runaway') continue;
          if (other.state === 'flying' || other.state === 'gone') continue;
          if (dist(tx, ty, other.x, other.y) < CFG.CHEF_PAN_RADIUS + other.radius * 0.6) {
            if (other === e && fumble) {
              w.score.onChefsKiss(w, e.x, e.y);
              stunEnemy(e, 2.5);
            } else if (other !== e) {
              stunEnemy(other, 1.5);
            }
          }
        }
        void outcome;
      };
      // Chef pans ignore the escape-route check (the finale is chaos by
      // design) but still respect the simultaneous-zone cap.
      const cap = CFG.MAX_TELEGRAPHS_FINALE;
      let open = 0;
      for (const o of world.hazards) if (!o.resolved) open += 1;
      if (open < cap) world.hazards.push(h);
    }
  }
}

function updateTractor(world, e, dt) {
  const lane = e.lane;
  const speed = CFG.TRACTOR_SPEED;
  if (lane.horizontal) {
    e.x += (lane.fromLeft ? speed : -speed) * dt;
  } else {
    e.y += (lane.fromLeft ? speed : -speed) * dt;
  }
  const front = lane.horizontal ? e.x + (lane.fromLeft ? 62 : -62) : e.y + (lane.fromLeft ? 62 : -62);
  const t = world.turkey;
  // Judge the turkey on the frame the tractor's front crosses his axis.
  if (!e.judgedTurkey) {
    const axis = lane.horizontal ? t.x : t.y;
    const crossed = lane.fromLeft ? front >= axis : front <= axis;
    if (crossed) {
      e.judgedTurkey = true;
      const perp = lane.horizontal ? Math.abs(t.y - lane.center) : Math.abs(t.x - lane.center);
      const d = perp - lane.width / 2 - CFG.TURKEY_RADIUS;
      judgeTurkey(world, d, t.x, t.y);
    }
  }
  // And flatten anyone else standing in the lane.
  for (const other of world.enemies) {
    if (other === e || other.kind === 'tractor' || other.kind === 'runaway') continue;
    if (other.state === 'flying' || other.state === 'gone') continue;
    if (e.judgedEnemies.has(other)) continue;
    const axis = lane.horizontal ? other.x : other.y;
    const crossed = lane.fromLeft ? front >= axis : front <= axis;
    if (!crossed) continue;
    e.judgedEnemies.add(other);
    const perp = lane.horizontal ? Math.abs(other.y - lane.center) : Math.abs(other.x - lane.center);
    if (perp < lane.width / 2 + other.radius * 0.6) {
      launchEnemy(world, other, lane.horizontal ? (lane.fromLeft ? 0.5 : Math.PI - 0.5) : -Math.PI / 2, 560);
      world.score.onFriendlyFire(world, other.x, other.y, other);
    }
  }
  const out = lane.horizontal
    ? (lane.fromLeft ? e.x > CFG.CANVAS_W + 130 : e.x < -130)
    : (lane.fromLeft ? e.y > CFG.CANVAS_H + 130 : e.y < -130);
  if (out) {
    e.state = 'gone';
    const idx = world.hazards.indexOf(lane);
    if (idx >= 0) world.hazards.splice(idx, 1);
  }
}

function updateRunaway(world, e, dt) {
  e.x += e.dirSign * 520 * dt;
  // Smash props in the path (chain reaction) and flatten enemies.
  for (const item of world.props.items) {
    if (!item.alive) continue;
    if (Math.abs(item.x - e.x) < 74 && Math.abs(item.y - e.y) < 64) {
      world.props.smashChained(world, item);
    }
  }
  for (const other of world.enemies) {
    if (other === e || other.kind === 'tractor' || other.kind === 'runaway') continue;
    if (other.state === 'flying' || other.state === 'gone') continue;
    if (e.judgedEnemies.has(other)) continue;
    if (dist(e.x, e.y, other.x, other.y) < 74) {
      e.judgedEnemies.add(other);
      launchEnemy(world, other, e.dirSign > 0 ? 0.4 : Math.PI - 0.4, 560);
      world.score.onFriendlyFire(world, other.x, other.y, other);
    }
  }
  if (e.x < -140 || e.x > CFG.CANVAS_W + 140) e.state = 'gone';
}

// --- the shared update -----------------------------------------------------------

export function updateEnemies(world, dt) {
  const list = world.enemies;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.state === 'gone') { list.splice(i, 1); continue; }

    if (e.pokeCdT > 0) e.pokeCdT -= dt;
    if (e.netCdT > 0) e.netCdT -= dt;
    if (e.spinCdT > 0) e.spinCdT -= dt;
    if (e.pounceCdT > 0) e.pounceCdT -= dt;
    if (e.slipCdT > 0) e.slipCdT -= dt;
    if (e.blindT > 0) e.blindT -= dt;
    if (e.distractedT > 0) e.distractedT -= dt;

    // Flying (turbo ram, tractor hit): slide, spin, bounce, land stunned.
    if (e.state === 'flying') {
      e.x += e.flyVx * dt;
      e.y += e.flyVy * dt;
      const fr = Math.max(0, 1 - 2.1 * dt);
      e.flyVx *= fr;
      e.flyVy *= fr;
      e.rot += e.flyRot * dt;
      if (e.x < 40) { e.x = 40; e.flyVx = Math.abs(e.flyVx) * 0.55; }
      if (e.x > CFG.CANVAS_W - 40) { e.x = CFG.CANVAS_W - 40; e.flyVx = -Math.abs(e.flyVx) * 0.55; }
      if (e.y < 140) { e.y = 140; e.flyVy = Math.abs(e.flyVy) * 0.55; }
      if (e.y > CFG.CANVAS_H - 40) { e.y = CFG.CANVAS_H - 40; e.flyVy = -Math.abs(e.flyVy) * 0.55; }
      // A flying farmer who lands on a prop smashes it: the chain rolls on.
      for (const item of world.props.items) {
        if (item.alive && dist(e.x, e.y, item.x, item.y) < e.radius + item.r - 10) {
          world.props.smashChained(world, item);
          break;
        }
      }
      if (Math.abs(e.flyVx) + Math.abs(e.flyVy) < 80) {
        e.state = 'stunned';
        e.stunT = 1.1;
        e.rot = 0;
      }
      continue;
    }

    if (e.state === 'stunned') {
      e.stunT -= dt;
      if (e.stunT <= 0) e.state = 'chase';
      continue;
    }

    // Slipping on water or gravy: momentum carries them, no attacks.
    if (e.slipT > 0) {
      e.slipT -= dt;
      e.x += e.slipVx * dt;
      e.y += e.slipVy * dt;
      e.slipVx *= Math.max(0, 1 - 3 * dt);
      e.slipVy *= Math.max(0, 1 - 3 * dt);
      e.x = clamp(e.x, 36, CFG.CANVAS_W - 36);
      e.y = clamp(e.y, 136, CFG.CANVAS_H - 36);
      continue;
    }
    const surface = world.props.surfaceAt(e.x, e.y);
    if (surface && e.slipCdT <= 0 && e.state !== 'enter' &&
        e.kind !== 'tractor' && e.kind !== 'runaway') {
      const sp = Math.max(120, Math.sqrt(e.vx * e.vx + e.vy * e.vy));
      const a = Math.atan2(e.vy, e.vx);
      e.slipVx = Math.cos(a) * sp * 1.15;
      e.slipVy = Math.sin(a) * sp * 1.15;
      e.slipT = CFG.PUDDLE_SLIDE_DUR;
      e.slipCdT = 3;
      world.fx.sfx('slip');
      continue;
    }

    // Entrance: walk in, look scary, never attack.
    if (e.state === 'enter') {
      e.showT -= dt;
      const target = chaseTarget(world, e);
      moveToward(e, target.x, target.y, 130, dt);
      if (e.showT <= 0) e.state = 'chase';
      continue;
    }

    // Speech bubbles.
    e.sayT -= dt;
    if (e.sayT <= 0) {
      e.sayT = randRange(world.rng, 6.5, 11);
      const lines = linesFor(e.kind);
      if (lines && e.state === 'chase') {
        world.fx.bubble(e, pick(world.rng, lines), 2.4);
      }
    }

    if (e.kind === 'fred' || e.kind === 'fredjr') updateFred(world, e, dt);
    else if (e.kind === 'gertie') updateGertie(world, e, dt);
    else if (e.kind === 'biscuit') updateBiscuit(world, e, dt);
    else if (e.kind === 'chef') updateChef(world, e, dt);
    else if (e.kind === 'tractor') updateTractor(world, e, dt);
    else if (e.kind === 'runaway') updateRunaway(world, e, dt);
  }

  // Gentle separation so the farmers do not stack into one sprite.
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.kind === 'tractor' || b.kind === 'tractor') continue;
      if (a.state === 'flying' || b.state === 'flying') continue;
      const d = dist(a.x, a.y, b.x, b.y);
      const min = a.radius + b.radius - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
