// Score module: points, the GOBBLE MULTIPLIER, combo milestones, run stats,
// end-of-run settlement and ranks, the Turkey Almanac, and the local high
// score. Every scoring rule from the design lives here and nowhere else.

import { CFG } from './config.js';
import { STR, ALMANAC } from './strings.js';
import { pick } from './utils.js';

const LS_HIGH = 'gobbleGetaway.highScore';
const LS_ALMANAC = 'gobbleGetaway.almanac';
const LS_COOPS = 'gobbleGetaway.coopsTotal';

function lsGet(key, fallback) {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch (err) {
    return fallback;
  }
}

function lsSet(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) { /* private mode: the game still runs */ }
}

// The locked close-call formula: 300 + (18 - d) * 40 for 0 <= d <= 18.
// (d = 0 -> 1020, d = 18 -> 300.)
export function closeCallPoints(d) {
  if (d < 0 || d > CFG.CLOSECALL_DIST) return 0;
  return CFG.PTS_CLOSECALL_BASE + (CFG.CLOSECALL_DIST - d) * CFG.PTS_CLOSECALL_PER_PX;
}

export function createScore() {
  return {
    points: 0,
    mult: CFG.MULT_START,
    combo: 0,
    bestCombo: 0,
    lastGainAt: -10,
    survivalCarry: 0,
    settled: false,
    isNewHigh: false,
    stats: {
      closeCalls: 0,
      perfects: 0,
      lastSeconds: 0,
      smashes: 0,
      farmersFlattened: 0,
      pumpkinsWeaponized: 0,
      feathersLost: 0,
      cornEaten: 0,
      goldCornEaten: 0,
      closeCallStreak: 0,
      bestStreak: 0,
      chainPumpkinStuns: 0,
      survived: 0,
      escaped: false,
    },
    high: lsGet(LS_HIGH, 0),
    almanacUnlocked: new Set(lsGet(LS_ALMANAC, [])),
    coopsTotal: lsGet(LS_COOPS, 0),
    settlement: null,

    // --- core adders ------------------------------------------------------
    // Base points run through the multiplier (and the TURBO bonus). Flat
    // points (milestones, settlement lines) do not.
    addBase(world, base, x, y, opts = {}) {
      let mult = this.mult;
      if (world.turkey.turboT > 0) mult *= CFG.TURBO_SCORE_MULT;
      const gained = Math.round(base * mult);
      this.points += gained;
      if (x !== undefined && x !== null) {
        world.fx.floater('+' + gained, x, y, opts.small ? 'small' : 'mid');
      }
      return gained;
    },
    addFlat(world, n) {
      this.points += n;
      return n;
    },
    bumpCombo(world, by = 1) {
      this.combo += by;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      const idx = CFG.COMBO_MILESTONES.indexOf(this.combo);
      if (idx >= 0) {
        const pts = CFG.COMBO_MILESTONE_PTS[idx];
        this.addFlat(world, pts);
        world.fx.popup(STR.COMBO_MILESTONES[this.combo],
          world.turkey.x, world.turkey.y - 84, { big: true });
        world.fx.floater('+' + pts, world.turkey.x, world.turkey.y - 46, 'mid');
      }
    },
    gainMult(world, amount) {
      this.mult = Math.min(CFG.MULT_MAX, this.mult + amount);
      this.lastGainAt = world.time;
    },

    // --- events -------------------------------------------------------------
    onCloseCall(world, d, hx, hy, lastSecond) {
      const t = world.turkey;
      const perfect = d <= CFG.PERFECT_DIST;
      let base = closeCallPoints(d);
      if (lastSecond) base += CFG.PTS_LAST_SECOND;
      this.addBase(world, base, t.x, t.y - 52);
      this.gainMult(world, CFG.MULT_ADD_CLOSECALL);
      this.bumpCombo(world);
      this.stats.closeCalls += 1;
      if (perfect) this.stats.perfects += 1;
      if (lastSecond) this.stats.lastSeconds += 1;

      // Freak-out comes ONLY from close calls (design lock).
      if (t.turboT <= 0) {
        t.freak = Math.min(CFG.FREAK_MAX, t.freak + CFG.FREAK_PER_CLOSECALL);
      }

      // The three feedbacks, always together: slow motion, white flash,
      // feathers torn loose. Plus the popup word.
      world.triggerSlowmo(perfect ? CFG.SLOWMO_PERFECT_DUR : CFG.SLOWMO_CLOSE_DUR);
      world.fx.flash(perfect ? 0.35 : 0.25);
      const feathers = 1 + Math.floor(world.rng() * 3);
      world.fx.featherBurst(t.x, t.y, feathers, false);
      if (lastSecond) {
        world.fx.popup(STR.POP_LAST_SECOND, t.x, t.y - 78, { big: true });
      } else if (perfect) {
        world.fx.popup(pick(world.rng, STR.POP_PERFECT), t.x, t.y - 78, { big: true });
      } else {
        world.fx.popup(pick(world.rng, STR.POP_CLOSE_CALL), t.x, t.y - 78, { big: true });
      }
      world.fx.sfx(perfect ? 'perfect' : 'close');

      // Streaks: FEATHER STORM at 3, BUTTERBALL OF STEEL at 10, no hit between.
      this.stats.closeCallStreak += 1;
      if (this.stats.closeCallStreak > this.stats.bestStreak) {
        this.stats.bestStreak = this.stats.closeCallStreak;
      }
      if (this.stats.closeCallStreak === CFG.FEATHER_STORM_STREAK) {
        this.addBase(world, CFG.PTS_FEATHER_STORM, t.x, t.y - 100);
        world.fx.popup(STR.POP_FEATHER_STORM, t.x, t.y - 108, { big: true });
        world.fx.featherStorm();
      }
      if (this.stats.closeCallStreak >= 10) {
        this.unlockAlmanac(world, 'butterball');
      }
      if (t.tofuT > 0) this.unlockAlmanac(world, 'tofurkey-trickery');
      void hx; void hy;
    },

    onSmash(world, basePoints, x, y, chainMult) {
      this.addBase(world, Math.round(basePoints * chainMult), x, y - 30);
      this.gainMult(world, CFG.MULT_ADD_SMASH);
      this.bumpCombo(world);
      this.stats.smashes += 1;
    },

    onFriendlyFire(world, x, y, victim) {
      this.addBase(world, CFG.PTS_FRIENDLY_FIRE, x, y - 40);
      this.gainMult(world, CFG.MULT_ADD_FRIENDLY);
      this.bumpCombo(world);
      this.stats.farmersFlattened += 1;
      world.fx.popup(STR.POP_FRIENDLY_FIRE, x, y - 76, { big: true });
      if (victim && victim.kind === 'fred') {
        this.unlockAlmanac(world, 'tractor-beam');
      }
    },

    onTurboRam(world, enemy) {
      this.addBase(world, CFG.PTS_TURBO_RAM, enemy.x, enemy.y - 40);
      this.stats.farmersFlattened += 1;
      this.bumpCombo(world);
    },

    onChefsKiss(world, x, y) {
      this.addBase(world, CFG.PTS_CHEFS_KISS, x, y - 50);
      world.fx.popup(STR.POP_CHEFS_KISS, x, y - 84, { big: true });
      this.unlockAlmanac(world, 'chefs-kiss');
    },

    onHit(world) {
      // Multiplier halves, rounded down to the nearest 0.5, floored at 1.
      this.mult = Math.max(CFG.MULT_START, Math.floor((this.mult * 0.5) / 0.5) * 0.5);
      this.combo = 0;
      this.stats.closeCallStreak = 0;
      this.stats.feathersLost += 1;
      void world;
    },

    // --- per-frame ------------------------------------------------------------
    update(world, dt) {
      // Survival points tick in, never multiplied.
      this.survivalCarry += CFG.PTS_SURVIVE_PER_SEC * dt;
      const whole = Math.floor(this.survivalCarry);
      if (whole > 0) {
        this.points += whole;
        this.survivalCarry -= whole;
      }
      this.stats.survived = world.time;
      // Multiplier decay: nothing gained for DECAY_DELAY seconds, then it
      // bleeds away at DECAY_RATE per second down to the floor.
      if (world.time - this.lastGainAt > CFG.MULT_DECAY_DELAY && this.mult > CFG.MULT_START) {
        this.mult = Math.max(CFG.MULT_START, this.mult - CFG.MULT_DECAY_RATE * dt);
      }
    },

    noteCoopSmashed(world) {
      this.coopsTotal += 1;
      lsSet(LS_COOPS, this.coopsTotal);
      if (this.coopsTotal >= 3) this.unlockAlmanac(world, 'chicken-run');
    },

    // --- almanac ------------------------------------------------------------------
    unlockAlmanac(world, id) {
      if (this.almanacUnlocked.has(id)) return;
      this.almanacUnlocked.add(id);
      lsSet(LS_ALMANAC, [...this.almanacUnlocked]);
      const entry = ALMANAC.find((a) => a.id === id);
      if (entry) world.fx.almanacToast(entry);
    },

    // --- settlement ------------------------------------------------------------------
    rankFor(points, escaped) {
      let rank = 'D';
      if (points >= CFG.RANK_S) rank = 'S';
      else if (points >= CFG.RANK_A) rank = 'A';
      else if (points >= CFG.RANK_B) rank = 'B';
      else if (points >= CFG.RANK_C) rank = 'C';
      if (!escaped && (rank === 'S' || rank === 'A')) rank = 'B'; // no escape, no glory
      return rank;
    },

    settle(world, escaped) {
      if (this.settled) return this.settlement;
      this.settled = true;
      this.stats.escaped = escaped;
      const t = world.turkey;
      const lines = [];
      if (escaped) {
        lines.push({ label: STR.STAT_ESCAPE_BONUS, value: CFG.END_ESCAPE_BONUS });
        lines.push({ label: STR.STAT_FEATHER_BONUS, value: t.feathers * CFG.END_PER_FEATHER });
      }
      lines.push({ label: STR.STAT_COMBO_BONUS, value: this.bestCombo * CFG.END_PER_COMBO });
      lines.push({ label: STR.STAT_CLOSECALL_BONUS, value: this.stats.closeCalls * CFG.END_PER_CLOSECALL });
      let bonus = 0;
      for (const line of lines) bonus += line.value;
      this.points += bonus;

      // End-of-run almanac checks.
      if (this.stats.cornEaten === 0 && this.stats.survived >= 20) {
        this.unlockAlmanac(world, 'corn-free');
      }
      if (escaped && t.feathers === 1) {
        this.unlockAlmanac(world, 'bald-eagle');
      }
      const rank = this.rankFor(this.points, escaped);
      if (rank === 'S') this.unlockAlmanac(world, 'the-pardon');

      this.isNewHigh = this.points > this.high;
      if (this.isNewHigh) {
        this.high = this.points;
        lsSet(LS_HIGH, this.high);
      }
      this.settlement = {
        escaped,
        rank,
        rankLabel: STR.RANKS[rank],
        lines,
        total: this.points,
        soClose: !escaped && this.stats.survived >= CFG.SO_CLOSE_TIME,
      };
      return this.settlement;
    },
  };
}
