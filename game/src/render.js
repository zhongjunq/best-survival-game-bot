// Emberwild's look: a hand-drawn top-down wilds in Canvas 2D — grass, pond,
// canopy trees, campfire glow, day and night light — and a HUD in the same art.
import { VIEW, WORLD, ITEMS, CRAFT } from './config.js';
import { makeRng, randFloat, randInt, clamp } from './random.js';
import { darkness, dayFraction, phaseLabel, currentPhase, PHASE_NIGHT } from './world.js';

const LIGHT = document.createElement('canvas');
LIGHT.width = VIEW.width;
LIGHT.height = VIEW.height;

/** Build the ground once: grass, dirt, a pond, flowers and tufts, all seeded. */
export function buildGround(state) {
  const g = document.createElement('canvas');
  g.width = WORLD.width;
  g.height = WORLD.height;
  const c = g.getContext('2d');
  const rng = makeRng(20261130 + 7);
  c.fillStyle = '#6d9a4b';
  c.fillRect(0, 0, WORLD.width, WORLD.height);
  // Mottled grass.
  for (let i = 0; i < 2600; i += 1) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    const r = 14 + rng() * 46;
    c.fillStyle = rng() < 0.5 ? 'rgba(124,166,84,0.35)' : 'rgba(96,138,66,0.35)';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // Dirt clearings.
  for (let i = 0; i < 14; i += 1) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    c.fillStyle = 'rgba(138,107,72,0.5)';
    c.beginPath();
    c.ellipse(x, y, 60 + rng() * 90, 40 + rng() * 60, rng() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  // The pond, north-west of the clearing.
  c.fillStyle = '#4f7fa8';
  c.beginPath();
  c.ellipse(560, 520, 190, 130, 0.4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#6a9cc0';
  c.beginPath();
  c.ellipse(540, 500, 140, 90, 0.4, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(220,235,245,0.5)';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(560, 520, 170, 115, 0.4, 0.3, 1.4);
  c.stroke();
  // Flowers and pebbles.
  for (let i = 0; i < 420; i += 1) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    if (rng() < 0.6) {
      c.fillStyle = ['#e8e36a', '#e89ac0', '#f2f2f2', '#d98a4b'][randInt(rng, 0, 3)];
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = 'rgba(120,120,110,0.6)';
      c.beginPath();
      c.arc(x, y, 2 + rng() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Grass strokes.
  c.strokeStyle = 'rgba(70,110,48,0.55)';
  c.lineWidth = 2;
  for (let i = 0; i < 900; i += 1) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + randFloat(rng, -4, 4), y - 7 - rng() * 5);
    c.stroke();
  }
  state.ground = g;
}

function camera(state) {
  const p = state.player;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
  return {
    x: clamp(p.x - VIEW.width / 2 + shakeX, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2 + shakeY, 0, WORLD.height - VIEW.height),
  };
}

/** Draw one frame of the game world plus HUD. `now` is a visual clock in seconds. */
export function drawGame(ctx, state, now) {
  if (!state.ground) buildGround(state);
  const cam = camera(state);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.drawImage(state.ground, -cam.x, -cam.y);
  const toScreen = (x, y) => [x - cam.x, y - cam.y];

  // Everything that stands on the ground, drawn back to front.
  const drawables = [];
  for (const r of state.resources) drawables.push({ y: r.y, draw: () => drawResource(ctx, state, r, cam, now) });
  for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, cam, now, state) });
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, cam, now) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, cam, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state, cam);
  drawFloats(ctx, state, cam);
  drawLighting(ctx, state, cam, now);
  if (state.raining) drawRain(ctx, state, now);
  drawHud(ctx, state, now);
  if (state.fade > 0) {
    ctx.fillStyle = `rgba(8,8,14,${state.fade})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'pause') drawPause(ctx);
  if (state.screen === 'over') drawGameOver(ctx, state);
}

function drawResource(ctx, state, r, cam, now) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  if (x < -80 || x > VIEW.width + 80 || y < -100 || y > VIEW.height + 80) return;
  const sway = Math.sin(now * 1.2 + r.sway) * 2;
  const hurt = r.hp < r.maxHp ? (r.maxHp - r.hp) * 0.25 : 0;
  if (r.kind === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(x - 6, y - 26, 12, 36);
    const greens = ['#4d7a33', '#5d8f3d', '#6fa348'];
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(x + sway * (i + 1) * 0.4, y - 34 - i * 20, 30 - i * 6 - hurt * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,200,0.18)';
    ctx.beginPath();
    ctx.arc(x - 10 + sway, y - 62, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d939c';
    ctx.beginPath();
    ctx.moveTo(x - 22, y + 4);
    ctx.lineTo(x - 12, y - 22 - hurt * 4);
    ctx.lineTo(x + 8, y - 26 - hurt * 4);
    ctx.lineTo(x + 22, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b7bdc6';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 22);
    ctx.lineTo(x + 8, y - 26);
    ctx.lineTo(x + 2, y - 6);
    ctx.closePath();
    ctx.fill();
  } else if (r.kind === 'bush') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f6d2a';
    ctx.beginPath();
    ctx.arc(x - 10, y - 6, 13, 0, Math.PI * 2);
    ctx.arc(x + 10, y - 6, 13, 0, Math.PI * 2);
    ctx.arc(x, y - 14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f5e';
    for (const [bx, by] of [[-12, -10], [4, -18], [12, -6], [-2, -4]]) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#8fae4e';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 7, y + 4);
      ctx.quadraticCurveTo(x + i * 7 + sway, y - 8, x + i * 9 + sway * 1.5, y - 14);
      ctx.stroke();
    }
  }
  // Gather progress ring over the resource being worked.
  if (state.gatherTarget === r) {
    const p = state.gatherProgress / 0.55;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 34, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 34, 16, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStructure(ctx, s, cam, now, state) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 6);
    ctx.lineTo(x + 18, y - 2);
    ctx.moveTo(x + 18, y + 6);
    ctx.lineTo(x - 18, y - 2);
    ctx.stroke();
    ctx.fillStyle = '#7d7d84';
    for (const [rx, ry] of [[-20, 8], [20, 8], [0, 12], [-10, 12], [12, 12]]) {
      ctx.beginPath();
      ctx.arc(x + rx, y + ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Flame: three flickering tongues — or a thin wisp when the fire is out.
    if (s.lit) {
      const flick = Math.sin(now * 9 + s.seed * 20) * 3 + Math.sin(now * 23 + s.seed * 40) * 2;
      const flame = (w, h, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x - w, y + 2);
        ctx.quadraticCurveTo(x - w * 0.7, y - h * 0.6, x + flick * 0.4, y - h - flick);
        ctx.quadraticCurveTo(x + w * 0.7, y - h * 0.6, x + w, y + 2);
        ctx.closePath();
        ctx.fill();
      };
      flame(15, 26, '#e8641e');
      flame(10, 20, '#f5a623');
      flame(5, 13, '#ffe08a');
    } else {
      ctx.strokeStyle = 'rgba(200,200,200,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 2);
      ctx.quadraticCurveTo(x + 6 + Math.sin(now * 2) * 3, y - 16, x - 2, y - 28);
      ctx.stroke();
    }
    drawCookRing(ctx, state, x, y);
  } else if (s.kind === 'wall') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    ctx.fillRect(x - 34, y - 26, 68, 34);
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - 34 + i * 17, y - 26);
      ctx.lineTo(x - 34 + i * 17, y + 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#5d4020';
    ctx.fillRect(x - 36, y - 28, 72, 5);
    if (s.hp < s.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 24, y - 40, 48, 6);
      ctx.fillStyle = '#e8641e';
      ctx.fillRect(x - 24, y - 40, 48 * (s.hp / s.maxHp), 6);
    }
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 44, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 10);
    ctx.lineTo(x - 34, y - 34);
    ctx.lineTo(x + 40, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 10);
    ctx.lineTo(x - 29, y - 28);
    ctx.lineTo(x + 34, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8fae4e';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      const lx = x - 30 + i * 15;
      ctx.beginPath();
      ctx.moveTo(lx, y + 8 - i * 2);
      ctx.lineTo(lx + 6, y - 18 + i);
      ctx.stroke();
    }
    ctx.fillStyle = '#3f2f1c';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCookRing(ctx, state, x, y) {
  if (state.inventory.rawMeat <= 0 || state.cookProgress <= 0) return;
  const p = state.cookProgress / 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y - 34, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x, y - 34, 12, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
}

function drawPlayer(ctx, state, cam, now) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(now * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and scarf: warm orange so the survivor reads at a glance.
  ctx.fillStyle = '#3f6d2a';
  ctx.beginPath();
  ctx.ellipse(x, y + 2 + bob * 0.4, 13, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8641e';
  ctx.fillRect(x - 12, y - 6 + bob * 0.4, 24, 5);
  // Head.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 16 + bob * 0.4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4020';
  ctx.beginPath();
  ctx.arc(x, y - 19 + bob * 0.4, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f5d23';
  ctx.beginPath();
  ctx.arc(x, y - 20 + bob * 0.4, 10.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = p.swing > 0 ? -p.swing * 1.2 : 0.3;
  const ax = x + p.facing * 14;
  const ay = y - 2 + bob * 0.4;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(p.facing * swing);
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(p.facing * 8, -14);
  ctx.stroke();
  ctx.fillStyle = '#b7bdc6';
  ctx.beginPath();
  ctx.moveTo(p.facing * 8, -18);
  ctx.lineTo(p.facing * 16, -12);
  ctx.lineTo(p.facing * 8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,60,40,${p.hurtFlash * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y - 4, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, w, cam, now) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const run = Math.sin(now * 12) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = w.flash > 0.3 ? '#c9c9c9' : '#6f757e';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 2);
  ctx.quadraticCurveTo(x - 28, y - 8 + run, x - 24, y - 14);
  ctx.stroke();
  // Head, facing the player is approximated by facing left/right of motion.
  const hx = x + 18;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(hx, y - 4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 6, y - 12);
  ctx.lineTo(hx - 3, y - 20);
  ctx.lineTo(hx, y - 12);
  ctx.moveTo(hx + 2, y - 12);
  ctx.lineTo(hx + 5, y - 20);
  ctx.lineTo(hx + 8, y - 12);
  ctx.fill();
  // Snout and glowing eyes — the threat reads even in the dark.
  ctx.fillStyle = '#565b63';
  ctx.beginPath();
  ctx.ellipse(hx + 9, y - 2, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(hx + 4, y - 7, 2.2, 0, Math.PI * 2);
  ctx.arc(hx + 9, y - 7, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#565b63';
  ctx.lineWidth = 3;
  for (const [lx, off] of [[-10, 0], [-3, run], [5, -run], [12, 0]]) {
    ctx.beginPath();
    ctx.moveTo(x + lx, y + 6);
    ctx.lineTo(x + lx + off * 0.5, y + 12);
    ctx.stroke();
  }
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 18, y - 30, 36, 5);
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(x - 18, y - 30, 36 * (w.hp / w.maxHp), 5);
  }
}

function drawParticles(ctx, state, cam) {
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state, cam) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Night falls over the world; the player's lantern and every fire cut a hole in it. */
function drawLighting(ctx, state, cam, now) {
  const dark = darkness(state);
  if (dark <= 0.02) return;
  const lc = LIGHT.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  const rainDim = state.raining ? 0.05 : 0;
  lc.fillStyle = `rgba(6,10,28,${clamp(dark + rainDim, 0, 0.92)})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.6})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(x, y, r, 0, Math.PI * 2);
    lc.fill();
  };
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, 150, 0.95);
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const r = (state.raining ? 175 : 230) * (1 + Math.sin(now * 7 + s.seed * 30) * 0.05);
    hole(s.x - cam.x, s.y - cam.y, r, 0.98);
  }
  // Moonlight: a faint wash so the world never goes pitch black.
  const mg = lc.createRadialGradient(VIEW.width - 180, 90, 0, VIEW.width - 180, 90, 420);
  mg.addColorStop(0, 'rgba(0,0,0,0.18)');
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  lc.fillStyle = mg;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.drawImage(LIGHT, 0, 0);
}

function drawRain(ctx, state, now) {
  const rng = makeRng(Math.floor(now * 24) + Math.floor(state.rainSeed * 1000));
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * VIEW.width;
    const y = ((rng() * VIEW.height + now * 900) % VIEW.height);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
    ctx.stroke();
  }
}

// ---- HUD ----

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.strokeStyle = 'rgba(255,220,140,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x + 8, y + h / 2 + 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 5);
  ctx.textAlign = 'left';
}

export function drawItemIcon(ctx, id, x, y, size) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (id === 'wood') {
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(4, 8, 16, 8);
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.arc(20, 12, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6a3e';
    ctx.beginPath();
    ctx.arc(20, 12, 2.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id === 'stone') {
    ctx.fillStyle = '#8d939c';
    ctx.beginPath();
    ctx.moveTo(4, 18);
    ctx.lineTo(8, 6);
    ctx.lineTo(17, 5);
    ctx.lineTo(21, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9ced4';
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(17, 5);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berries') {
    ctx.fillStyle = '#3f6d2a';
    ctx.beginPath();
    ctx.arc(12, 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f5e';
    for (const [bx, by] of [[8, 12], [15, 14], [11, 18]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'fiber') {
    ctx.strokeStyle = '#b9c46a';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(5 + i * 4.5, 20);
      ctx.quadraticCurveTo(6 + i * 4.5, 10, 4 + i * 5, 4);
      ctx.stroke();
    }
  } else if (id === 'rawMeat') {
    ctx.fillStyle = '#c95f4a';
    ctx.beginPath();
    ctx.ellipse(12, 13, 8, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.arc(19, 7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b4a0';
    ctx.beginPath();
    ctx.ellipse(12, 13, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cookedMeat') {
    ctx.fillStyle = '#8a4a2c';
    ctx.beginPath();
    ctx.ellipse(12, 13, 8, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.arc(19, 7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(9, 9, 2, 0, Math.PI * 2);
    ctx.arc(14, 11, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, state, now) {
  const p = state.player;
  ctx.textAlign = 'left';
  // Top-left: day, time of day, health and hunger.
  panel(ctx, 14, 12, 268, 108);
  const phase = currentPhase(state);
  const f = dayFraction(state);
  const clock = phase === PHASE_NIGHT ? '☾' : '☀';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`Day ${state.day}  ${clock} ${phaseLabel(state)}`, 28, 38);
  if (state.raining) {
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = '#a8c8e8';
    ctx.fillText('Rain', 236, 38);
  }
  bar(ctx, 26, 48, 244, 20, p.health / 100, '#c94f3d', '♥ HEALTH', `${Math.ceil(p.health)}`);
  bar(ctx, 26, 74, 244, 20, p.hunger / 100, '#e89b3d', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#d8e8c8';
  const tip = state.day === 1 && phase !== PHASE_NIGHT
    ? 'Gather wood & stone — build a campfire before dark (F)'
    : phase === PHASE_NIGHT
      ? `Night ${state.day}: ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} hunting — stay by the fire`
      : 'Survive the wilds — gather, build, endure';
  ctx.fillText(tip, 28, 112);

  // Top-right: score.
  panel(ctx, VIEW.width - 214, 12, 200, 76);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`Days survived: ${state.stats.daysLived}`, VIEW.width - 200, 38);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#d8e8c8';
  ctx.fillText(`Wolves beaten: ${state.stats.wolvesBeaten}`, VIEW.width - 200, 60);
  ctx.fillText(`Gathered: ${state.stats.gathered}`, VIEW.width - 200, 78);

  // Messages under the top bar.
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = clamp(m.life, 0, 1);
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeText(m.text, VIEW.width / 2, 150 + i * 24);
    ctx.fillText(m.text, VIEW.width / 2, 150 + i * 24);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Bottom-left: what can be built, and whether the materials are there.
  const crafts = [
    { key: 'F', kind: 'campfire', cost: '5 wood · 3 stone' },
    { key: 'G', kind: 'wall', cost: '4 wood' },
    { key: 'H', kind: 'shelter', cost: '6 wood · 4 fiber' },
  ];
  panel(ctx, 14, VIEW.height - 108, 250, 94);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('BUILD  (E: rest · Q: eat)', 26, VIEW.height - 86);
  ctx.font = '13px Georgia, serif';
  crafts.forEach((c, i) => {
    const ok = canAffordCraft(state, c.kind);
    ctx.fillStyle = ok ? '#d8e8c8' : '#9aa08e';
    ctx.fillText(`[${c.key}] ${CRAFT[c.kind].label} — ${c.cost}`, 26, VIEW.height - 64 + i * 20);
    if (ok) {
      ctx.fillStyle = '#a8e6a1';
      ctx.fillText('✓', 240, VIEW.height - 64 + i * 20);
    }
  });

  // Bottom-centre: the hotbar.
  const slot = 58;
  const gap = 6;
  const total = ITEMS.length * slot + (ITEMS.length - 1) * gap;
  let hx = (VIEW.width - total) / 2;
  const hy = VIEW.height - slot - 14;
  ITEMS.forEach((item, i) => {
    const count = state.inventory[item.id];
    ctx.fillStyle = i === state.selectedSlot ? 'rgba(255,220,140,0.9)' : 'rgba(20,26,18,0.75)';
    ctx.strokeStyle = i === state.selectedSlot ? '#ffd76a' : 'rgba(255,220,140,0.45)';
    ctx.lineWidth = i === state.selectedSlot ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(hx, hy, slot, slot, 8);
    ctx.fill();
    ctx.stroke();
    drawItemIcon(ctx, item.id, hx + 9, hy + 6, 40);
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(`${count}`, hx + slot - 6, hy + slot - 7);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(item.key, hx + 6, hy + 14);
    hx += slot + gap;
  });
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#d8e8c8';
  ctx.textAlign = 'center';
  ctx.fillText('Hotbar — click or press 1–6 to select · Q eats', VIEW.width / 2, hy - 8);
  ctx.textAlign = 'left';
}

function canAffordCraft(state, kind) {
  const recipe = CRAFT[kind];
  for (const [id, cost] of Object.entries(recipe)) {
    if (id === 'label') continue;
    if ((state.inventory[id] ?? 0) < cost) return false;
  }
  return true;
}

// ---- Screens ----

function dim(ctx) {
  ctx.fillStyle = 'rgba(8,12,8,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state, now) {
  dim(ctx);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 8;
  ctx.strokeText('EMBERWILD', cx, 210);
  ctx.fillText('EMBERWILD', cx, 210);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('A night in the wilds. Gather by day, burn bright by dark.', cx, 252);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f2f2f2';
  const lines = [
    'WASD / arrows — walk      Mouse — gather, chop, fight',
    'F — campfire    G — wall    H — shelter    E — rest by the shelter',
    '1–6 — hotbar    Q — eat    P — pause',
    'Berries fill your belly. Fire keeps the wolves off. Meat cooks by the flames.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 310 + i * 30));
  if (Math.floor(now * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('— Click or press Enter to begin —', cx, 470);
  }
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#c8d8b8';
  ctx.fillText('Survive as many days as you can. The wolves come at dusk.', cx, 520);
  ctx.textAlign = 'left';
}

function drawPause(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('Paused', VIEW.width / 2, 330);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#f2f2f2';
  ctx.fillText('Press P or Esc to carry on', VIEW.width / 2, 375);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  dim(ctx);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('The wilds claim you', cx, 240);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(state.overReason, cx, 285);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`You survived ${state.stats.daysLived} ${state.stats.daysLived === 1 ? 'day' : 'days'} — gathered ${state.stats.gathered}, built ${state.stats.crafted}, beat ${state.stats.wolvesBeaten} ${state.stats.wolvesBeaten === 1 ? 'wolf' : 'wolves'}.`, cx, 340);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press R to try again', cx, 400);
  ctx.textAlign = 'left';
}
