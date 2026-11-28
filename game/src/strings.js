// Every word the player reads, in one table. Copy is verbatim from the
// approved design package (section 8); the game never hard-codes text
// anywhere else.

export const STR = {
  TITLE: 'GOBBLE GETAWAY',
  SUBTITLE: 'This Thanksgiving, YOU are not on the menu.',
  START_BUTTON: 'FLY THE COOP',
  LOADING_TIP: 'Brining your courage...',

  TUTORIAL: [
    'Move your mouse. Tom follows. Tom is not smart, but Tom is fast.',
    'SPACE / CLICK to DASH. Panic is a valid strategy.',
    'Red zone = pain. Dodge it by a feather to score BIG.',
    'Closer calls, fatter points. Live dangerously, die... less.',
    'Fill the FREAK-OUT meter, then RIGHT-CLICK to GOBBLE.',
    'Smash stuff. The farmer hates property damage more than he loves turkey.',
  ],

  LBL_FREAK: 'FREAK-OUT METER',
  LBL_FEATHERS: 'TAIL FEATHERS',
  LBL_MULT: 'GOBBLE MULTIPLIER',
  LBL_OVEN: 'OVEN TEMP',
  LBL_SCORE: 'SCORE',
  LBL_BEST: 'BEST',
  LBL_TIME: 'ESCAPE IN',
  LBL_ALMANAC: 'TURKEY ALMANAC',
  NOT_READY: 'FREAK-OUT METER NOT FULL!',
  PAUSED: 'PAUSED',
  PAUSED_HINT: 'P / Esc to resume',

  POP_CLOSE_CALL: ['CLOSE CALL!', 'BY A FEATHER!', 'NOT TODAY, FRED!'],
  POP_PERFECT: ['PERFECT DODGE!', 'MATRIX MODE: POULTRY EDITION'],
  POP_LAST_SECOND: 'LAST-SECOND LEGEND!',
  POP_FEATHER_STORM: 'FEATHER STORM!',
  POP_CHAIN: ['FOWL PLAY!', 'CHAIN REACTION!', 'BARNAGEDDON!'],
  POP_TURBO: ['TURBO TURKEY!', 'GOBBLE MODE: ENGAGED'],
  POP_FRIENDLY_FIRE: 'FRIENDLY FIRE, UNFRIENDLY FARMER!',
  POP_CHEFS_KISS: "CHEF'S KISS!",
  POP_HURT: "OUCH! THAT'S MY GOOD SIDE!",
  POP_EW_VEGAN: 'Ew, vegan',

  COMBO_MILESTONES: {
    10: '10 COMBO — POULTRY IN MOTION!',
    25: '25 COMBO — WINGIN\' IT!',
    50: '50 COMBO — UNSTUFFABLE!',
  },

  LINES_FRED: [
    'Get back here, Mr. Drumstick!',
    'Mama wants a 20-pounder!',
    'I\'ve got a fork with your name on it!',
    'Hold still, I just wanna... hug you. With this net.',
  ],
  LINES_GERTIE: [
    'Back in my day, turkeys came quietly!',
    'This rolling pin has seen WARS.',
    'Eat your vegetables? No. Eat the TURKEY.',
  ],
  LINES_CHEF: [
    'Ze oven, she is ready!',
    'Hon hon — you will be magnifique with cranberry!',
    'Stop running, you are ruining ze marinade!',
  ],
  LINES_DOG: [
    'Woof! (Sorry, buddy.)',
    'Bark! (I just want the leftovers.)',
  ],
  LINES_TURKEY: [
    'I\'m too young to be gravy!',
    'Pardon ME? No? Okay, RUN.',
    'Stuffing goes IN things. Not ME.',
    'Cardio: the original Thanksgiving tradition.',
  ],

  BANNER_TRACTOR: 'TRACTOR INCOMING! (No brakes. Never had brakes.)',
  BANNER_GERTIE: "GRANDMA'S AWAKE",
  BANNER_NIGHT: 'NIGHT FALLS. SO DO FARMERS.',
  BANNER_DINNER_30: 'DINNER IS IN 30 SECONDS',
  BANNER_FINALE: 'THE OVEN IS PREHEATED',
  BANNER_GATE: 'GATE OPENING — RUN, TOM, RUN!',

  BARN_SIGN: 'THANKSGIVING SPECIAL',

  RANKS: {
    S: 'PRESIDENTIALLY PARDONED',
    A: 'FREE-RANGE LEGEND',
    B: 'ALMOST LEFTOVERS',
    C: 'LIGHTLY BASTED',
    D: 'WELL DONE (Literally.)',
  },

  WIN_TITLE: 'YOU ESCAPED!',
  WIN_SUB: "The family is having tofu. You're having freedom.",
  LOSE_TITLE: "YOU'RE DINNER.",
  LOSE_SUB: 'Served at 425°F with a side of regret.',
  SO_CLOSE: "SO CLOSE. Grandma says 'better luck next Thanksgiving.'",

  STAT_CLOSE_CALLS: 'Close Calls',
  STAT_BEST_COMBO: 'Best Combo',
  STAT_FARMERS_FLATTENED: 'Farmers Flattened',
  STAT_PUMPKINS: 'Pumpkins Weaponized',
  STAT_FEATHERS_LOST: 'Feathers Lost',
  STAT_ESCAPE_BONUS: 'Escape Bonus',
  STAT_FEATHER_BONUS: 'Feathers Kept',
  STAT_COMBO_BONUS: 'Combo Bonus',
  STAT_CLOSECALL_BONUS: 'Close Call Bonus',

  BTN_AGAIN: 'GOBBLE AGAIN',
  BTN_MENU: 'WALK OF SHAME (Menu)',
  NEW_HIGH: 'NEW HIGH SCORE — Pass the bragging rights!',
};

// Turkey Almanac: id -> [title, description, hint about its condition].
// Conditions are checked by the score module; titles/descriptions verbatim.
export const ALMANAC = [
  { id: 'chefs-kiss', title: "CHEF'S KISS", desc: 'He finally tasted his own cooking.' },
  { id: 'tractor-beam', title: 'TRACTOR BEAM', desc: 'Fred is now a hood ornament.' },
  { id: 'corn-free', title: 'CORN-FREE DIET', desc: 'Gluten-free, corn-free, farmer-free.' },
  { id: 'chicken-run', title: 'CHICKEN RUN', desc: 'Distraction is a family business.' },
  { id: 'tofurkey-trickery', title: 'TOFURKEY TRICKERY', desc: "Even the farmer won't touch that." },
  { id: 'bald-eagle', title: 'BALD EAGLE', desc: "Technically, you're a bald turkey now." },
  { id: 'butterball', title: 'BUTTERBALL OF STEEL', desc: 'Smooth. Unbreakable. Slightly greasy.' },
  { id: 'cold-turkey', title: 'COLD TURKEY', desc: 'You quit moving. Bold. Stupid, but bold.' },
  { id: 'pumpkin-spice', title: 'PUMPKIN SPICE & EVERYTHING NICE', desc: 'Seasonal. Lethal.' },
  { id: 'scarecrow-friend', title: "SCARECROW'S FRIEND", desc: "He's been watching you. He's rooting for you." },
  { id: 'the-pardon', title: 'THE PARDON', desc: 'Signed, sealed, and NOT delivered to the table.' },
];
