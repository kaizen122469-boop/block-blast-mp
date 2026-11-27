let audioCtx = null;
let muted = false;

try {
  muted = localStorage.getItem('bbmp_muted') === 'true';
} catch {
  muted = false;
}

function getContext() {
  if (muted) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({
  freq,
  endFreq = null,
  type = 'sine',
  duration = 0.12,
  volume = 0.15,
  delay = 0,
}) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function isSoundMuted() {
  return muted;
}

export function toggleSoundMute() {
  muted = !muted;
  try {
    localStorage.setItem('bbmp_muted', String(muted));
  } catch {
    // Ignore storage restrictions
  }
  return muted;
}

// Soft pop when lifting a block from the tray
export function playPick() {
  playTone({ freq: 340, endFreq: 480, type: 'triangle', duration: 0.06, volume: 0.1 });
}

// Crisp snap when placing a block on the board
export function playPlace() {
  playTone({ freq: 220, endFreq: 130, type: 'sine', duration: 0.09, volume: 0.18 });
  playTone({ freq: 520, endFreq: 420, type: 'triangle', duration: 0.05, volume: 0.08 });
}

// Ascending chime that pitches higher with combos and multi-line clears
export function playClear(linesCleared = 1, combo = 1) {
  const basePitch = 440 * Math.pow(1.06, Math.min(combo - 1, 10));
  const notes = [1, 1.25, 1.5]; // Major triad
  if (linesCleared >= 2) notes.push(2); // Octave sparkle on multi-clear

  notes.forEach((mult, idx) => {
    playTone({
      freq: basePitch * mult,
      type: 'triangle',
      duration: 0.2,
      volume: 0.14,
      delay: idx * 0.055,
    });
  });
}

// Punchy sound when sending garbage blocks in 1v1 Attack
export function playAttack() {
  playTone({ freq: 620, endFreq: 980, type: 'sawtooth', duration: 0.14, volume: 0.09 });
  playTone({ freq: 880, endFreq: 1320, type: 'triangle', duration: 0.16, volume: 0.12, delay: 0.07 });
}

// Low thud when receiving garbage blocks
export function playGarbage() {
  playTone({ freq: 140, endFreq: 65, type: 'sawtooth', duration: 0.22, volume: 0.16 });
}

// Descending arcade tone on game over
export function playGameOver() {
  const notes = [392, 349, 311, 261];
  notes.forEach((freq, idx) => {
    playTone({
      freq,
      type: 'triangle',
      duration: 0.18,
      volume: 0.14,
      delay: idx * 0.12,
    });
  });
}