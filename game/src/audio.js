// Small synthesized sounds, all made with the Web Audio API: no audio
// files, nothing to download. Created lazily on the first user gesture.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || ctx.state === 'suspended') return;
    try {
      ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: a failure never stops the game.
    }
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
      gain.connect(master);
      src.start();
    } catch {
      // As above.
    }
  }

  return {
    unlock() {
      ensure();
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(140, 0.1, 'triangle', 0.4, 70);
    },
    pickup() {
      tone(620, 0.09, 'sine', 0.35, 940);
    },
    craft() {
      tone(523, 0.12, 'sine', 0.3);
      setTimeout(() => tone(659, 0.12, 'sine', 0.3), 90);
      setTimeout(() => tone(784, 0.18, 'sine', 0.3), 180);
    },
    eat() {
      noise(0.08, 0.35, 1400);
      setTimeout(() => noise(0.08, 0.3, 1200), 110);
    },
    hurt() {
      tone(180, 0.22, 'sawtooth', 0.35, 70);
    },
    banish() {
      tone(880, 0.35, 'sine', 0.25, 1760);
      noise(0.25, 0.15, 3200);
    },
    night() {
      tone(98, 0.7, 'sine', 0.3, 65);
    },
    day() {
      tone(392, 0.15, 'sine', 0.25);
      setTimeout(() => tone(523, 0.2, 'sine', 0.25), 120);
    },
    denied() {
      tone(160, 0.12, 'square', 0.18, 120);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.3), i * 130));
    },
  };
}
