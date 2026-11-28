// Turkey module: Tom himself — smooth acceleration toward the cursor, the
// dash with its opening i-frames, three tail feathers for three lives, the
// FREAK-OUT meter, and the TURBO TURKEY transformation.

import { CFG } from './config.js';
import { clamp, dist } from './utils.js';

export function createTurkey(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    radius: CFG.TURKEY_RADIUS,
    face: -Math.PI / 2,       // last movement direction (dash fallback)
    feathers: CFG.MAX_FEATHERS,
    freak: 0,
    dashT: 0,                 // seconds left in the dash
    dashCdT: 0,               // seconds left on the dash cooldown
    dashDirX: 1, dashDirY: 0,
    dashSerial: 0,            // increments per dash; hazards tag LAST SECOND to it
    lastDashAt: -10,
    iframeT: 0,               // post-hit invincibility
    turboT: 0,
    tofuT: 0,
    gravyT: 0,
    hurtT: 0,                 // red flash timer after a hit
    squash: 0,                // 0..1 dash squash-and-stretch amount
    legPhase: 0,
    speedNow: 0,
    dead: false,
    idleNearScarecrowT: 0,

    isInvincible() {
      return this.turboT > 0 || this.iframeT > 0 ||
        (this.dashT > 0 && (CFG.DASH_TIME - this.dashT) < CFG.DASH_IFRAME);
    },
    isDashing() {
      return this.dashT > 0;
    },
  };
}

export function tryDash(world) {
  const t = world.turkey;
  if (t.dead || t.dashCdT > 0 || t.dashT > 0) return false;
  const dx = world.input.x - t.x;
  const dy = world.input.y - t.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > 4) {
    t.dashDirX = dx / d;
    t.dashDirY = dy / d;
  } else {
    // Cursor is on Tom's feet: dash along the last facing instead.
    t.dashDirX = Math.cos(t.face);
    t.dashDirY = Math.sin(t.face);
  }
  t.dashT = CFG.DASH_TIME;
  t.dashCdT = CFG.DASH_COOLDOWN;
  t.dashSerial += 1;
  t.lastDashAt = world.time;
  // Tag any hazard whose telegraph is about to land: escaping it with this
  // dash is a LAST SECOND escape.
  for (const h of world.hazards) {
    if (!h.resolved && h.timeLeft(world) <= CFG.LAST_SECOND_WINDOW + 0.001) {
      h.lsDashSerial = t.dashSerial;
    }
  }
  world.fx.sfx('dash');
  return true;
}

export function tryTurbo(world) {
  const t = world.turkey;
  if (t.dead || t.turboT > 0) return false;
  if (t.freak < CFG.FREAK_MAX) {
    world.fx.popup(world.strings.NOT_READY, t.x, t.y - 64, { small: true });
    return false;
  }
  t.freak = 0;
  t.turboT = CFG.TURBO_DUR;
  world.fx.popup(world.rng() < 0.5 ? world.strings.POP_TURBO[0] : world.strings.POP_TURBO[1],
    t.x, t.y - 70, { big: true });
  world.fx.shake(0.25, 4);
  world.fx.sfx('turbo');
  return true;
}

// Applies one hit. Returns true when that was the last feather.
export function hurtTurkey(world) {
  const t = world.turkey;
  if (t.dead || t.isInvincible()) return false;
  t.feathers -= 1;
  t.iframeT = CFG.HIT_IFRAME;
  t.hurtT = 0.35;
  world.score.onHit(world);
  world.fx.popup(world.strings.POP_HURT, t.x, t.y - 62, { small: true });
  world.fx.featherBurst(t.x, t.y, 4, true);
  world.fx.sfx('hurt');
  if (t.feathers <= 0) {
    t.dead = true;
    return true;
  }
  return false;
}

export function updateTurkey(world, dt) {
  const t = world.turkey;
  const input = world.input;
  if (t.dead) return;

  // Timers.
  if (t.dashCdT > 0) t.dashCdT -= dt;
  if (t.iframeT > 0) t.iframeT -= dt;
  if (t.hurtT > 0) t.hurtT -= dt;
  if (t.turboT > 0) t.turboT -= dt;
  if (t.tofuT > 0) t.tofuT -= dt;
  if (t.gravyT > 0) {
    t.gravyT -= dt;
    world.props.leaveGravy(world, t.x, t.y);
  }

  const turboMult = t.turboT > 0 ? CFG.TURBO_SPEED_MULT : 1;

  if (t.dashT > 0) {
    // Dash: fixed distance over DASH_TIME along the locked direction.
    const dashSpeed = CFG.DASH_DIST / CFG.DASH_TIME;
    t.vx = t.dashDirX * dashSpeed;
    t.vy = t.dashDirY * dashSpeed;
    t.dashT -= dt;
    t.squash = Math.min(1, t.squash + dt * 10);
  } else {
    t.squash = Math.max(0, t.squash - dt * 7);
    // Smooth acceleration toward the cursor; decelerate inside STOP_RADIUS
    // with the same acceleration instead of snapping to a halt.
    const dx = input.x - t.x;
    const dy = input.y - t.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const maxSpeed = CFG.MOVE_SPEED * turboMult;
    let wantX = 0;
    let wantY = 0;
    if (d > CFG.STOP_RADIUS) {
      wantX = (dx / d) * maxSpeed;
      wantY = (dy / d) * maxSpeed;
    }
    const ax = wantX - t.vx;
    const ay = wantY - t.vy;
    const aLen = Math.sqrt(ax * ax + ay * ay);
    const maxDelta = CFG.MOVE_ACCEL * dt;
    if (aLen > maxDelta) {
      t.vx += (ax / aLen) * maxDelta;
      t.vy += (ay / aLen) * maxDelta;
    } else {
      t.vx = wantX;
      t.vy = wantY;
    }
  }

  t.x += t.vx * dt;
  t.y += t.vy * dt;

  // The yard fence keeps Tom in — except through the fully open gate.
  const m = t.radius + 6;
  let maxX = CFG.CANVAS_W - m;
  if (world.gateOpen >= 1 && t.y > world.gateY0 && t.y < world.gateY1) {
    maxX = CFG.CANVAS_W + 60;
  }
  t.x = clamp(t.x, m, maxX);
  t.y = clamp(t.y, 96 + m, CFG.CANVAS_H - m);

  t.speedNow = Math.sqrt(t.vx * t.vx + t.vy * t.vy);
  if (t.speedNow > 12) {
    t.face = Math.atan2(t.vy, t.vx);
    t.legPhase += dt * (6 + t.speedNow * 0.055);
  }

  // TURBO ramming: touching a farmer while golden launches him.
  if (t.turboT > 0) {
    for (const e of world.enemies) {
      if (e.kind === 'tractor' || e.kind === 'runaway') continue;
      if (e.state === 'flying' || e.state === 'gone') continue;
      if (dist(t.x, t.y, e.x, e.y) < t.radius + e.radius + 2) {
        world.enemiesModule.launchEnemy(world, e, t.face, 620);
        world.score.onTurboRam(world, e);
      }
    }
  }

  // Flame feather trail while turbo.
  if (t.turboT > 0 && world.rng() < 0.75) {
    world.fx.flamePuff(t.x - Math.cos(t.face) * 20, t.y - Math.sin(t.face) * 20);
  }

  // Almanac trackers that live on the turkey: standing by the scarecrow.
  const sc = world.props.scarecrow;
  if (sc && dist(t.x, t.y, sc.x, sc.y) < CFG.SCARECROW_RANGE) {
    t.idleNearScarecrowT += dt;
    if (t.idleNearScarecrowT >= CFG.SCARECROW_IDLE) {
      world.score.unlockAlmanac(world, 'scarecrow-friend');
    }
  } else {
    t.idleNearScarecrowT = 0;
  }
}
