// GOBBLE GETAWAY — every tunable number in one place.
//
// Locked by the design (never change): CLOSECALL_DIST, PERFECT_DIST,
// SLOWMO_SCALE, SLOWMO_CLOSE_DUR, FREAK_PER_CLOSECALL, FREAK_MAX,
// PTS_CLOSECALL_BASE, PTS_CLOSECALL_PER_PX, MULT_MAX, MAX_FEATHERS,
// MATCH_DURATION, T_FINALE, RANK_* and the 1280x800 canvas.
// Everything else may be tuned at most ±20% and every change must be logged.

export const CFG = {
  // --- Game ---------------------------------------------------------------
  CANVAS_W: 1280,
  CANVAS_H: 800,
  TICK_HZ: 60,
  MATCH_DURATION: 90,          // locked
  SLOWMO_SCALE: 0.3,           // locked
  SLOWMO_CLOSE_DUR: 0.35,      // locked, real seconds
  SLOWMO_PERFECT_DUR: 0.5,     // locked

  // --- Turkey -------------------------------------------------------------
  TURKEY_RADIUS: 22,           // collision circle; the tail fan never collides
  MOVE_SPEED: 300,
  MOVE_ACCEL: 1800,
  STOP_RADIUS: 8,
  DASH_DIST: 170,
  DASH_TIME: 0.18,
  DASH_COOLDOWN: 1.2,
  DASH_IFRAME: 0.12,
  MAX_FEATHERS: 3,              // locked — lives, drawn on the turkey itself
  HIT_IFRAME: 1.5,
  FREAK_MAX: 100,               // locked
  FREAK_PER_CLOSECALL: 25,      // locked
  SMASH_FREAK_MIN: 25,
  TURBO_DUR: 6,
  TURBO_SPEED_MULT: 1.6,
  TURBO_SCORE_MULT: 1.5,

  // --- Enemies --------------------------------------------------------------
  FRED_SPEED: 150,
  FRED_SPEED_BOOST_30S: 1.15,
  FRED_POKE_TELEGRAPH: 0.69,
  FRED_POKE_HALF_ANGLE: Math.PI / 4, // 90 degree sector
  FRED_POKE_RADIUS: 110,
  FRED_POKE_RANGE: 165,              // start a poke when closer than this
  FRED_POKE_COOLDOWN: 1.8,
  NET_LEAD_TIME: 0.8,
  NET_RADIUS: 70,
  NET_TELEGRAPH: 1.15,
  NET_LUNGE_DIST: 260,
  NET_COOLDOWN: 3.5,
  NET_RANGE: 380,                    // start a net throw when closer than this
  GERTIE_SPEED: 120,
  GERTIE_SPIN_RADIUS: 140,
  GERTIE_CHARGE: 1.04,
  GERTIE_SPIN_DUR: 1.2,
  GERTIE_RANGE: 185,
  GERTIE_COOLDOWN: 3.2,
  TRACTOR_SPEED: 900,
  TRACTOR_LANE_W: 120,
  TRACTOR_TELEGRAPH: 1.38,
  DOG_SPEED: 400,
  DOG_CHASE_SPEED: 265,
  DOG_TELEGRAPH: 0.58,
  DOG_POUNCE_TIME: 0.35,
  DOG_POUNCE_RADIUS: 42,
  DOG_RANGE: 235,
  DOG_COOLDOWN: 2.5,
  CHEF_PAN_TELEGRAPH: 1.15,
  CHEF_PAN_RADIUS: 36,
  CHEF_MAX_PANS: 4,
  CHEF_PAN_INTERVAL: 1.35,
  CHEF_FUMBLE_CHANCE: 0.14,          // a pan that lands on the Chef himself
  ENEMY_SHOW_TIME: 2.0,              // new enemies walk, never attack, this long

  // --- Director ---------------------------------------------------------------
  T_NET_UNLOCK: 8,
  T_DOG: 20,
  T_GERTIE: 30,
  T_TRACTOR: 45,
  TRACTOR_INTERVAL: 8,
  TRACTOR_INTERVAL_LATE: 6,          // after 60s
  T_NIGHT_SNOW: 45,
  T_FRED_JR: 60,
  T_FINALE: 75,                      // locked
  T_GATE_START: 82,
  T_GATE_OPEN: 90,
  // Attack pacing per phase: [phaseStart, seconds between telegraph starts]
  ATTACK_PHASES: [
    [0, 2.4], [8, 1.8], [20, 1.6], [30, 1.4],
    [45, 1.2], [60, 0.9], [75, 0.75],
  ],
  MAX_TELEGRAPHS: 3,                 // simultaneous danger zones (4 in finale)
  MAX_TELEGRAPHS_FINALE: 4,
  MAX_RESOLVE_PER_WINDOW: 2,         // resolutions inside any 0.3s window
  FORCE_ATTACK_GAP: 1.5,             // never go longer than this with no telegraph
  SAFE_EXIT_RADIUS: 195,             // a spawn must leave an escape point this far out
  CORN_MAX: 6,
  CORN_RESPAWN: 1.6,
  GOLD_CORN_INTERVAL: 15,
  GOLD_CORN_LIFETIME: 5,
  POWERUP_INTERVAL: 18,
  POWERUP_LIFETIME: 10,
  PROP_RESPAWN: 25,

  // --- Hazards / close calls --------------------------------------------------
  CLOSECALL_DIST: 18,                // locked
  PERFECT_DIST: 6,                   // locked
  NORMAL_DODGE_DIST: 40,
  LAST_SECOND_WINDOW: 0.1,
  FEATHER_STORM_STREAK: 3,

  // --- Props --------------------------------------------------------------------
  HAY_BLIND_DUR: 3,
  HAY_BLIND_RADIUS: 150,
  PUMPKIN_STUN_DUR: 2,
  PUMPKIN_COUNT: 3,                  // pumpkins per pile
  PUMPKIN_SPEED: 430,
  PUMPKIN_RANGE: 300,
  PUDDLE_RADIUS: 90,
  PUDDLE_SLIDE_DUR: 1.5,
  PUDDLE_LIFETIME: 9,
  CHICKEN_COUNT: 6,
  CHICKEN_DISTRACT_DUR: 4,
  CHAIN_STEP_BONUS: 0.5,
  CHAIN_FOWLPLAY_MIN: 4,
  SHAKE_DUR: 0.3,
  GRAVY_DUR: 5,
  DECOY_DUR: 4,
  TOFU_DUR: 4,
  CRANBERRY_RADIUS: 160,
  CRANBERRY_STUN_DUR: 2,

  // --- Score ----------------------------------------------------------------------
  PTS_CORN: 50,
  PTS_GOLD_CORN: 500,
  PTS_NORMAL_DODGE: 30,
  PTS_CLOSECALL_BASE: 300,           // locked
  PTS_CLOSECALL_PER_PX: 40,          // locked
  PTS_LAST_SECOND: 400,
  PTS_FEATHER_STORM: 1000,
  PTS_HAY: 200,
  PTS_PUMPKIN: 300,
  PTS_BUCKET: 150,
  PTS_COOP: 500,
  PTS_TRACTOR_PROP: 1500,
  PTS_FRIENDLY_FIRE: 1200,
  PTS_TURBO_RAM: 1500,
  PTS_CHEFS_KISS: 5000,
  PTS_SURVIVE_PER_SEC: 10,
  PTS_GATE_EARLY: 250,               // touching the gate before it fully opens
  MULT_START: 1.0,
  MULT_MAX: 8.0,                     // locked
  MULT_ADD_CLOSECALL: 0.5,
  MULT_ADD_SMASH: 0.25,
  MULT_ADD_FRIENDLY: 1.0,
  MULT_DECAY_DELAY: 3,
  MULT_DECAY_RATE: 0.5,
  COMBO_MILESTONES: [10, 25, 50],
  COMBO_MILESTONE_PTS: [1000, 3000, 8000],
  END_ESCAPE_BONUS: 5000,
  END_PER_FEATHER: 2000,
  END_PER_COMBO: 100,
  END_PER_CLOSECALL: 200,
  RANK_S: 150000,                    // locked
  RANK_A: 90000,                     // locked
  RANK_B: 45000,                     // locked
  RANK_C: 15000,                     // locked
  SO_CLOSE_TIME: 60,

  // --- Render / UI ------------------------------------------------------------------
  OUTLINE_W: 3,
  OUTLINE: '#3A2A1A',
  WARN_RED: '#FF2E3F',
  WARN_YELLOW: '#FFD23F',
  WARN_ALPHA: 0.4,
  WARN_ALPHA_NIGHT: 0.5,
  UI_GOLD: '#FFC531',
  FEATHERS_PER_CLOSECALL_MIN: 1,
  FEATHERS_PER_CLOSECALL_MAX: 3,
  MAX_PARTICLES: 400,
  MAX_GROUND_FEATHERS: 120,
  MAX_POPUPS: 3,
  FLASH_MAX_ALPHA: 0.35,
  SHAKE_MAX: 6,
  OVEN_TEMP_MAX: 425,
  COLD_TURKEY_IDLE: 3,
  SCARECROW_IDLE: 5,
  SCARECROW_RANGE: 70,
};

// Sky colour keys over match time: [second, colour].
export const SKY_KEYS = [
  [0, '#FFB85C'],
  [45, '#E0607E'],
  [75, '#2B2D5C'],
];

export const PALETTE = {
  outline: '#3A2A1A',          // the one outline colour for everything (was missing: every PALETTE.outline stroke silently fell back to leftover canvas state)
  dirt: '#C8A165',
  dirtSpot: '#B08A50',
  grass: '#7FB347',
  turkeyBody: '#6B3E26',
  turkeyBodyDark: '#54301D',
  turkeyHi: '#925C36',        // Tom's wing / belly secondary fill
  featherA: '#D9542B',
  featherB: '#F2A33A',
  featherC: '#F5D76E',
  wattle: '#E6332A',
  beak: '#F28C28',
  gold: '#FFC531',
  ivory: '#FFF8E7',           // eyes, bright UI text
  overalls: '#3E6FB0',
  shirtRed: '#D8423A',
  skin: '#F2B183',
  beard: '#E8E0D0',
  hat: '#E9C46A',
  dress: '#E77CA5',
  chefWhite: '#F5F1E6',
  dogOrange: '#E8913A',
  dogWhite: '#FFF6EA',
  tractorRed: '#C93A2E',
  barnRed: '#AB5042',
  fence: '#D9CDB3',           // ivory, never bright white
  foliage: '#587D46',         // distant trees / bushes
  straw: '#BDA05F',           // muted hay so it never shouts over Tom
  pumpkin: '#BF793D',         // muted decor pumpkin orange
  hudPanel: '#33283F',        // dark plum HUD panels
  ovenGlow: '#FF7A29',
};
