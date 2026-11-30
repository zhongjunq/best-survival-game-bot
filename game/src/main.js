// Emberwild: the game loop. Title, play, pause, game over — and the ?shot=
// scenes, which stage a fixed state and hold it still for the camera.
import { VIEW, ITEMS, CRAFT } from './config.js';
import { createWorld, tryBuild, feedFire, nearestStructure, stepParticles, currentPhase } from './world.js';
import { movePlayer, gatherTick, eatSelected, tryRest, bodyTick } from './player.js';
import { updateWolves } from './creatures.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { createSounds } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const sounds = createSounds();
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const SHOT_TIME = 1.234;

let state = createWorld();
let last = performance.now();
let visualTime = 0;

if (shotName) {
  // A screenshot scene: stage it, freeze the clock, draw once and hold.
  state.screen = stageShot(shotName, state);
  state.messages.forEach((m) => { m.life = 99; });
  drawGame(ctx, state, SHOT_TIME);
  announceStatus();
} else {
  requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  visualTime += dt;
  handleKeys();
  if (state.screen === 'play') {
    state.time += dt;
    movePlayer(state, input, dt);
    gatherTick(state, input, dt, sounds);
    updateWolves(state, dt, sounds);
    bodyTick(state, dt, sounds);
    stepParticles(state, dt);
    const fire = state.structures.find((s) => s.kind === 'campfire' && s.lit);
    const nearFire = fire && Math.hypot(state.player.x - fire.x, state.player.y - fire.y) < 260;
    sounds.fireAmbience(dt, nearFire);
  } else if (state.screen === 'title' || state.screen === 'over') {
    stepParticles(state, dt);
  }
  drawGame(ctx, state, visualTime);
  announceStatus();
  requestAnimationFrame(frame);
}

function handleKeys() {
  const pressed = input.consumePressed();
  for (const code of pressed) {
    if (code === 'Enter' || code === 'Space') {
      if (state.screen === 'title') {
        state.screen = 'play';
        sounds.unlock();
        sounds.click();
        state.messages.push({ text: 'Gather wood and stone — build a campfire before dark.', life: 6 });
      }
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (state.screen === 'play') state.screen = 'pause';
      else if (state.screen === 'pause') state.screen = 'play';
    }
    if (code === 'KeyR' && state.screen === 'over') {
      state = createWorld();
      state.screen = 'play';
      sounds.click();
    }
    if (state.screen !== 'play') continue;
    if (code === 'KeyQ') eatSelected(state, sounds);
    if (code === 'KeyF') buildOrDeny('campfire');
    if (code === 'KeyG') buildOrDeny('wall');
    if (code === 'KeyH') buildOrDeny('shelter');
    if (code === 'KeyE') {
      const shelter = nearestStructure(state, state.player.x, state.player.y, 70, 'shelter');
      if (shelter) tryRest(state, sounds);
      else {
        const fire = nearestStructure(state, state.player.x, state.player.y, 80, 'campfire');
        if (fire) {
          const wasLit = fire.lit;
          if (feedFire(state, fire)) {
            state.messages.push({ text: wasLit ? 'Fed the fire a log — it burns brighter.' : 'The fire catches again.', life: 3 });
          } else state.messages.push({ text: 'No wood to feed the fire.', life: 3 });
        }
      }
    }
    const slot = ITEMS.findIndex((item) => `Digit${item.key}` === code);
    if (slot >= 0) {
      state.selectedSlot = slot;
      sounds.click();
    }
  }
  // Hotbar click: select a slot, or eat the food in it with a second click.
  if (input.consumeClick() && state.screen === 'play') {
    const slot = 58;
    const gap = 6;
    const total = ITEMS.length * slot + (ITEMS.length - 1) * gap;
    const hx = (VIEW.width - total) / 2;
    const hy = VIEW.height - slot - 14;
    const i = Math.floor((input.mouseX - hx) / (slot + gap));
    if (i >= 0 && i < ITEMS.length && input.mouseX >= hx && input.mouseX < hx + total && input.mouseY >= hy && input.mouseY < hy + slot) {
      if (state.selectedSlot === i && ['berries', 'rawMeat', 'cookedMeat'].includes(ITEMS[i].id)) {
        eatSelected(state, sounds);
      } else {
        state.selectedSlot = i;
        sounds.click();
      }
    }
  }
}

function buildOrDeny(kind) {
  const before = state.structures.length;
  if (tryBuild(state, kind)) {
    sounds.craft();
    const names = { campfire: 'Campfire built — the night is yours to face.', wall: 'Wall raised — wolves will have to claw through it.', shelter: 'Shelter built — rest here at night (E) to sleep till dawn.' };
    state.messages.push({ text: names[kind], life: 4 });
  } else if (state.structures.length === before) {
    sounds.denied();
    const recipe = CRAFT[kind];
    const need = Object.entries(recipe).filter(([k]) => k !== 'label').map(([k, v]) => `${v} ${k}`).join(' + ');
    state.messages.push({ text: `Need ${need} to build a ${recipe.label}.`, life: 3 });
  }
}

/** Read aloud, never shown: the status line screen readers announce. */
let lastAnnounce = '';
function announceStatus() {
  const p = state.player;
  const phase = currentPhase(state);
  const text = state.screen === 'title'
    ? 'Emberwild. Press Enter to begin.'
    : state.screen === 'over'
      ? `Game over. You survived ${state.stats.daysLived} days. Press R to try again.`
      : `Day ${state.day}, ${phase}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}. ${state.wolves.length} wolves near.`;
  if (text !== lastAnnounce) {
    lastAnnounce = text;
    statusLine.textContent = text;
  }
}
