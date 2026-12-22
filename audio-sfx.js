/**
 * Pre-baked 44.1 kHz MP3 SFX player for GitHub Pages web review.
 * Plays assets/sfx/*.mp3 built by GitHub Actions; includes a clean fallback if opened directly from source.
 */
const MAX_POOL = {
  pop1: 3, pop2: 3, pop3: 3, mochi: 3, gold: 2, boom: 2, clear: 1, tick: 2, finish: 1,
};
let unlocked = false;
let muted = false;
let popCycle = 0;
let mp3Failed = false;
const pools = {};
let fallbackCtx = null;

function createAudioInstance(name) {
  if (typeof Audio !== 'function') return null;
  switch (name) {
    case 'pop1': return new Audio('assets/sfx/pop1.mp3');
    case 'pop2': return new Audio('assets/sfx/pop2.mp3');
    case 'pop3': return new Audio('assets/sfx/pop3.mp3');
    case 'mochi': return new Audio('assets/sfx/mochi.mp3');
    case 'gold': return new Audio('assets/sfx/gold.mp3');
    case 'boom': return new Audio('assets/sfx/boom.mp3');
    case 'clear': return new Audio('assets/sfx/clear.mp3');
    case 'tick': return new Audio('assets/sfx/tick.mp3');
    case 'finish': return new Audio('assets/sfx/finish.mp3');
    default: return null;
  }
}

function acquireAudio(name) {
  const max = MAX_POOL[name] || 1;
  if (!pools[name]) pools[name] = [];
  const list = pools[name];
  for (let i = 0; i < list.length; i++) {
    if (list[i].paused || list[i].ended) return list[i];
  }
  if (list.length < max) {
    const a = createAudioInstance(name);
    if (!a) return null;
    a.preload = 'auto';
    a.addEventListener('error', function () { mp3Failed = true; });
    list.push(a);
    return a;
  }
  return list[0];
}

function playWebFallback(key, volume) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!fallbackCtx) fallbackCtx = new AC();
    if (fallbackCtx.state === 'suspended') fallbackCtx.resume();
    const t0 = fallbackCtx.currentTime;
    const osc = fallbackCtx.createOscillator();
    const gain = fallbackCtx.createGain();
    const v = Math.min(0.28, (volume || 0.8) * 0.25);
    osc.connect(gain);
    gain.connect(fallbackCtx.destination);
    if (key === 'gold' || key === 'clear' || key === 'finish') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(key === 'gold' ? 980 : 660, t0);
      osc.frequency.exponentialRampToValueAtTime(1480, t0 + 0.16);
      gain.gain.setValueAtTime(v, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.start(t0); osc.stop(t0 + 0.23);
    } else if (key === 'boom') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t0);
      osc.frequency.exponentialRampToValueAtTime(68, t0 + 0.18);
      gain.gain.setValueAtTime(v * 1.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.start(t0); osc.stop(t0 + 0.21);
    } else {
      const f = key === 'mochi' ? 360 : (key === 'pop2' ? 680 : (key === 'pop3' ? 520 : 590));
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.8, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t0 + 0.015);
      osc.frequency.exponentialRampToValueAtTime(f * 0.35, t0 + 0.09);
      gain.gain.setValueAtTime(v, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
      osc.start(t0); osc.stop(t0 + 0.1);
    }
  } catch (_) {}
}

export function unlockAudio() { unlocked = true; }

export function setAudioPaused(isPaused) {
  muted = Boolean(isPaused);
  if (muted) {
    Object.keys(pools).forEach(function (k) {
      const list = pools[k];
      for (let i = 0; i < list.length; i++) {
        try { list[i].pause(); list[i].currentTime = 0; } catch (_) {}
      }
    });
  }
}

export function playSfx(name, volume) {
  if (!unlocked || muted) return;
  let key = name;
  if (name === 'pop') {
    popCycle = (popCycle + 1) % 3;
    key = popCycle === 0 ? 'pop1' : (popCycle === 1 ? 'pop2' : 'pop3');
  }
  if (mp3Failed) {
    playWebFallback(key, volume);
    return;
  }
  const audio = acquireAudio(key);
  if (!audio) {
    playWebFallback(key, volume);
    return;
  }
  try {
    audio.volume = typeof volume === 'number' ? Math.max(0, Math.min(1, volume)) : 0.85;
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () { playWebFallback(key, volume); });
    }
  } catch (_) {
    playWebFallback(key, volume);
  }
}
