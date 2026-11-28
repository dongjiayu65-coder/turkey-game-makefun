// Game module: owns the world, the fixed-step loop (60 Hz, with slow-motion
// time scaling), the state machine (title -> playing -> won/lost), the fx
// bus every other module uses for popups, banners, particles and sound, the
// finale/gate progression, and the staged screenshot scenes (?shot=...).

import { CFG, PALETTE } from './config.js';
import { STR } from './strings.js';
import { clamp, randRange, pick, mulberry32 } from './utils.js';
import { createInput } from './input.js';
import { createTurkey, tryDash, tryTurbo, updateTurkey, hurtTurkey } from './turkey.js';
import { createScore, closeCallPoints } from './score.js';
import { createProps } from './props.js';
import { createDirector, updateDirector } from './director.js';
import { updateEnemies, createFred, createGertie, createChef, enemiesApi } from './enemies.js';
import { updateHazards, hasEscape, sectorHazard, circleHazard } from './hazards.js';
import { drawWorld, drawEnemy } from './render.js';
import {
  uiButtons, createSfx, drawHUD, drawFloaters, drawPopups, drawBubbles,
  drawBanner, drawAlmanacToast, drawDebug, drawTitle, drawPause,
  drawWinScene, drawLoseScene,
} from './ui.js';

const STEP = 1 / CFG.TICK_HZ;
const FEATHER_COLORS = [PALETTE.featherA, PALETTE.featherB, PALETTE.featherC];

// --- fx bus -----------------------------------------------------------------------------

function makeFx(world) {
  const rng = () => world.rng();
  return {
    sfx(name) { world.sfx.play(name); },
    popup(text, x, y, opts = {}) {
      if (opts.big) {
        if (world.popups.length >= CFG.MAX_POPUPS) world.popups.shift();
        world.popups.push({ text, x, y, t: 0, life: 1.25, big: true });
      } else {
        this.floater(text, x, y, 'mid');
      }
    },
    floater(text, x, y, kind = 'small') {
      world.floaters.push({ text, x, y, t: 0, life: 0.95, kind });
      if (world.floaters.length > 26) world.floaters.shift();
    },
    bubble(e, text, dur = 2.4) {
      if (world.bubbles.length >= 3) world.bubbles.shift();
      world.bubbles.push({ e, text, t: 0, life: dur });
    },
    banner(text) {
      if (world.banner) { world.bannerQueue.push(text); return; }
      world.banner = { text, t: 0, life: 2.6 };
    },
    shake(dur, amp) {
      if (dur >= world.shakeT) {
        world.shakeT = dur;
        world.shakeAmp = Math.min(CFG.SHAKE_MAX, amp);
      }
    },
    flash(a) {
      world.flashA = Math.max(world.flashA, Math.min(CFG.FLASH_MAX_ALPHA, a));
    },
    almanacToast(entry) {
      world.almanacToast = { entry, t: 0, life: 3.8 };
    },
    particle(p) {
      if (world.particles.length >= CFG.MAX_PARTICLES) world.particles.shift();
      world.particles.push(p);
    },
    featherBurst(x, y, n, lostLife) {
      for (let i = 0; i < n; i++) {
        const a = randRange(rng, 0, Math.PI * 2);
        const sp = randRange(rng, 40, 150);
        this.particle({
          kind: 'feather', x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
          t: 0, life: randRange(rng, 1.1, 1.9),
          color: lostLife ? '#8A7360' : pick(rng, FEATHER_COLORS),
          size: randRange(rng, 7, 11),
          rot: randRange(rng, 0, 6), vr: randRange(rng, -3, 3),
          landY: y + randRange(rng, 26, 74),
        });
      }
    },
    featherStorm() {
      for (let i = 0; i < 42; i++) {
        this.particle({
          kind: 'feather',
          x: randRange(rng, 20, CFG.CANVAS_W - 20), y: randRange(rng, -30, 200),
          vx: randRange(rng, -24, 24), vy: randRange(rng, 26, 70),
          t: 0, life: randRange(rng, 1.6, 2.6),
          color: pick(rng, FEATHER_COLORS),
          size: randRange(rng, 7, 12),
          rot: randRange(rng, 0, 6), vr: randRange(rng, -3, 3),
          landY: randRange(rng, 300, 760),
        });
      }
    },
    flamePuff(x, y) {
      this.particle({
        kind: 'flame', x: x + randRange(rng, -6, 6), y: y + randRange(rng, -6, 6),
        vx: randRange(rng, -16, 16), vy: randRange(rng, -34, -8),
        t: 0, life: randRange(rng, 0.28, 0.5),
        color: pick(rng, ['#FF8A3A', '#FFC531', '#FF6B2B']),
        size: randRange(rng, 6, 11), rot: 0, vr: 0,
      });
    },
    hayPuff(x, y) {
      for (let i = 0; i < 12; i++) {
        this.particle({
          kind: 'bit', x, y,
          vx: randRange(rng, -130, 130), vy: randRange(rng, -160, -20),
          t: 0, life: randRange(rng, 0.5, 0.9),
          color: PALETTE.straw, size: randRange(rng, 5, 9),
          rot: randRange(rng, 0, 6), vr: randRange(rng, -6, 6),
        });
      }
    },
    pumpkinBits(x, y) {
      for (let i = 0; i < 9; i++) {
        this.particle({
          kind: 'bit', x, y,
          vx: randRange(rng, -170, 170), vy: randRange(rng, -210, -30),
          t: 0, life: randRange(rng, 0.45, 0.8),
          color: PALETTE.pumpkin, size: randRange(rng, 5, 10),
          rot: randRange(rng, 0, 6), vr: randRange(rng, -7, 7),
        });
      }
    },
    splash(x, y) {
      for (let i = 0; i < 10; i++) {
        this.particle({
          kind: 'spark', x, y,
          vx: randRange(rng, -120, 120), vy: randRange(rng, -190, -40),
          t: 0, life: randRange(rng, 0.35, 0.6),
          color: '#7FB3D9', size: randRange(rng, 2.4, 4), rot: 0, vr: 0,
        });
      }
    },
    ringBlast(x, y, r) {
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        this.particle({
          kind: 'spark', x: x + Math.cos(a) * r * 0.4, y: y + Math.sin(a) * r * 0.4,
          vx: Math.cos(a) * 190, vy: Math.sin(a) * 190,
          t: 0, life: 0.42,
          color: i % 2 ? '#C22F3D' : '#FFD23F', size: 4, rot: 0, vr: 0,
        });
      }
    },
  };
}

function updateParticles(world, dt) {
  const rng = world.rng;
  // Ambient weather: leaves before the night, snow after it.
  if (world.state === 'playing' || world.state === 'title') {
    if (world.night) {
      if (rng() < dt * 26) {
        world.fx.particle({
          kind: 'snow', x: randRange(rng, 0, CFG.CANVAS_W), y: -6,
          vx: randRange(rng, -14, 6), vy: randRange(rng, 34, 62),
          t: 0, life: 15, color: '#FFFFFF', size: randRange(rng, 1.4, 2.8), rot: 0, vr: 0,
        });
      }
    } else if (rng() < dt * 2.4) {
      world.fx.particle({
        kind: 'leaf', x: randRange(rng, 0, CFG.CANVAS_W), y: -8,
        vx: randRange(rng, 12, 40), vy: randRange(rng, 16, 30),
        t: 0, life: 9, color: pick(rng, ['#D98E3A', '#BF5B2B', '#C9A227']),
        size: randRange(rng, 4, 6.5), rot: randRange(rng, 0, 6), vr: randRange(rng, -2, 2),
      });
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.t += dt;
    if (p.kind === 'feather') {
      p.vy += 120 * dt;
      p.vx += Math.sin(world.realTime * 9 + p.rot * 4) * 34 * dt;
      p.vx *= (1 - 1.6 * dt);
      p.vy = Math.min(p.vy, 66);
      p.rot += p.vr * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y >= p.landY) {
        // Down it stays: Tom's highlight reel, written on the dirt.
        world.groundFeathers.push({ x: p.x, y: p.landY, rot: p.rot, color: p.color, alpha: 1 });
        if (world.groundFeathers.length > CFG.MAX_GROUND_FEATHERS) {
          world.groundFeathers.shift();
        }
        world.particles.splice(i, 1);
        continue;
      }
    } else if (p.kind === 'bit') {
      p.vy += 640 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    } else if (p.kind === 'spark') {
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += (p.vr || 0) * dt;
    }
    if (p.t >= p.life || p.y > CFG.CANVAS_H + 24) {
      world.particles.splice(i, 1);
    }
  }
}

function updateUiTimers(world, dt) {
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    world.floaters[i].t += dt;
    if (world.floaters[i].t >= world.floaters[i].life) world.floaters.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    world.popups[i].t += dt;
    if (world.popups[i].t >= world.popups[i].life) world.popups.splice(i, 1);
  }
  for (let i = world.bubbles.length - 1; i >= 0; i--) {
    world.bubbles[i].t += dt;
    if (world.bubbles[i].t >= world.bubbles[i].life) world.bubbles.splice(i, 1);
  }
  if (world.banner) {
    world.banner.t += dt;
    if (world.banner.t >= world.banner.life) {
      world.banner = world.bannerQueue.length
        ? { text: world.bannerQueue.shift(), t: 0, life: 2.6 }
        : null;
    }
  }
  if (world.almanacToast) {
    world.almanacToast.t += dt;
    if (world.almanacToast.t >= world.almanacToast.life) world.almanacToast = null;
  }
}

// --- world assembly ---------------------------------------------------------------------------

export function createWorld(seed, debug) {
  const world = {
    rng: mulberry32(seed),
    strings: STR,
    state: 'title',
    paused: false,
    frozen: false,
    time: 0,
    realTime: 0,
    timeScale: 1,
    slowmoT: 0,
    flashA: 0,
    shakeT: 0,
    shakeAmp: 0,
    shakeX: 0,
    shakeY: 0,
    acc: 0,
    input: null,
    sfx: createSfx(),
    score: createScore(),
    turkey: createTurkey(640, 560),
    titleTurkey: createTurkey(640, 552),
    titleFred: null,
    enemies: [],
    hazards: [],
    resolveLog: [],
    debugD: debug ? [] : null,
    props: null,
    director: createDirector(),
    particles: [],
    groundFeathers: [],
    popups: [],
    floaters: [],
    bubbles: [],
    banner: null,
    bannerQueue: [],
    almanacToast: null,
    events: [],
    panDecals: [],
    night: false,
    nightF: 0,
    finale: false,
    tableSlide: 0,
    ovenGlow: 0,
    gateOpen: 0,
    gateY0: 318,
    gateY1: 482,
    gateBonusCd: 0,
    captureT: 0,
    settleT: 0,
    showAlmanac: false,
    turkeySayT: 6,
    runStartReal: -10,
    turkeyModule: { hurtTurkey },
    enemiesModule: enemiesApi,
    hazardsModule: { hasEscape },

    triggerSlowmo(dur) {
      this.slowmoT = Math.max(this.slowmoT, dur);
    },
    beginFinale() {
      this.finale = true;
    },
    onTurkeyCaught() {
      this.captureT = 1.5;
      this.triggerSlowmo(1.5);
      this.fx.shake(0.3, 5);
    },
  };
  world.fx = makeFx(world);
  world.props = createProps(world);
  world.titleFred = {
    kind: 'fred', x: 1064, y: 566, radius: 30, face: Math.PI, rot: 0,
    state: 'chase', slipT: 0, blindT: 0, netCdT: 0, stunT: 0,
  };
  return world;
}

export function resetRun(world) {
  const high = world.score.high;
  const almanac = world.score.almanacUnlocked;
  const coops = world.score.coopsTotal;
  world.score = createScore();
  world.score.high = high;
  world.score.almanacUnlocked = almanac;
  world.score.coopsTotal = coops;
  world.turkey = createTurkey(640, 560);
  world.enemies = [createFred(world, false)];
  world.hazards = [];
  world.resolveLog = [];
  world.props = createProps(world);
  world.director = createDirector();
  world.particles = [];
  world.groundFeathers = [];
  world.popups = [];
  world.floaters = [];
  world.bubbles = [];
  world.banner = null;
  world.bannerQueue = [];
  world.almanacToast = null;
  world.events = [];
  world.panDecals = [];
  world.time = 0;
  world.slowmoT = 0;
  world.flashA = 0;
  world.shakeT = 0;
  world.acc = 0;
  world.night = false;
  world.nightF = 0;
  world.finale = false;
  world.tableSlide = 0;
  world.ovenGlow = 0;
  world.gateOpen = 0;
  world.gateBonusCd = 0;
  world.captureT = 0;
  world.settleT = 0;
  world.turkeySayT = 6;
  world.runStartReal = world.input ? world.input.now : 0;
  // A little starter corn so the first seconds already have a goal.
  world.props.spawnCorn(world, false);
  world.props.spawnCorn(world, false);
  world.props.spawnCorn(world, false);
}

// --- the simulation step ---------------------------------------------------------------------------

function stepWorld(world, dt) {
  world.time += dt;
  const t = world.turkey;

  updateTurkey(world, dt);
  updateDirector(world, dt);
  updateEnemies(world, dt);
  updateHazards(world, dt);
  world.props.update(world, dt);
  world.score.update(world, dt);

  // Tom mutters to himself now and then.
  world.turkeySayT -= dt;
  if (world.turkeySayT <= 0) {
    world.turkeySayT = randRange(world.rng, 8, 13);
    if (!t.dead) world.fx.bubble(t, pick(world.rng, STR.LINES_TURKEY), 2.6);
  }

  // COLD TURKEY: no input at all for three seconds (after having moved once).
  if (world.input.lastMoveAt >= world.runStartReal &&
      world.input.now - world.input.lastMoveAt >= CFG.COLD_TURKEY_IDLE &&
      world.time > 4) {
    world.score.unlockAlmanac(world, 'cold-turkey');
  }

  // Sky and finale progression.
  world.nightF = world.time < CFG.T_NIGHT_SNOW ? 0
    : clamp((world.time - CFG.T_NIGHT_SNOW) / 7, 0, 1);
  if (world.finale) {
    world.tableSlide = clamp(world.tableSlide + dt / 2, 0, 1);
    world.ovenGlow = clamp((world.time - CFG.T_FINALE) / (CFG.MATCH_DURATION - CFG.T_FINALE), 0, 1);
  }
  world.gateOpen = world.time < CFG.T_GATE_START ? 0
    : clamp((world.time - CFG.T_GATE_START) / (CFG.T_GATE_OPEN - CFG.T_GATE_START), 0, 1);
  if (world.gateBonusCd > 0) world.gateBonusCd -= dt;

  // Touching the not-yet-open gate pays a little; walking out of the open
  // gate pays everything.
  if (world.gateOpen > 0 && !t.dead) {
    const inGateBand = t.y > world.gateY0 && t.y < world.gateY1;
    if (inGateBand && t.x > CFG.CANVAS_W - 52) {
      if (world.gateOpen >= 1 && t.x > CFG.CANVAS_W - 14) {
        world.score.settle(world, true);
        world.state = 'won';
        world.settleT = 0;
        world.fx.sfx('turbo');
        return;
      }
      if (world.gateOpen < 1 && world.gateBonusCd <= 0) {
        world.gateBonusCd = 2;
        world.score.addBase(world, CFG.PTS_GATE_EARLY, t.x - 30, t.y - 44, { small: true });
      }
    }
  }
}

// --- input / clicks -----------------------------------------------------------------------------------

function handleClicks(world) {
  const clicks = world.input.clicks.splice(0, world.input.clicks.length);
  for (const c of clicks) {
    world.sfx.unlock();
    if (world.state === 'title') {
      if (world.showAlmanac) { world.showAlmanac = false; continue; }
      for (const b of uiButtons) {
        if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
          if (b.id === 'start') { startRun(world); return; }
          if (b.id === 'almanac') { world.showAlmanac = true; return; }
        }
      }
      if (c.key === 'enter') { startRun(world); return; }
    } else if (world.state === 'won' || world.state === 'lost') {
      if (world.settleT < 0.4) continue;
      for (const b of uiButtons) {
        if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
          if (b.id === 'again') { startRun(world); return; }
          if (b.id === 'menu') { backToTitle(world); return; }
        }
      }
      if (c.key === 'enter') { startRun(world); return; }
    }
  }
}

export function startRun(world) {
  resetRun(world);
  world.state = 'playing';
  world.paused = false;
  world.showAlmanac = false;
  world.input.clearQueues();
}

export function backToTitle(world) {
  resetRun(world);
  world.state = 'title';
  world.paused = false;
  world.input.clearQueues();
}

// --- staged scenes for screenshots ------------------------------------------------------------------------

function stageScene(world, name) {
  if (name === 'title') {
    world.state = 'title';
    return;
  }
  startRun(world);
  const t = world.turkey;
  if (name === 'closecall') {
    world.time = 12;
    world.director.lastTelegraphAt = 12;
    const fred = world.enemies[0];
    fred.x = 556; fred.y = 428; fred.state = 'chase'; fred.showT = 0;
    t.x = 556 + 136; t.y = 428;
    world.input.x = t.x; world.input.y = t.y;
    const h = sectorHazard(fred.x, fred.y, 0, CFG.FRED_POKE_TELEGRAPH, fred);
    world.hazards.push(h);
    // Step until the poke lands: Tom sits 4px outside the arc — d = 4.
    for (let i = 0; i < 90 && !h.resolved; i++) stepWorld(world, STEP);
    world.frozen = true;
  } else if (name === 'run') {
    world.time = 6;
    t.x = 560; t.y = 430;
    world.input.x = 980; world.input.y = 380;
    for (let i = 0; i < 40; i++) stepWorld(world, STEP);
    world.frozen = true;
  } else if (name === 'dash') {
    world.time = 6;
    t.x = 520; t.y = 440;
    world.input.x = 940; world.input.y = 400;
    for (let i = 0; i < 24; i++) stepWorld(world, STEP);
    tryDash(world);
    for (let i = 0; i < 3; i++) stepWorld(world, STEP);
    world.frozen = true;
  } else if (name === 'turbo') {
    world.time = 40;
    const fred = world.enemies[0];
    fred.x = 716; fred.y = 418; fred.state = 'chase'; fred.showT = 0;
    t.x = 566; t.y = 436;
    t.freak = CFG.FREAK_MAX;
    world.input.x = 900; world.input.y = 430;
    tryTurbo(world);
    world.enemiesModule.launchEnemy(world, fred, 0.35, 620);
    world.props.pumpkins.push({ x: 640, y: 486, vx: 300, vy: 40, left: 220 });
    for (let i = 0; i < 14; i++) stepWorld(world, STEP);
    world.frozen = true;
  } else if (name === 'finale') {
    world.time = 84.4;
    world.director.fired.add('dog');
    world.director.fired.add('gertie');
    world.director.fired.add('night');
    world.director.fired.add('fredjr');
    world.night = true;
    world.nightF = 1;
    world.beginFinale();
    world.tableSlide = 1;
    world.director.lastTelegraphAt = 84.4;
    world.gateOpen = (84.4 - CFG.T_GATE_START) / (CFG.T_GATE_OPEN - CFG.T_GATE_START);
    world.enemies.push(createGertie(world));
    world.enemies.push(createChef(world));
    world.enemies[0].x = 980; world.enemies[0].y = 560; world.enemies[0].state = 'chase'; world.enemies[0].showT = 0;
    t.x = 905; t.y = 428;
    t.face = 0;
    world.input.x = 1240; world.input.y = 428;
    const pan = circleHazard(t.x - 30, t.y - 66, CFG.CHEF_PAN_RADIUS, CFG.CHEF_PAN_TELEGRAPH, null, 'pan');
    pan.t = CFG.CHEF_PAN_TELEGRAPH * 0.72;
    world.hazards.push(pan);
    for (let i = 0; i < 6; i++) stepWorld(world, STEP);
    world.frozen = true;
  } else if (name === 'end') {
    world.score.stats.closeCalls = 23;
    world.score.stats.bestCombo = 31;
    world.score.stats.farmersFlattened = 4;
    world.score.stats.pumpkinsWeaponized = 7;
    world.score.stats.feathersLost = 1;
    world.score.stats.cornEaten = 12;
    world.score.bestCombo = 31;
    world.score.addFlat(world, 138900);
    world.turkey.feathers = 2;
    world.score.settle(world, true);
    world.state = 'won';
    world.settleT = 1;
    world.frozen = true;
  }
}

// --- boot + main loop ------------------------------------------------------------------------------------------------

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = params.has('seed') ? parseInt(params.get('seed'), 10) : (Date.now() % 2147483647);
  const debug = params.get('debug') === '1';
  const world = createWorld(seed, debug);
  world.input = createInput(canvas);
  world.runStartReal = 0;

  if (params.has('shot')) {
    stageScene(world, params.get('shot'));
  }

  window.__gobble = {
    world,
    start: () => startRun(world),
    stage: (name) => stageScene(world, name),
    setWarp: (f) => { world.warp = f; },
    closeCallPoints,
    CFG,
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state === 'playing') world.paused = true;
  });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let realDt = (now - last) / 1000;
    last = now;
    if (realDt > 0.06) realDt = 0.06;
    if (realDt < 0) realDt = 0;
    world.realTime += realDt;
    world.input.now += realDt;

    // Slow motion runs on real time; the world runs on scaled time.
    if (world.slowmoT > 0) world.slowmoT -= realDt;
    world.timeScale = world.slowmoT > 0 ? CFG.SLOWMO_SCALE : 1;
    world.flashA = Math.max(0, world.flashA - realDt * 1.7);
    if (world.shakeT > 0) {
      world.shakeT -= realDt;
      const k = clamp(world.shakeT / CFG.SHAKE_DUR, 0, 1);
      world.shakeX = (world.rng() * 2 - 1) * world.shakeAmp * k;
      world.shakeY = (world.rng() * 2 - 1) * world.shakeAmp * k;
      if (world.shakeT <= 0) { world.shakeX = 0; world.shakeY = 0; }
    }

    handleClicks(world);

    if (world.input.pauseQueued) {
      world.input.pauseQueued = false;
      if (world.state === 'playing' && world.captureT <= 0) {
        world.paused = !world.paused;
      }
    }

    const frozen = world.frozen || world.paused;
    if (world.state === 'playing' && !frozen) {
      if (world.input.dashQueued) {
        world.input.dashQueued = false;
        if (world.captureT <= 0) tryDash(world);
      }
      if (world.input.gobbleQueued) {
        world.input.gobbleQueued = false;
        if (world.captureT <= 0) tryTurbo(world);
      }
      if (world.captureT > 0) {
        world.captureT -= realDt;
        world.acc += realDt * CFG.SLOWMO_SCALE;
        while (world.acc >= STEP) {
          world.acc -= STEP;
          updateTurkey(world, STEP);
          updateParticles(world, STEP);
        }
        if (world.captureT <= 0 && world.state === 'playing') {
          world.score.settle(world, false);
          world.state = 'lost';
          world.settleT = 0;
        }
      } else {
        world.acc += realDt * world.timeScale * (world.warp || 1);
        let steps = 0;
        while (world.acc >= STEP && steps < 40) {
          world.acc -= STEP;
          stepWorld(world, STEP);
          steps += 1;
          if (world.state !== 'playing') { world.acc = 0; break; }
        }
        if (steps >= 40) world.acc = 0;
        updateParticles(world, realDt * world.timeScale * (world.warp || 1));
      }
      updateUiTimers(world, realDt);
    } else if (!frozen) {
      updateParticles(world, realDt);
      updateUiTimers(world, realDt);
      if (world.state === 'won' || world.state === 'lost') {
        world.settleT += realDt;
      }
    }

    // --- render ---
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
    uiButtons.length = 0;
    if (world.state === 'won') {
      drawWinScene(ctx, world);
      return;
    }
    if (world.state === 'lost') {
      drawLoseScene(ctx, world);
      return;
    }
    ctx.save();
    ctx.translate(world.shakeX, world.shakeY);
    if (world.state === 'title') {
      const savedEnemies = world.enemies;
      const savedHazards = world.hazards;
      world.enemies = [];
      world.hazards = [];
      drawWorld(ctx, world);
      world.enemies = savedEnemies;
      world.hazards = savedHazards;
      drawEnemy(ctx, world, world.titleFred);
      drawTitle(ctx, world);
    } else {
      drawWorld(ctx, world);
      drawHUD(ctx, world);
      drawFloaters(ctx, world);
      drawPopups(ctx, world);
      drawBubbles(ctx, world);
      drawBanner(ctx, world);
      drawAlmanacToast(ctx, world);
      drawDebug(ctx, world);
      if (world.paused) drawPause(ctx, world);
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
  return world;
}
