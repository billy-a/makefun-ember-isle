// Ember Isle tuning: every number the game balances on lives here, so a
// balance pass edits one file and nothing else.
export const STEP = 1 / 60;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const BEST_KEY = 'ember-isle-best';

// The island is a rough disc of grass ringed by sand, set in water.
export const WORLD_RADIUS = 1150;
export const SAND_RADIUS = 980;
export const GRASS_RADIUS = 830;

// A full day lasts two minutes of play: dawn, day, dusk, then night.
export const DAY_LENGTH = 120;
export const DAWN_END = 12;
export const DAY_END = 72;
export const DUSK_END = 88;
export const WIN_DAYS = 3;

export const PLAYER = {
  radius: 16,
  walkSpeed: 205,
  sprintSpeed: 285,
  sprintHunger: 6,
  swingReach: 58,
  swingArc: 1.9,
  swingCooldown: 0.38,
  gatherReach: 64,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.55,
  nightHunger: 0.9,
  starveDamage: 2.5,
  healNearFire: 1.6,
  healNearShelter: 2.6,
  berryFood: 14,
  mealFood: 42,
  mealHeal: 6,
};

export const WISP = {
  radius: 15,
  speed: 118,
  touchDamage: 12,
  touchCooldown: 1.1,
  fireFear: 150,
  torchFear: 95,
  maxNight: 6,
  spawnInterval: 7,
  firstNightAt: 1,
};

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, frond: 6 },
  torch: { wood: 2, frond: 1 },
  meal: { berry: 1 },
};
export const TORCH_SECONDS = 75;
export const FIRE_LIGHT = 210;
export const TORCH_LIGHT = 150;
export const SHELTER_HEAL_RADIUS = 130;

export const SCORES = {
  day: 100,
  wisp: 25,
  structure: 50,
  gathered: 1,
};

export const RESOURCES = {
  treeHits: 3,
  treeWood: 5,
  treeFronds: 2,
  rockHits: 3,
  rockStone: 4,
  bushBerries: 2,
  bushRegrow: 55,
  driftWood: 2,
};

export const COUNTS = {
  trees: 26,
  rocks: 14,
  bushes: 12,
  driftwood: 9,
  flowers: 40,
  grassTufts: 220,
};
