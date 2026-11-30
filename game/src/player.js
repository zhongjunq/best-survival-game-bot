// The survivor: walking, gathering, eating, swinging the axe, and everything
// the day-night rhythm does to a body (hunger, cold, rest).
import { PLAYER, FOOD, DAY, ITEMS } from './config.js';
import {
  currentPhase, PHASE_DAY, PHASE_NIGHT, PHASE_DUSK, PHASE_DAWN,
  nearestResource, strikeResource, fireAt, nearestStructure,
  addFloat, addMessage, rollWeather, burnFires,
} from './world.js';
import { clamp, dist, makeRng } from './random.js';

export function movePlayer(state, input, dt) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    p.x = clamp(p.x + dx * PLAYER.speed * dt, 24, 2576);
    p.y = clamp(p.y + dy * PLAYER.speed * dt, 24, 2576);
    p.facing = dx !== 0 ? Math.sign(dx) : p.facing;
    p.walkPhase += dt * 11;
  }
  // Walls and campfires are solid; trees and rocks are not (walk under the canopy).
  for (const s of state.structures) {
    const d = dist(p.x, p.y, s.x, s.y);
    const min = s.kind === 'wall' ? 30 : 26;
    if (d < min && d > 0.01) {
      p.x = s.x + ((p.x - s.x) / d) * min;
      p.y = s.y + ((p.y - s.y) / d) * min;
    }
  }
}

/** Hold the tool on the nearest resource (mouse held or E) and strike it. */
export function gatherTick(state, input, dt, sounds) {
  const p = state.player;
  const target = nearestResource(state, p.x, p.y, PLAYER.gatherRange);
  const wantGather = input.action || input.interact;
  if (!wantGather || !target) {
    state.gatherTarget = null;
    state.gatherProgress = 0;
    return;
  }
  // A wolf in axe range takes priority over the nearest tree.
  const wolf = nearestWolf(state, p.x, p.y, PLAYER.attackRange);
  if (wolf && input.action) {
    swingAxe(state, wolf, sounds);
    return;
  }
  if (state.gatherTarget !== target) {
    state.gatherTarget = target;
    state.gatherProgress = 0;
  }
  p.facing = target.x >= p.x ? 1 : -1;
  state.gatherProgress += dt;
  if (state.gatherProgress >= 0.55) {
    state.gatherProgress = 0;
    const got = strikeResource(state, target);
    sounds.chop();
    if (got) {
      const names = { wood: 'Wood', stone: 'Stone', berries: 'Berries', fiber: 'Fiber' };
      addFloat(state, target.x, target.y - 24, `+${got.amount} ${names[got.id]}`, '#ffe9a8');
      sounds.pickup();
      if (state.gatherTarget === target) state.gatherTarget = null;
    }
  }
}

export function nearestWolf(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const w of state.wolves) {
    const d = dist(x, y, w.x, w.y);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}

function swingAxe(state, wolf, sounds) {
  const p = state.player;
  if (p.attackCooldown > 0) return;
  p.attackCooldown = PLAYER.attackCooldown;
  p.swing = 1;
  p.facing = wolf.x >= p.x ? 1 : -1;
  wolf.hp -= PLAYER.attackDamage;
  const d = dist(p.x, p.y, wolf.x, wolf.y) || 1;
  wolf.x += ((wolf.x - p.x) / d) * 26;
  wolf.y += ((wolf.y - p.y) / d) * 26;
  wolf.flash = 1;
  sounds.swing();
  if (wolf.hp <= 0) {
    state.wolves.splice(state.wolves.indexOf(wolf), 1);
    state.inventory.rawMeat += 2;
    state.stats.wolvesBeaten += 1;
    addFloat(state, wolf.x, wolf.y - 20, '+2 Raw Meat', '#ffb347');
    addMessage(state, 'Wolf driven off — its meat is yours. Cook it by the fire.');
    sounds.wolfDie();
  }
}

/** Eat the selected hotbar food, or the first food if none is selected. */
export function eatSelected(state, sounds) {
  const order = ['berries', 'cookedMeat', 'rawMeat'];
  const selected = ITEMS[state.selectedSlot].id;
  const id = order.includes(selected) ? selected : order.find((f) => state.inventory[f] > 0);
  if (!id || state.inventory[id] <= 0) {
    addMessage(state, 'Nothing to eat — gather berries from the bushes.');
    return false;
  }
  const p = state.player;
  const food = FOOD[id === 'berries' ? 'berry' : id];
  state.inventory[id] -= 1;
  p.hunger = clamp(p.hunger + food.hunger, 0, PLAYER.maxHunger);
  p.health = clamp(p.health + food.health, 0, PLAYER.maxHealth);
  addFloat(state, p.x, p.y - 34, food.label === 'Raw Meat' ? 'Raw meat… risky' : `+${food.hunger} hunger`, '#a8e6a1');
  sounds.eat();
  if (id === 'rawMeat') addMessage(state, 'Raw meat fills the belly but not the body. Cook it by a campfire.');
  return true;
}

/** Sleep in the shelter until dawn: safe, but it costs a hungry night. */
export function tryRest(state, sounds) {
  const shelter = nearestStructure(state, state.player.x, state.player.y, 70, 'shelter');
  const p = state.player;
  if (!shelter) return false;
  const phase = currentPhase(state);
  if (phase !== PHASE_NIGHT && phase !== PHASE_DUSK) {
    addMessage(state, 'You can only rest here at night.');
    return false;
  }
  if (p.hunger < 20) {
    addMessage(state, 'Too hungry to sleep — eat something first.');
    return false;
  }
  p.hunger = clamp(p.hunger - 25, 0, PLAYER.maxHunger);
  p.health = clamp(p.health + 30, 0, PLAYER.maxHealth);
  // Fast-forward to the next dawn.
  const f = (state.time % DAY.length) / DAY.length;
  state.time += (1 - f + 0.02) * DAY.length;
  state.wolves.length = 0;
  state.fade = 1;
  addMessage(state, 'You slept through the night. Dawn breaks over Emberwild.');
  sounds.rest();
  return true;
}

/** The body's clock: hunger, starving, fire warmth, cooking, day changes. */
export function bodyTick(state, dt, sounds) {
  const p = state.player;
  const phase = currentPhase(state);
  const before = state.phase;
  state.phase = phase;

  // A new day begins at dawn.
  if (before !== PHASE_DAWN && phase === PHASE_DAWN) {
    state.day += 1;
    state.stats.daysLived = state.day - 1;
    rollWeather(state, makeRng(WORLD_SEED_PLUS_DAY(state)));
    addMessage(state, `Day ${state.day} — the wilds are quiet… for now.`, 5);
    sounds.dayChime();
    // Berry bushes grow back overnight.
    regrowBushes(state);
  }
  if (before !== PHASE_DUSK && phase === PHASE_DUSK && !state.nightWarned) {
    state.nightWarned = true;
    addMessage(state, 'Dusk — wolves will come with the dark. Light a fire.', 5);
    sounds.nightChime();
  }
  if (phase === PHASE_DAY) state.nightWarned = false;

  p.hunger = clamp(p.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
  burnFires(state, dt);
  const fire = fireAt(state, p.x, p.y);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
      addFloat(state, p.x, p.y - 34, 'Starving!', '#ff6b5e');
    }
    // Starvation kills before the fire's warmth can answer it.
    if (p.health <= 0) {
      die(state, 'Hunger took you in the wilds.', sounds);
      return;
    }
  } else if (fire && p.health < PLAYER.maxHealth) {
    p.health = clamp(p.health + PLAYER.fireHeal * dt, 0, PLAYER.maxHealth);
  }
  if (p.attackCooldown > 0) p.attackCooldown -= dt;

  // Raw meat cooks itself while you stand by a lit fire.
  if (fire && state.inventory.rawMeat > 0) {
    state.cookProgress += dt;
    if (state.cookProgress >= 3) {
      state.cookProgress = 0;
      state.inventory.rawMeat -= 1;
      state.inventory.cookedMeat += 1;
      addFloat(state, fire.x, fire.y - 30, 'Cooked Meat +1', '#ffb347');
      sounds.cook();
    }
  } else {
    state.cookProgress = 0;
  }

  // Backstop: any other road to zero health ends the run.
  if (p.health <= 0 && !state.over) {
    die(state, p.hunger <= 0 ? 'Hunger took you in the wilds.' : 'The wolves took you in the dark.', sounds);
  }
}

function WORLD_SEED_PLUS_DAY(state) {
  return 20261130 + state.day * 7919;
}

function regrowBushes(state) {
  const rng = makeRng(WORLD_SEED_PLUS_DAY(state));
  const cx = 1300;
  const cy = 1300;
  for (let i = 0; i < 6; i += 1) {
    const angle = rng() * Math.PI * 2;
    const r = 200 + rng() * 900;
    state.resources.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      kind: 'bush', hp: 1, maxHp: 1, sway: rng() * Math.PI * 2, tint: rng(),
    });
  }
}

/** The player is hurt: flash, shake, sound — and death when health runs out. */
export function hurtPlayer(state, amount, sounds) {
  const p = state.player;
  p.health = clamp(p.health - amount, 0, PLAYER.maxHealth);
  p.hurtFlash = 1;
  state.shake = 1;
  sounds.hurt();
  if (p.health <= 0) die(state, 'The wolves took you in the dark.', sounds);
}

/** End the run: the wilds claim the survivor. */
export function die(state, reason, sounds) {
  if (state.over) return;
  state.over = true;
  state.overReason = reason;
  state.screen = 'over';
  sounds.gameOver();
}
