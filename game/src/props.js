// Props module: everything in the yard that can be smashed, spilled, freed
// or picked up — hay bales, pumpkin piles, water buckets, the chicken coop,
// the parked tractor, corn, and the four power-ups. Chain reactions live
// here too: one smash can hand its momentum to the next prop, each ring of
// the chain worth (1 + 0.5 x ring) times the base points.

import { CFG } from './config.js';
import { STR } from './strings.js';
import { clamp, dist, randRange, pick } from './utils.js';

const PROP_DEFS = [
  { type: 'hay', x: 300, y: 300, r: 44 },
  { type: 'hay', x: 905, y: 250, r: 44 },
  { type: 'hay', x: 520, y: 640, r: 44 },
  { type: 'pumpkin', x: 1080, y: 580, r: 42 },
  { type: 'pumpkin', x: 210, y: 560, r: 42 },
  { type: 'bucket', x: 760, y: 350, r: 26 },
  { type: 'bucket', x: 420, y: 200, r: 26 },
  { type: 'coop', x: 1120, y: 190, r: 48 },
  { type: 'tractorProp', x: 150, y: 330, r: 52 },
];

const POWERUP_TYPES = ['gravy', 'decoy', 'cranberry', 'tofu'];

export function createProps(world) {
  const props = {
    items: PROP_DEFS.map((d) => ({ ...d, alive: true, respawnT: 0, wobble: world.rng() * 6 })),
    puddles: [],        // {x, y, r, t, kind: 'water' | 'gravy'}
    chickens: [],       // {x, y, vx, vy, t}
    pumpkins: [],       // rolling: {x, y, vx, vy, left}
    corns: [],          // {x, y, gold, t}
    powerup: null,      // {type, x, y, t}
    decoy: null,        // {x, y, t}
    scarecrow: { x: 1010, y: 660 },
    powerupCycle: 0,
    chain: null,        // {rings, pumpkinStuns, t}

    // -- chain bookkeeping ---------------------------------------------------
    beginChain(world) {
      if (!this.chain) this.chain = { rings: 0, pumpkinStuns: 0, t: 1.2 };
      return this.chain;
    },
    chainMult() {
      if (!this.chain) return 1;
      return 1 + CFG.CHAIN_STEP_BONUS * this.chain.rings;
    },

    // -- surfaces --------------------------------------------------------------
    surfaceAt(x, y) {
      for (const p of this.puddles) {
        if (dist(x, y, p.x, p.y) < p.r) return p.kind;
      }
      return null;
    },
    leaveGravy(world, x, y) {
      const last = this.puddles[this.puddles.length - 1];
      if (last && last.kind === 'gravy' && dist(x, y, last.x, last.y) < 34) return;
      this.puddles.push({ x, y, r: 30, t: 3.5, kind: 'gravy' });
    },

    // -- corn ----------------------------------------------------------------------
    spawnCorn(world, gold) {
      for (let tries = 0; tries < 12; tries++) {
        const x = randRange(world.rng, 90, CFG.CANVAS_W - 90);
        const y = randRange(world.rng, 190, CFG.CANVAS_H - 70);
        if (dist(x, y, world.turkey.x, world.turkey.y) < 70) continue;
        this.corns.push({ x, y, gold: !!gold, t: gold ? CFG.GOLD_CORN_LIFETIME : 1e9 });
        return;
      }
    },

    // -- power-ups ------------------------------------------------------------------
    spawnPowerup(world) {
      if (this.powerup) return;
      const type = POWERUP_TYPES[this.powerupCycle % POWERUP_TYPES.length];
      this.powerupCycle += 1;
      const x = randRange(world.rng, 140, CFG.CANVAS_W - 140);
      const y = randRange(world.rng, 220, CFG.CANVAS_H - 110);
      this.powerup = { type, x, y, t: CFG.POWERUP_LIFETIME };
    },
    applyPowerup(world, type) {
      const t = world.turkey;
      if (type === 'gravy') {
        t.gravyT = CFG.GRAVY_DUR;
        world.fx.popup('GRAVY TRAIN!', t.x, t.y - 60, { small: true });
      } else if (type === 'decoy') {
        this.decoy = { x: t.x, y: t.y, t: CFG.DECOY_DUR };
        world.fx.popup('DECOY DEPLOYED!', t.x, t.y - 60, { small: true });
      } else if (type === 'cranberry') {
        world.fx.ringBlast(t.x, t.y, CFG.CRANBERRY_RADIUS);
        for (const e of world.enemies) {
          if (e.kind === 'tractor' || e.kind === 'runaway') continue;
          if (dist(t.x, t.y, e.x, e.y) < CFG.CRANBERRY_RADIUS + e.radius) {
            world.enemiesModule.stunEnemy(e, CFG.CRANBERRY_STUN_DUR);
          }
        }
        world.fx.popup('CRANBERRY BOOM!', t.x, t.y - 60, { small: true });
        world.fx.sfx('boom');
      } else if (type === 'tofu') {
        t.tofuT = CFG.TOFU_DUR;
        world.fx.popup('TOFURKEY TIME!', t.x, t.y - 60, { small: true });
        const farmer = world.enemies.find((e) => e.kind === 'fred' || e.kind === 'gertie');
        if (farmer) world.fx.bubble(farmer, STR.POP_EW_VEGAN, 2.2);
      }
    },

    // -- smashing ----------------------------------------------------------------------
    // A direct smash from the turkey (chain ring 0).
    smashDirect(world, item) {
      this.beginChain(world);
      this.smashItem(world, item, true);
    },
    // A smash caused by something already moving (chain ring +1).
    smashChained(world, item) {
      const chain = this.beginChain(world);
      chain.rings += 1;
      this.smashItem(world, item, false);
      if (chain.rings >= CFG.CHAIN_FOWLPLAY_MIN) this.fowlPlay(world, item.x, item.y);
    },
    fowlPlay(world, x, y) {
      if (this.chain && this.chain.fowlPlayed) return;
      if (this.chain) this.chain.fowlPlayed = true;
      world.fx.popup(pick(world.rng, STR.POP_CHAIN), x, y - 70, { big: true });
      world.fx.shake(CFG.SHAKE_DUR, CFG.SHAKE_MAX);
      world.fx.sfx('chain');
    },

    smashItem(world, item, direct) {
      if (!item.alive) return;
      item.alive = false;
      item.respawnT = CFG.PROP_RESPAWN;
      const mult = this.chainMult();
      const score = world.score;
      const fx = world.fx;
      if (item.type === 'hay') {
        score.onSmash(world, CFG.PTS_HAY, item.x, item.y, mult);
        fx.hayPuff(item.x, item.y);
        for (const e of world.enemies) {
          if (e.kind === 'tractor' || e.kind === 'runaway') continue;
          if (dist(item.x, item.y, e.x, e.y) < CFG.HAY_BLIND_RADIUS) {
            e.blindT = Math.max(e.blindT || 0, CFG.HAY_BLIND_DUR);
          }
        }
      } else if (item.type === 'pumpkin') {
        score.onSmash(world, CFG.PTS_PUMPKIN, item.x, item.y, mult);
        // Pumpkins roll along the smash direction and keep the chain alive.
        const dirA = world.turkey.face;
        for (let i = 0; i < CFG.PUMPKIN_COUNT; i++) {
          const a = dirA + (i - (CFG.PUMPKIN_COUNT - 1) / 2) * 0.42;
          this.pumpkins.push({
            x: item.x, y: item.y,
            vx: Math.cos(a) * CFG.PUMPKIN_SPEED,
            vy: Math.sin(a) * CFG.PUMPKIN_SPEED,
            left: CFG.PUMPKIN_RANGE,
          });
        }
        fx.pumpkinBits(item.x, item.y);
      } else if (item.type === 'bucket') {
        score.onSmash(world, CFG.PTS_BUCKET, item.x, item.y, mult);
        this.puddles.push({ x: item.x, y: item.y, r: CFG.PUDDLE_RADIUS, t: CFG.PUDDLE_LIFETIME, kind: 'water' });
        fx.splash(item.x, item.y);
      } else if (item.type === 'coop') {
        score.onSmash(world, CFG.PTS_COOP, item.x, item.y, mult);
        score.noteCoopSmashed(world);
        for (let i = 0; i < CFG.CHICKEN_COUNT; i++) {
          const a = world.rng() * Math.PI * 2;
          this.chickens.push({
            x: item.x, y: item.y,
            vx: Math.cos(a) * randRange(world.rng, 90, 190),
            vy: Math.sin(a) * randRange(world.rng, 90, 190),
            t: CFG.CHICKEN_DISTRACT_DUR + 2,
          });
        }
        for (const e of world.enemies) {
          if (e.kind === 'fred' || e.kind === 'fredjr' || e.kind === 'gertie') {
            e.distractedT = Math.max(e.distractedT || 0, CFG.CHICKEN_DISTRACT_DUR);
          }
        }
        fx.featherBurst(item.x, item.y, 6, false);
      } else if (item.type === 'tractorProp') {
        score.onSmash(world, CFG.PTS_TRACTOR_PROP, item.x, item.y, mult);
        const dirSign = world.turkey.x < item.x ? 1 : -1;
        world.enemiesModule.spawnRunawayTractor(world, item.x, item.y, dirSign);
        fx.hayPuff(item.x, item.y);
      }
      void direct;
    },

    // -- per-frame ------------------------------------------------------------------------
    update(world, dt) {
      const t = world.turkey;

      // Chain lifetime: a chain with nothing moving for a beat is over.
      if (this.chain) {
        this.chain.t -= dt;
        if (this.chain.t <= 0 && this.pumpkins.length === 0) this.chain = null;
        else if (this.pumpkins.length > 0) this.chain.t = Math.max(this.chain.t, 0.4);
      }

      // Respawn smashed props so the yard stays playable late in the run.
      for (const item of this.items) {
        item.wobble += dt;
        if (!item.alive) {
          item.respawnT -= dt;
          if (item.respawnT <= 0) item.alive = true;
        }
      }

      // Turkey vs props: dash (or turbo) smashes, walking just bumps off.
      if (!t.dead) {
        for (const item of this.items) {
          if (!item.alive) continue;
          const d = dist(t.x, t.y, item.x, item.y);
          if (d < t.radius + item.r - 8) {
            const canSmash = (t.isDashing() || t.turboT > 0) &&
              (t.freak >= CFG.SMASH_FREAK_MIN || t.turboT > 0);
            if (canSmash) {
              this.smashDirect(world, item);
            } else {
              // Soft push-out: props never trap the turkey.
              const push = (t.radius + item.r - 8) - d;
              const nx = d > 0.01 ? (t.x - item.x) / d : 1;
              const ny = d > 0.01 ? (t.y - item.y) / d : 0;
              t.x += nx * push;
              t.y += ny * push;
              if (t.isDashing() && t.freak < CFG.SMASH_FREAK_MIN) {
                t.dashT = 0; // bounce: the dash dies on the prop
                world.fx.sfx('thud');
              }
            }
          }
        }
      }

      // Rolling pumpkins.
      for (let i = this.pumpkins.length - 1; i >= 0; i--) {
        const p = this.pumpkins[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const step = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dt;
        p.left -= step;
        let consumed = false;
        for (const e of world.enemies) {
          if (e.kind === 'tractor' || e.kind === 'runaway') continue;
          if (e.state === 'flying' || e.state === 'gone') continue;
          if (dist(p.x, p.y, e.x, e.y) < e.radius + 16) {
            world.enemiesModule.stunEnemy(e, CFG.PUMPKIN_STUN_DUR);
            world.score.addBase(world, CFG.PTS_PUMPKIN, e.x, e.y - 34);
            world.score.stats.pumpkinsWeaponized += 1;
            if (this.chain) {
              this.chain.pumpkinStuns += 1;
              if (this.chain.pumpkinStuns >= 3) {
                world.score.unlockAlmanac(world, 'pumpkin-spice');
              }
            }
            world.fx.pumpkinBits(p.x, p.y);
            consumed = true;
            break;
          }
        }
        if (!consumed) {
          for (const item of this.items) {
            if (item.alive && dist(p.x, p.y, item.x, item.y) < item.r + 14) {
              this.smashChained(world, item);
              consumed = true;
              break;
            }
          }
        }
        if (consumed || p.left <= 0 || p.x < 20 || p.x > CFG.CANVAS_W - 20 ||
            p.y < 110 || p.y > CFG.CANVAS_H - 20) {
          this.pumpkins.splice(i, 1);
        }
      }

      // Chickens: scatter, peck, wander off.
      for (let i = this.chickens.length - 1; i >= 0; i--) {
        const c = this.chickens[i];
        c.t -= dt;
        if (world.rng() < dt * 2.2) {
          const a = world.rng() * Math.PI * 2;
          c.vx = Math.cos(a) * randRange(world.rng, 70, 170);
          c.vy = Math.sin(a) * randRange(world.rng, 70, 170);
        }
        c.x = clamp(c.x + c.vx * dt, 40, CFG.CANVAS_W - 40);
        c.y = clamp(c.y + c.vy * dt, 140, CFG.CANVAS_H - 40);
        if (c.t <= 0) this.chickens.splice(i, 1);
      }

      // Puddles dry up.
      for (let i = this.puddles.length - 1; i >= 0; i--) {
        this.puddles[i].t -= dt;
        if (this.puddles[i].t <= 0) this.puddles.splice(i, 1);
      }

      // Corn pickup.
      for (let i = this.corns.length - 1; i >= 0; i--) {
        const c = this.corns[i];
        if (c.gold) {
          c.t -= dt;
          if (c.t <= 0) { this.corns.splice(i, 1); continue; }
        }
        if (!t.dead && dist(t.x, t.y, c.x, c.y) < t.radius + 15) {
          if (c.gold) {
            world.score.addBase(world, CFG.PTS_GOLD_CORN, c.x, c.y - 18);
            world.score.stats.goldCornEaten += 1;
          } else {
            world.score.addBase(world, CFG.PTS_CORN, c.x, c.y - 18);
            world.score.stats.cornEaten += 1;
          }
          world.fx.sfx('corn');
          this.corns.splice(i, 1);
        }
      }

      // Power-up pickup / expiry.
      if (this.powerup) {
        this.powerup.t -= dt;
        if (this.powerup.t <= 0) {
          this.powerup = null;
        } else if (!t.dead && dist(t.x, t.y, this.powerup.x, this.powerup.y) < t.radius + 18) {
          const type = this.powerup.type;
          this.powerup = null;
          this.applyPowerup(world, type);
        }
      }

      // Decoy lifetime.
      if (this.decoy) {
        this.decoy.t -= dt;
        if (this.decoy.t <= 0) this.decoy = null;
      }
    },
  };
  return props;
}
