/**
 * Zero-404 instant tactile sound effects for GitHub Pages web review build.
 * (Note: The Douyin Xiaozhan submission ZIP uses offline pre-baked 44.1 kHz MP3 assets only.)
 */
let unlocked = false;
let muted = false;
let popCycle = 0;
let audioCtx = null;

function ensureCtx() {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') {
    try { audioCtx.resume(); } catch (_) {}
  }
  return audioCtx;
}

export function unlockAudio() {
  unlocked = true;
  ensureCtx();
}

export function setAudioPaused(isPaused) {
  muted = Boolean(isPaused);
}

function playTone(ctx, type, f0, f1, startOffset, dur, peakGain) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, f0), t0);
  if (f1 && f1 !== f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.008, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.01);
}

export function playSfx(name, volume) {
  if (!unlocked || muted) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const v = Math.min(0.32, (typeof volume === 'number' ? volume : 0.85) * 0.28);
  let key = name;
  if (name === 'pop') {
    popCycle = (popCycle + 1) % 3;
    key = popCycle === 0 ? 'pop1' : (popCycle === 1 ? 'pop2' : 'pop3');
  }

  try {
    if (key === 'pop1' || key === 'pop2' || key === 'pop3') {
      const f = key === 'pop2' ? 690 : (key === 'pop3' ? 510 : 580);
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.72, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.48, t0 + 0.014);
      osc.frequency.exponentialRampToValueAtTime(f * 0.30, t0 + 0.095);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(v, t0 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.10);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    } else if (key === 'mochi') {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, t0);
      osc.frequency.exponentialRampToValueAtTime(590, t0 + 0.065);
      osc.frequency.exponentialRampToValueAtTime(380, t0 + 0.145);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(v, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    } else if (key === 'gold') {
      playTone(ctx, 'triangle', 1046.5, 1046.5, 0.00, 0.14, v * 0.72);
      playTone(ctx, 'triangle', 1318.5, 1318.5, 0.045, 0.14, v * 0.72);
      playTone(ctx, 'triangle', 1568.0, 1568.0, 0.09, 0.18, v * 0.80);
      playTone(ctx, 'sine', 2093.0, 2093.0, 0.135, 0.22, v * 0.65);
    } else if (key === 'boom') {
      playTone(ctx, 'sine', 220, 62, 0.00, 0.24, v * 1.15);
      playTone(ctx, 'triangle', 880, 440, 0.01, 0.12, v * 0.45);
    } else if (key === 'clear') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (freq, idx) {
        playTone(ctx, 'triangle', freq, freq, idx * 0.055, 0.22, v * 0.75);
      });
    } else if (key === 'tick') {
      playTone(ctx, 'sine', 880, 860, 0.00, 0.075, v * 0.7);
    } else if (key === 'finish') {
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach(function (freq, idx) {
        playTone(ctx, 'triangle', freq, freq, idx * 0.075, 0.34, v * 0.7);
      });
      playTone(ctx, 'sine', 523.25, 523.25, 0.32, 0.44, v * 0.5);
    }
  } catch (_) {}
}
