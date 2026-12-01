// Synthesized sound, Web Audio only — no audio files, nothing to download.
// Two buses: SFX (impacts, pickups, UI) and ambience (day birdsong, night
// drone). Every impact SFX gets a small random pitch wobble so repeated
// chops never sound identical. Created lazily on the first user gesture;
// a failure never stops the game.
export function createAudio() {
  let ctx = null;
  let sfxBus = null;
  let ambBus = null;
  let ambNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.22;
      sfxBus.connect(ctx.destination);
      ambBus = ctx.createGain();
      ambBus.gain.value = 0.05;
      ambBus.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, vol, slideTo, bus) {
    if (!ensure() || ctx.state === 'suspended') return;
    try {
      ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(bus || sfxBus);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch { /* sound is garnish */ }
  }

  function noise(dur, vol, low) {
    if (!ensure() || ctx.state === 'suspended') return;
    try {
      ctx.resume();
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxBus);
      src.start();
    } catch { /* sound is garnish */ }
  }

  // A low night drone that starts at dusk and stops at dawn.
  function setNightAmbience(on) {
    if (!ensure()) return;
    if (on && !ambNodes) {
      try {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 55;
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 82.5;
        const g = ctx.createGain();
        g.gain.value = 0.5;
        osc.connect(g); osc2.connect(g); g.connect(ambBus);
        osc.start(); osc2.start();
        ambNodes = { osc, osc2, g };
      } catch { ambNodes = null; }
    } else if (!on && ambNodes) {
      try { ambNodes.osc.stop(); ambNodes.osc2.stop(); } catch { /* already stopped */ }
      ambNodes = null;
    }
  }

  const wobble = (f) => f * (0.94 + Math.random() * 0.12);

  return {
    unlock() { ensure(); },
    chop() { noise(0.09, 0.5, 900); tone(wobble(140), 0.1, 'triangle', 0.4, 70); },
    pickup() { tone(wobble(620), 0.09, 'sine', 0.35, 940); },
    craft() {
      tone(523, 0.12, 'sine', 0.3);
      setTimeout(() => tone(659, 0.12, 'sine', 0.3), 90);
      setTimeout(() => tone(784, 0.18, 'sine', 0.3), 180);
    },
    eat() {
      noise(0.08, 0.35, 1400);
      setTimeout(() => noise(0.08, 0.3, 1200), 110);
    },
    hurt() { tone(wobble(180), 0.22, 'sawtooth', 0.35, 70); },
    banish() { tone(880, 0.35, 'sine', 0.25, 1760); noise(0.25, 0.15, 3200); },
    night() { tone(98, 0.7, 'sine', 0.3, 65); setNightAmbience(true); },
    day() {
      tone(392, 0.15, 'sine', 0.25);
      setTimeout(() => tone(523, 0.2, 'sine', 0.25), 120);
      setNightAmbience(false);
    },
    denied() { tone(160, 0.12, 'square', 0.18, 120); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.3), i * 130)); },
  };
}
