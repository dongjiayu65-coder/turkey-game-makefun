// Hazards module: every danger zone in the game — fork sectors, net circles,
// rolling-pin circles, dog pounces, chef pans and tractor lanes. A hazard is
// always telegraphed first (there is no untelegraphed damage anywhere), and
// it is judged exactly once, on the frame it lands:
//
//   d = (turkey collision circle edge) to (zone geometry edge), in pixels.
//   d < 0            -> the turkey is in the zone: a hit, unless invincible.
//   0 <= d <= 18     -> CLOSE CALL, points from the distance formula.
//   d <= 6           -> PERFECT DODGE, longer slow motion.
//   18 < d <= 40     -> a plain dodge, +30, no multiplier.
//   d > 40           -> nothing at all.

import { CFG } from './config.js';
import { dist, sectorDistance } from './utils.js';

let hazardSeq = 1;

function baseHazard(kind, telegraph) {
  return {
    id: hazardSeq++,
    kind,
    telegraph,
    t: 0,
    resolved: false,
    struckT: 0,          // brief "it landed" visual after resolution
    lsDashSerial: -1,    // dash serial that armed LAST SECOND, if any
    onResolve: null,     // side effects (net lunge, pan decal, dog landing)
    owner: null,
    timeLeft() {
      return Math.max(0, this.telegraph - this.t);
    },
  };
}

export function sectorHazard(x, y, dir, telegraph, owner) {
  const h = baseHazard('sector', telegraph);
  h.x = x; h.y = y; h.dir = dir;
  h.halfAngle = CFG.FRED_POKE_HALF_ANGLE;
  h.radius = CFG.FRED_POKE_RADIUS;
  h.owner = owner || null;
  return h;
}

export function circleHazard(x, y, radius, telegraph, owner, tag) {
  const h = baseHazard('circle', telegraph);
  h.x = x; h.y = y; h.radius = radius;
  h.owner = owner || null;
  h.tag = tag || '';
  return h;
}

export function laneHazard(horizontal, center, fromLeft, telegraph) {
  const h = baseHazard('lane', telegraph);
  h.horizontal = horizontal;
  h.center = center;               // y for a horizontal lane, x for vertical
  h.width = CFG.TRACTOR_LANE_W;
  h.fromLeft = fromLeft;
  h.phase = 'telegraph';           // then 'active' while the tractor crosses
  h.judged = false;
  return h;
}

// Edge distance from a point to a hazard's shape (negative when inside).
export function shapeDistance(h, px, py) {
  if (h.kind === 'sector') {
    return sectorDistance(px, py, h.x, h.y, h.dir, h.halfAngle, h.radius);
  }
  if (h.kind === 'circle') {
    return Math.max(0, dist(px, py, h.x, h.y) - h.radius);
  }
  if (h.kind === 'lane') {
    const perp = h.horizontal ? Math.abs(py - h.center) : Math.abs(px - h.center);
    return Math.max(0, perp - h.width / 2);
  }
  return 9999;
}

// Would a point at (px, py) be safe if every telegraphing hazard landed now?
// Used to guarantee the turkey always has an escape route (pitfall 8).
export function pointSafe(world, px, py, pad) {
  if (px < 36 || px > CFG.CANVAS_W - 36 || py < 130 || py > CFG.CANVAS_H - 36) return false;
  for (const h of world.hazards) {
    if (h.resolved) continue;
    if (shapeDistance(h, px, py) < CFG.TURKEY_RADIUS + pad) return false;
  }
  return true;
}

export function hasEscape(world, extraHazard) {
  const t = world.turkey;
  const list = extraHazard ? world.hazards.concat([extraHazard]) : world.hazards;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const px = t.x + Math.cos(a) * CFG.SAFE_EXIT_RADIUS;
    const py = t.y + Math.sin(a) * CFG.SAFE_EXIT_RADIUS;
    if (px < 36 || px > CFG.CANVAS_W - 36 || py < 130 || py > CFG.CANVAS_H - 36) continue;
    let safe = true;
    for (const h of list) {
      if (h.resolved) continue;
      if (shapeDistance(h, px, py) < CFG.TURKEY_RADIUS + 8) { safe = false; break; }
    }
    if (safe) return true;
  }
  return false;
}

// The gatekeeper every new telegraph goes through: simultaneous-zone cap
// plus the guaranteed escape route. Returns true when the hazard was added.
export function trySpawnHazard(world, h) {
  const cap = world.time >= CFG.T_FINALE ? CFG.MAX_TELEGRAPHS_FINALE : CFG.MAX_TELEGRAPHS;
  let open = 0;
  for (const o of world.hazards) if (!o.resolved) open += 1;
  if (open >= cap) return false;
  if (!hasEscape(world, h)) return false;
  world.hazards.push(h);
  world.director.lastTelegraphAt = world.time;
  return true;
}

// The one judging function every hazard type funnels through.
export function judgeTurkey(world, d, hx, hy) {
  const t = world.turkey;
  if (t.dead || world.state !== 'playing') return 'none';
  if (d < 0) {
    if (t.isInvincible()) return 'phased';
    const died = world.turkeyModule.hurtTurkey(world);
    if (died) world.onTurkeyCaught();
    return 'hit';
  }
  if (d <= CFG.CLOSECALL_DIST) {
    world.score.onCloseCall(world, d, hx, hy, false);
    return 'close';
  }
  if (d <= CFG.NORMAL_DODGE_DIST) {
    world.score.addBase(world, CFG.PTS_NORMAL_DODGE, t.x, t.y - 40, { small: true });
    return 'dodge';
  }
  return 'far';
}

function resolveHazard(world, h) {
  h.resolved = true;
  h.struckT = 0.14;
  world.resolveLog.push(world.time);
  const t = world.turkey;
  if (h.kind === 'lane') {
    // Lanes are judged by the tractor entity as it crosses the turkey.
    return;
  }
  const d = shapeDistance(h, t.x, t.y) - CFG.TURKEY_RADIUS;
  const lastSecond = h.lsDashSerial === t.dashSerial && h.lsDashSerial > 0;
  let outcome = 'none';
  if (d < 0) {
    outcome = judgeTurkey(world, d, h.x, h.y);
  } else if (d <= CFG.CLOSECALL_DIST) {
    world.score.onCloseCall(world, d, h.x, h.y, lastSecond);
    outcome = 'close';
  } else {
    outcome = judgeTurkey(world, d, h.x, h.y);
  }
  if (h.onResolve) h.onResolve(world, outcome);
  if (world.debugD) world.debugD.push({ x: h.x, y: h.y, d: Math.round(d * 10) / 10, t: 2.5 });
}

export function updateHazards(world, dt) {
  const list = world.hazards;
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (h.resolved) {
      h.struckT -= dt;
      if (h.struckT <= 0 && h.kind !== 'lane') list.splice(i, 1);
      continue;
    }
    h.t += dt;
    if (h.t >= h.telegraph) {
      // At most MAX_RESOLVE_PER_WINDOW resolutions inside any 0.3s window:
      // a third one is postponed a beat instead of landing in the pile.
      const recent = world.resolveLog.filter((rt) => world.time - rt < 0.3).length;
      if (recent >= CFG.MAX_RESOLVE_PER_WINDOW) {
        h.t = h.telegraph - 0.05;
        continue;
      }
      if (h.kind === 'lane') {
        h.resolved = true;
        h.phase = 'active';
        world.enemiesModule.spawnTractorForLane(world, h);
      } else {
        resolveHazard(world, h);
      }
    }
  }
  // Prune the resolution log.
  while (world.resolveLog.length && world.time - world.resolveLog[0] > 1) {
    world.resolveLog.shift();
  }
  if (world.debugD) {
    for (let i = world.debugD.length - 1; i >= 0; i--) {
      world.debugD[i].t -= dt;
      if (world.debugD[i].t <= 0) world.debugD.splice(i, 1);
    }
  }
}
