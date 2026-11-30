// The wolves of Emberwild: they come with the dark, they fear the fire,
// and they can be driven off with an axe — at a price.
import { WOLF, FIRE, WORLD } from './config.js';
import { currentPhase, PHASE_NIGHT, PHASE_DUSK, PHASE_DAWN, fireAt, addMessage, packSize } from './world.js';
import { clamp, dist, makeRng, randFloat } from './random.js';
import { hurtPlayer } from './player.js';

let spawnRng = makeRng(987654321);

/** At dusk the pack arrives: spawn this night's wolves at the world's edge. */
export function spawnPack(state) {
  const n = packSize(state);
  const p = state.player;
  for (let i = 0; i < n; i += 1) {
    const angle = spawnRng() * Math.PI * 2;
    const r = 620 + spawnRng() * 260;
    const x = clamp(p.x + Math.cos(angle) * r, 60, WORLD.width - 60);
    const y = clamp(p.y + Math.sin(angle) * r, 60, WORLD.height - 60);
    state.wolves.push({
      x, y,
      hp: WOLF.hp,
      maxHp: WOLF.hp,
      speed: WOLF.speed * randFloat(spawnRng, 0.9, 1.12),
      biteCooldown: randFloat(spawnRng, 0, 0.6),
      growled: false,
      flash: 0,
      wander: spawnRng() * Math.PI * 2,
      state: 'hunt',
    });
  }
  addMessage(state, `Something howls in the dark — ${n} ${n === 1 ? 'wolf' : 'wolves'} on the hunt.`, 5);
}

export function updateWolves(state, dt, sounds) {
  const p = state.player;
  const phase = currentPhase(state);
  if (phase === PHASE_DUSK && state.wolves.length === 0 && !state.packSpawned) {
    state.packSpawned = true;
    spawnPack(state);
  }
  if (phase !== PHASE_DUSK && phase !== PHASE_NIGHT) {
    state.packSpawned = false;
  }
  // At dawn the survivors slink away.
  if (phase === PHASE_DAWN && state.wolves.length > 0) {
    for (const w of state.wolves) w.state = 'flee';
  }
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    if (w.flash > 0) w.flash -= dt * 3;
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    const d = dist(w.x, w.y, p.x, p.y);
    if (w.state === 'flee') {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * w.speed * 1.3 * dt;
      w.y += Math.sin(away) * w.speed * 1.3 * dt;
      if (d > 900) state.wolves.splice(i, 1);
      continue;
    }
    // Growl once when a wolf first closes in.
    if (d < 320 && !w.growled) {
      w.growled = true;
      sounds.growl();
    }
    // A lit campfire is the one safe place: wolves pace its edge, afraid of
    // the flames — unless the survivor is weak enough to be worth the burn.
    const fireRadius = state.raining ? FIRE.rainRadius : FIRE.lightRadius;
    const fire = nearestFire(state, w.x, w.y, fireRadius + 80);
    const desperate = p.health < 30;
    if (fire && !desperate) {
      const dFire = dist(w.x, w.y, fire.x, fire.y);
      if (dFire < 130) {
        // Pressed into the flames: it burns, and the wolf scrambles out.
        w.hp -= FIRE.wolfBurn * dt;
        w.flash = Math.max(w.flash, 0.4);
        const away = Math.atan2(w.y - fire.y, w.x - fire.x);
        w.x += Math.cos(away) * w.speed * dt;
        w.y += Math.sin(away) * w.speed * dt;
        if (w.hp <= 0) {
          state.wolves.splice(i, 1);
          state.stats.wolvesBeaten += 1;
          addMessage(state, 'A wolf yelped and fled the firelight.');
          continue;
        }
      } else {
        // Pace the fire's edge, watching — never stepping into the light.
        const orbit = Math.atan2(w.y - fire.y, w.x - fire.x) + 0.5 * dt;
        const tx = fire.x + Math.cos(orbit) * (fireRadius + 40);
        const ty = fire.y + Math.sin(orbit) * (fireRadius + 40);
        const angle = Math.atan2(ty - w.y, tx - w.x);
        w.x += Math.cos(angle) * w.speed * 0.6 * dt;
        w.y += Math.sin(angle) * w.speed * 0.6 * dt;
      }
    } else {
      // No fire between wolf and prey: run the survivor down.
      const angle = Math.atan2(p.y - w.y, p.x - w.x);
      w.x += Math.cos(angle) * w.speed * dt;
      w.y += Math.sin(angle) * w.speed * dt;
      // A desperate wolf still burns if it presses through the flames.
      const inFire = fireAt(state, w.x, w.y);
      if (inFire) {
        w.hp -= FIRE.wolfBurn * dt;
        w.flash = Math.max(w.flash, 0.4);
        if (w.hp <= 0) {
          state.wolves.splice(i, 1);
          state.stats.wolvesBeaten += 1;
          addMessage(state, 'A wolf yelped and fled the firelight.');
          continue;
        }
      }
    }
    // Walls stop a wolf; it claws at the wood instead of walking through.
    for (const s of state.structures) {
      if (s.kind !== 'wall') continue;
      const wd = dist(w.x, w.y, s.x, s.y);
      if (wd < 32 && wd > 0.01) {
        w.x = s.x + ((w.x - s.x) / wd) * 32;
        w.y = s.y + ((w.y - s.y) / wd) * 32;
        if (w.biteCooldown <= 0) {
          w.biteCooldown = 1.2;
          s.hp -= 8;
          sounds.wallHit();
          if (s.hp <= 0) {
            state.structures.splice(state.structures.indexOf(s), 1);
            addMessage(state, 'A wall came down under the wolves’ claws!');
          }
        }
      }
    }
    // The bite.
    if (d < WOLF.radius + 20 && w.biteCooldown <= 0 && !state.over) {
      w.biteCooldown = WOLF.biteCooldown;
      hurtPlayer(state, WOLF.biteDamage, sounds);
    }
  }
}

function nearestFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}
