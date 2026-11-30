// Emberwild's world: the clearing, its trees, rocks and berry bushes, the
// day-night clock, the weather, and everything the player gathers or builds.
import { WORLD, DAY, GATHER, CRAFT, FIRE, WALL, WOLF } from './config.js';
import { makeRng, randFloat, randInt, randPick, clamp, dist } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';

/** A fresh game state: player in the middle of a clearing, day one dawning. */
export function createWorld() {
  const rng = makeRng(WORLD.seed);
  const state = {
    time: 0,
    day: 1,
    phase: PHASE_DAY,
    raining: false,
    rainSeed: rng(),
    screen: 'title',
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      facing: 1,
      moving: false,
      walkPhase: 0,
      health: 100,
      hunger: 100,
      attackCooldown: 0,
      swing: 0,
      hurtFlash: 0,
      resting: false,
    },
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0, rawMeat: 0, cookedMeat: 0 },
    selectedSlot: 0,
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    floats: [],
    messages: [],
    gatherTarget: null,
    gatherProgress: 0,
    cookProgress: 0,
    stats: { gathered: 0, crafted: 0, wolvesBeaten: 0, daysLived: 0 },
    over: false,
    overReason: '',
    shake: 0,
    fade: 0,
    nightWarned: false,
    dawnChimed: false,
    ground: null,
  };
  scatterResources(state, rng);
  return state;
}

function scatterResources(state, rng) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const place = (kind, count, minR, maxR) => {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 24; tries += 1) {
        const angle = rng() * Math.PI * 2;
        const r = randFloat(rng, minR, maxR);
        x = cx + Math.cos(angle) * r;
        y = cy + Math.sin(angle) * r;
        if (x > 70 && x < WORLD.width - 70 && y > 70 && y < WORLD.height - 70) break;
      }
      const base = { x, y, kind, hp: 1, maxHp: 1, sway: rng() * Math.PI * 2, tint: rng() };
      if (kind === KIND_TREE) { base.hp = GATHER.treeHits; base.maxHp = GATHER.treeHits; }
      if (kind === KIND_ROCK) { base.hp = GATHER.rockHits; base.maxHp = GATHER.rockHits; }
      if (kind === KIND_BUSH) { base.hp = GATHER.bushHits; base.maxHp = GATHER.bushHits; }
      if (kind === KIND_GRASS) { base.hp = GATHER.grassHits; base.maxHp = GATHER.grassHits; }
      state.resources.push(base);
    }
  };
  place(KIND_TREE, WORLD.trees, 180, 1150);
  place(KIND_ROCK, WORLD.rocks, 200, 1150);
  place(KIND_BUSH, WORLD.bushes, 170, 1100);
  place(KIND_GRASS, WORLD.grassTufts, 150, 1150);
  // A few sure things near the spawn clearing so the first minute teaches gathering.
  const near = [
    { kind: KIND_TREE, dx: -120, dy: -60 },
    { kind: KIND_TREE, dx: 130, dy: 40 },
    { kind: KIND_ROCK, dx: -90, dy: 110 },
    { kind: KIND_BUSH, dx: 110, dy: -110 },
    { kind: KIND_GRASS, dx: 60, dy: 130 },
    { kind: KIND_GRASS, dx: -150, dy: 30 },
  ];
  for (const spot of near) {
    const base = { x: cx + spot.dx, y: cy + spot.dy, kind: spot.kind, hp: 1, maxHp: 1, sway: 0, tint: 0.5 };
    if (spot.kind === KIND_TREE) { base.hp = GATHER.treeHits; base.maxHp = GATHER.treeHits; }
    if (spot.kind === KIND_ROCK) { base.hp = GATHER.rockHits; base.maxHp = GATHER.rockHits; }
    state.resources.push(base);
  }
}

/** 0..1 through the current day, and which phase of light we are in. */
export function dayFraction(state) {
  return (state.time % DAY.length) / DAY.length;
}

export function currentPhase(state) {
  const f = dayFraction(state);
  if (f < DAY.dayEnd) return PHASE_DAY;
  if (f < DAY.duskEnd) return PHASE_DUSK;
  if (f < DAY.nightEnd) return PHASE_NIGHT;
  return PHASE_DAWN;
}

/** 0 in full daylight, 1 in the deep of night: drives the lighting overlay. */
export function darkness(state) {
  const f = dayFraction(state);
  if (f < DAY.dayEnd) return 0;
  if (f < DAY.duskEnd) return (f - DAY.dayEnd) / (DAY.duskEnd - DAY.dayEnd) * 0.85;
  if (f < DAY.nightEnd) return 0.85;
  return 0.85 * (1 - (f - DAY.nightEnd) / (1 - DAY.nightEnd));
}

export function phaseLabel(state) {
  const phase = currentPhase(state);
  if (phase === PHASE_DAY) return 'Daylight';
  if (phase === PHASE_DUSK) return 'Dusk — wolves stir';
  if (phase === PHASE_NIGHT) return 'Night';
  return 'Dawn';
}

/** Roll the day's weather when a new day begins: one day in four rains. */
export function rollWeather(state, rng) {
  state.raining = rng() < 0.25;
  state.rainSeed = rng();
}

export function nearestResource(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const r of state.resources) {
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

export function nearestStructure(state, x, y, range, kind) {
  let best = null;
  let bestD = range;
  for (const s of state.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function fireAt(state, x, y) {
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const radius = state.raining ? FIRE.rainRadius : FIRE.lightRadius;
    if (dist(x, y, s.x, s.y) < radius) return s;
  }
  return null;
}

/** One gather hit on `resource`: yields when its hits run out. */
export function strikeResource(state, resource) {
  resource.hp -= 1;
  burstParticles(state, resource.x, resource.y, resource.kind);
  if (resource.hp > 0) return null;
  state.resources.splice(state.resources.indexOf(resource), 1);
  let id = 'wood';
  let amount = GATHER.treeYield;
  if (resource.kind === KIND_ROCK) { id = 'stone'; amount = GATHER.rockYield; }
  if (resource.kind === KIND_BUSH) { id = 'berries'; amount = GATHER.bushYield; }
  if (resource.kind === KIND_GRASS) { id = 'fiber'; amount = GATHER.grassYield; }
  state.inventory[id] += amount;
  state.stats.gathered += amount;
  return { id, amount };
}

export function canAfford(state, recipe) {
  for (const [id, cost] of Object.entries(recipe)) {
    if (id === 'label') continue;
    if ((state.inventory[id] ?? 0) < cost) return false;
  }
  return true;
}

function payFor(state, recipe) {
  for (const [id, cost] of Object.entries(recipe)) {
    if (id === 'label') continue;
    state.inventory[id] -= cost;
  }
}

/** Build `kind` beside the player when the materials are there. */
export function tryBuild(state, kind) {
  const recipe = CRAFT[kind];
  if (!recipe || !canAfford(state, recipe)) return false;
  const p = state.player;
  const angle = p.facing >= 0 ? 0 : Math.PI;
  const bx = clamp(p.x + Math.cos(angle) * 64, 60, WORLD.width - 60);
  const by = clamp(p.y + 30, 60, WORLD.height - 60);
  for (const s of state.structures) {
    if (dist(bx, by, s.x, s.y) < 46) return false;
  }
  payFor(state, recipe);
  const built = { kind, x: bx, y: by, hp: kind === 'wall' ? WALL.hp : 0, maxHp: kind === 'wall' ? WALL.hp : 0, lit: kind === 'campfire', seed: Math.random() };
  state.structures.push(built);
  state.stats.crafted += 1;
  burstParticles(state, bx, by, 'build');
  return true;
}

/** Feed the campfire a log: it burns brighter and longer — or catches again. */
export function feedFire(state, fire) {
  if (state.inventory.wood < 1) return false;
  state.inventory.wood -= 1;
  fire.fuel = (fire.fuel ?? 0) + 45;
  fire.lit = true;
  return true;
}

/** Campfires burn down: a fire with no fuel goes out and must be re-lit. */
export function burnFires(state, dt) {
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    s.fuel = (s.fuel ?? 120) - dt;
    if (s.fuel <= 0) {
      s.lit = false;
      s.fuel = 0;
      addMessage(state, 'The campfire has gone out — feed it a log (E) to bring it back.');
    }
  }
}

export function burstParticles(state, x, y, kind) {
  const colors = {
    tree: ['#7a9e4b', '#5d7f38', '#a8c46a'],
    rock: ['#9aa0a8', '#6f757e', '#c9ced4'],
    bush: ['#c94f5e', '#7a9e4b', '#e07a86'],
    grass: ['#b9c46a', '#8fae4e', '#d6dd8a'],
    build: ['#e8a34c', '#f5c86e', '#c97e2e'],
    hit: ['#ff5a4e', '#ffb347', '#fff3c4'],
  }[kind] ?? ['#ffffff'];
  for (let i = 0; i < 10; i += 1) {
    state.particles.push({
      x, y,
      vx: randFloat(Math.random, -70, 70),
      vy: randFloat(Math.random, -110, -20),
      life: randFloat(Math.random, 0.4, 0.8),
      maxLife: 0.8,
      size: randFloat(Math.random, 2, 5),
      color: randPick(Math.random, colors),
    });
  }
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color ?? '#fff3c4', life: 1.2, maxLife: 1.2 });
}

export function addMessage(state, text, seconds) {
  state.messages.push({ text, life: seconds ?? 4 });
  if (state.messages.length > 3) state.messages.shift();
}

/** How many wolves this night sends, growing with each day survived. */
export function packSize(state) {
  return WOLF.basePack + (state.day - 1) * WOLF.perNight;
}

export function stepParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const f = state.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    state.messages[i].life -= dt;
    if (state.messages[i].life <= 0) state.messages.splice(i, 1);
  }
  if (state.player.hurtFlash > 0) state.player.hurtFlash -= dt * 2;
  if (state.player.swing > 0) state.player.swing -= dt * 3;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
  if (state.fade > 0) state.fade = Math.max(0, state.fade - dt * 0.5);
}
