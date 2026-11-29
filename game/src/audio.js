// All sound is synthesised with WebAudio — no audio files, no
// network. A short oscillator thump for hits, filtered noise for
// whooshes, a metallic ping for blocks and a low boom for the KO.
// The context is created on the first user gesture, as browsers
// require, and stays silent until then.

export function createAudio() {
  return { ctx: null, master: null, muted: false };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export function playSound(audio, name) {
  if (!audio.ctx || audio.muted) return;
  switch (name) {
    case 'hit': tone(audio, 180, 0.09, 'square', 0.5, 60); noise(audio, 0.08, 0.4, 900); break;
    case 'heavy': tone(audio, 120, 0.16, 'square', 0.7, 40); noise(audio, 0.14, 0.6, 500); break;
    case 'block': tone(audio, 1200, 0.08, 'triangle', 0.35, 700); break;
    case 'whoosh': noise(audio, 0.12, 0.25, 1800); break;
    case 'special': tone(audio, 300, 0.3, 'sawtooth', 0.4, 900); noise(audio, 0.3, 0.35, 2400); break;
    case 'jump': tone(audio, 300, 0.12, 'sine', 0.2, 600); break;
    case 'bell': tone(audio, 880, 0.5, 'sine', 0.4); tone(audio, 1320, 0.4, 'sine', 0.25); break;
    case 'ko': tone(audio, 90, 0.6, 'sine', 0.9, 30); noise(audio, 0.5, 0.7, 300); break;
    case 'select': tone(audio, 660, 0.07, 'square', 0.3); break;
    case 'start': tone(audio, 523, 0.1, 'square', 0.3); tone(audio, 784, 0.18, 'square', 0.3); break;
    default: break;
  }
}
