// The screenshot scenes behind ?shot=day|night|build. Each one stages a real,
// playable state — a fixed seed, a chosen time of day, a camp already half
// built — and the renderer draws it exactly as a player would see it.
// No autopilot, no fake frame: the same state a short game really reaches.
import { DAY } from './config.js';
import { addMessage } from './world.js';

/** Put `state` into the named scene and return the screen to draw over it. */
export function stageShot(name, state) {
  const p = state.player;
  const cx = 1300;
  const cy = 1300;
  // Keep the staged camp clear of trees and rocks so every built thing reads.
  const clearAround = (x, y, r) => {
    state.resources = state.resources.filter((res) => {
      const dx = res.x - x;
      const dy = res.y - y;
      return dx * dx + dy * dy > r * r;
    });
  };
  if (name === 'night') {
    // Deep night, a lit campfire, three wolves closing in on the survivor.
    state.time = DAY.length * 0.82;
    state.day = 2;
    state.phase = 'night';
    state.stats.daysLived = 1;
    state.stats.wolvesBeaten = 1;
    state.stats.gathered = 31;
    state.stats.crafted = 2;
    p.x = cx;
    p.y = cy;
    p.health = 68;
    p.hunger = 54;
    state.inventory = { wood: 7, stone: 4, berries: 5, fiber: 3, rawMeat: 2, cookedMeat: 1 };
    state.structures = [
      { kind: 'campfire', x: cx - 90, y: cy + 40, hp: 0, maxHp: 0, lit: true, seed: 0.3, fuel: 120 },
      { kind: 'wall', x: cx - 160, y: cy - 40, hp: 40, maxHp: 40, lit: false, seed: 0.5 },
    ];
    clearAround(cx - 90, cy + 40, 110);
    clearAround(cx - 160, cy - 40, 90);
    state.wolves = [
      { x: cx + 210, y: cy - 90, hp: 50, maxHp: 50, speed: 128, biteCooldown: 0, growled: true, flash: 0, wander: 0, state: 'hunt' },
      { x: cx + 260, y: cy + 60, hp: 38, maxHp: 50, speed: 128, biteCooldown: 0, growled: true, flash: 0.6, wander: 0, state: 'hunt' },
      { x: cx + 150, y: cy + 190, hp: 50, maxHp: 50, speed: 128, biteCooldown: 0, growled: true, flash: 0, wander: 0, state: 'hunt' },
    ];
    // A wolf to fight up close, mid-swing.
    state.wolves.push({ x: cx + 62, y: cy - 30, hp: 25, maxHp: 50, speed: 128, biteCooldown: 0, growled: true, flash: 0.8, wander: 0, state: 'hunt' });
    p.swing = 0.7;
    p.facing = 1;
    addMessage(state, 'Night 2 — the wolves are on the hunt. Stay by the fire.', 99);
    return 'play';
  }
  if (name === 'build') {
    // Late afternoon, a full camp: fire, walls and a shelter, a full hotbar.
    state.time = DAY.length * 0.42;
    state.day = 3;
    state.phase = 'day';
    state.stats.daysLived = 2;
    state.stats.wolvesBeaten = 3;
    state.stats.gathered = 64;
    state.stats.crafted = 5;
    p.x = cx;
    p.y = cy;
    p.health = 92;
    p.hunger = 81;
    state.inventory = { wood: 14, stone: 9, berries: 8, fiber: 6, rawMeat: 4, cookedMeat: 3 };
    state.structures = [
      { kind: 'campfire', x: cx - 70, y: cy + 30, hp: 0, maxHp: 0, lit: true, seed: 0.3, fuel: 120 },
      { kind: 'shelter', x: cx + 110, y: cy - 60, hp: 0, maxHp: 0, lit: false, seed: 0.6 },
      { kind: 'wall', x: cx - 170, y: cy - 30, hp: 40, maxHp: 40, lit: false, seed: 0.5 },
      { kind: 'wall', x: cx - 170, y: cy + 40, hp: 32, maxHp: 40, lit: false, seed: 0.7 },
      { kind: 'wall', x: cx - 100, y: cy - 110, hp: 40, maxHp: 40, lit: false, seed: 0.2 },
    ];
    for (const s of state.structures) clearAround(s.x, s.y, 100);
    state.wolves = [];
    addMessage(state, 'Day 3 — camp built, fire lit, stores full. The wilds can wait.', 99);
    return 'play';
  }
  // Day: morning light, the survivor mid-chop on a tree, a fresh campfire.
  state.time = DAY.length * 0.18;
  state.day = 1;
  state.phase = 'day';
  state.stats.gathered = 9;
  state.stats.crafted = 1;
  p.x = cx;
  p.y = cy;
  p.health = 100;
  p.hunger = 88;
  state.inventory = { wood: 4, stone: 2, berries: 6, fiber: 2, rawMeat: 0, cookedMeat: 0 };
  state.structures = [
    { kind: 'campfire', x: cx + 150, y: cy + 90, hp: 0, maxHp: 0, lit: true, seed: 0.3, fuel: 120 },
  ];
  clearAround(cx + 150, cy + 90, 110);
  // A tree right beside the player, already half chopped.
  const tree = state.resources.find((r) => r.kind === 'tree');
  if (tree) {
    tree.x = cx - 56;
    tree.y = cy - 24;
    tree.hp = 1;
    tree.maxHp = 3;
    state.gatherTarget = tree;
    state.gatherProgress = 0.35;
  }
  p.facing = -1;
  p.swing = 0.5;
  state.wolves = [];
  addMessage(state, 'Day 1 — gather wood and stone, build a campfire before dark.', 99);
  return 'play';
}
