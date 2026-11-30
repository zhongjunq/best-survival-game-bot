// Emberwild tuning: every number that shapes how the game feels lives here.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = {
  width: 2600,
  height: 2600,
  seed: 20261130,
  trees: 95,
  rocks: 52,
  bushes: 38,
  grassTufts: 85,
};

export const PLAYER = {
  radius: 16,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains from full to empty in about four minutes of play.
  hungerDrain: 100 / 240,
  // Starving costs health; a lit campfire nearby heals a fed player.
  starveDamage: 2.5,
  fireHeal: 2.0,
  gatherRange: 78,
  attackRange: 84,
  attackDamage: 25,
  attackCooldown: 0.45,
};

export const GATHER = {
  treeHits: 3,
  treeYield: 3,
  rockHits: 3,
  rockYield: 2,
  bushHits: 1,
  bushYield: 2,
  grassHits: 1,
  grassYield: 1,
  // Seconds of holding the tool on a resource before one hit lands.
  hitTime: 0.55,
};

// One full day: 150 seconds. Day is safe, dusk warns, night hunts, dawn frees.
export const DAY = {
  length: 150,
  dayEnd: 0.55,
  duskEnd: 0.66,
  nightEnd: 0.94,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  wall: { wood: 4, label: 'Wooden Wall' },
  shelter: { wood: 6, fiber: 4, label: 'Shelter' },
};

export const FIRE = {
  lightRadius: 230,
  rainRadius: 175,
  wolfBurn: 7,
  // A wolf keeps this far from a lit fire unless it is desperate.
  wolfKeepOut: 150,
  cookSeconds: 3,
};

export const WOLF = {
  hp: 50,
  speed: 128,
  radius: 15,
  biteDamage: 12,
  biteCooldown: 1.1,
  // How many hunt on night one, and how many more each night after.
  basePack: 2,
  perNight: 1,
};

export const WALL = { hp: 40 };

export const FOOD = {
  berry: { hunger: 18, health: 0, label: 'Berries' },
  cookedMeat: { hunger: 45, health: 8, label: 'Cooked Meat' },
  rawMeat: { hunger: 8, health: -5, label: 'Raw Meat' },
};

export const ITEMS = [
  { id: 'wood', label: 'Wood', key: '1' },
  { id: 'stone', label: 'Stone', key: '2' },
  { id: 'berries', label: 'Berries', key: '3' },
  { id: 'fiber', label: 'Fiber', key: '4' },
  { id: 'rawMeat', label: 'Raw Meat', key: '5' },
  { id: 'cookedMeat', label: 'Cooked Meat', key: '6' },
];
