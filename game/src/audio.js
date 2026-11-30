// Emberwild's sounds: every one synthesised with WebAudio, no audio files.
// The context starts on the first user gesture, so the title screen is silent.
export function createSounds() {
  let ctx = null;
  let master = null;
  let crackleTimer = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    swing() { noise(0.16, 0.35, 2400); },
    eat() { tone(300, 0.07, 'square', 0.18, 180); setTimeout(() => tone(260, 0.07, 'square', 0.18, 160), 110); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.4, 55); noise(0.15, 0.3, 500); },
    growl() { tone(75, 0.9, 'sawtooth', 0.28, 48); tone(112, 0.7, 'sawtooth', 0.14, 60); },
    wolfDie() { tone(320, 0.35, 'sawtooth', 0.25, 90); },
    wallHit() { noise(0.12, 0.4, 700); tone(90, 0.12, 'triangle', 0.3, 60); },
    craft() { tone(523, 0.12, 'triangle', 0.3); setTimeout(() => tone(659, 0.12, 'triangle', 0.3), 90); setTimeout(() => tone(784, 0.2, 'triangle', 0.3), 180); },
    cook() { noise(0.2, 0.2, 1800); tone(880, 0.12, 'sine', 0.2, 1100); },
    denied() { tone(180, 0.15, 'square', 0.2, 120); },
    dayChime() { tone(523, 0.3, 'sine', 0.25); setTimeout(() => tone(784, 0.4, 'sine', 0.25), 160); },
    nightChime() { tone(392, 0.4, 'sine', 0.22, 330); setTimeout(() => tone(262, 0.5, 'sine', 0.22, 220), 220); },
    rest() { tone(440, 0.5, 'sine', 0.2, 440); setTimeout(() => tone(554, 0.5, 'sine', 0.2), 200); setTimeout(() => tone(659, 0.7, 'sine', 0.2), 400); },
    gameOver() { tone(220, 0.6, 'sawtooth', 0.25, 110); setTimeout(() => tone(165, 0.9, 'sawtooth', 0.25, 82), 300); },
    click() { tone(700, 0.05, 'sine', 0.2, 900); },
    /** A soft fire crackle while the player stands by a lit campfire. */
    fireAmbience(dt, nearFire) {
      if (!nearFire) return;
      crackleTimer -= dt;
      if (crackleTimer <= 0) {
        crackleTimer = 0.25 + Math.random() * 0.5;
        noise(0.05, 0.08 + Math.random() * 0.08, 2600);
      }
    },
  };
}
