// Ember Isle — tuning. Every balance number lives here so a balance
// pass touches one file. Fresh build; values re-derived from the design
// brief (3 days, 2 minutes per day, gather -> build -> survive the night).
export const STEP = 1 / 60;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const BEST_KEY = 'ember-isle-best';
export const SHAKE_KEY = 'ember-shake';

// Island: a grass disc ringed by sand, set in open water.
export const WORLD_RADIUS = 1150;
export const SAND_RADIUS = 980;
export const GRASS_RADIUS = 830;

// A full day is two minutes: dawn, day, dusk, then night.
export const DAY_LENGTH = 120;
export const DAWN_END = 12;
export const DAY_END = 72;
export const DUSK_END = 88;
export const WIN_DAYS = 3;

export const PLAYER = {
  radius: 16,
  walkSpeed: 205,
  sprintSpeed: 285,
  sprintHunger: 6, // extra hunger per minute while sprinting
  swingReach: 58,
  swingArc: 1.9, // radians of aim tolerance around the swing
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
  fireFear: 150, // distance from a fire a wisp will not cross
  torchFear: 95,
  maxNight: 6,
  spawnInterval: 7,
  firstNightAt: 1,
  burnPerSecond: 26, // damage a wisp takes standing in firelight
  hp: 50,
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

export const RESPAWN = {
  treeSeconds: 90,
  rockSeconds: 120,
  minPlayerDistance: 320, // regrow only while the player is this far away
};

export const HUNGER_WARN = { low: 30, critical: 15 };

export const SCORES = { day: 100, wisp: 25, structure: 50, gathered: 1 };

export const RESOURCES = {
  treeHits: 3,
  treeWood: 5, // total wood from a felled palm (1 per chop + the rest on fell)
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

// Camera feel: exponential smoothing, a deadzone the player can wander in,
// and look-ahead in the direction of travel.
export const CAMERA = {
  smoothRate: 5.5,
  deadzone: 26,
  lookAhead: 46,
  maxShakeX: 12,
  maxShakeY: 8,
};

// Game-feel tiers: trauma added, hit-stop ms, particle count.
export const FEEL = {
  chop: { trauma: 0.4, hitStopMs: 45, particles: 8 },
  hurt: { trauma: 0.7, hitStopMs: 90, particles: 16 },
  banish: { trauma: 0.8, hitStopMs: 120, particles: 24 },
  craft: { trauma: 0.15, hitStopMs: 0, particles: 6 },
  pickup: { trauma: 0.12, hitStopMs: 0, particles: 4 },
  eat: { trauma: 0.1, hitStopMs: 0, particles: 3 },
};
export const MAX_PARTICLES = 240;
