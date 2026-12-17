const NOTE_FREQS = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, C6: 1046.50,
};

// Upbeat Yolkfolk adventure melody inspired by classic Dizzy chiptune bounce
const TITLE_TRACK = [
  ['C5', 0.22], ['E5', 0.22], ['G5', 0.22], ['E5', 0.22],
  ['F5', 0.22], ['A5', 0.22], ['G5', 0.44],
  ['D5', 0.22], ['F5', 0.22], ['E5', 0.22], ['C5', 0.22],
  ['D5', 0.44], ['G4', 0.44],
  ['C5', 0.22], ['E5', 0.22], ['G5', 0.22], ['C6', 0.22],
  ['A5', 0.22], ['G5', 0.22], ['E5', 0.44],
  ['F5', 0.22], ['D5', 0.22], ['E5', 0.22], ['C5', 0.22],
  ['D5', 0.22], ['B4', 0.22], ['C5', 0.44],
];

const VILLAGE_TRACK = [
  ['G4', 0.18], ['C5', 0.18], ['E5', 0.18], ['G5', 0.18],
  ['E5', 0.18], ['C5', 0.18], ['D5', 0.36],
  ['F5', 0.18], ['D5', 0.18], ['B4', 0.18], ['G4', 0.18],
  ['C5', 0.36], ['E5', 0.36],
  ['A4', 0.18], ['C5', 0.18], ['F5', 0.18], ['A5', 0.18],
  ['G5', 0.18], ['E5', 0.18], ['D5', 0.36],
  ['G4', 0.18], ['B4', 0.18], ['D5', 0.18], ['B4', 0.18],
  ['C5', 0.54], [null, 0.18],
];

const MINE_TRACK = [
  ['E4', 0.28], ['G4', 0.28], ['B4', 0.28], ['G4', 0.28],
  ['F4', 0.28], ['A4', 0.28], ['C5', 0.28], ['A4', 0.28],
  ['E4', 0.28], ['G4', 0.28], ['Fs5', 0.28], ['E5', 0.28],
  ['B4', 0.56], [null, 0.28],
];

const CASTLE_TRACK = [
  ['D4', 0.20], ['F4', 0.20], ['A4', 0.20], ['Bb4', 0.20],
  ['A4', 0.20], ['G4', 0.20], ['F4', 0.20], ['E4', 0.20],
  ['D4', 0.20], ['A4', 0.20], ['D5', 0.20], ['C5', 0.20],
  ['Bb4', 0.40], ['A4', 0.40],
];

const BOSS_TRACK = [
  ['E4', 0.14], ['E5', 0.14], ['D5', 0.14], ['C5', 0.14],
  ['B4', 0.14], ['C5', 0.14], ['D5', 0.14], ['B4', 0.14],
  ['C5', 0.14], ['A4', 0.14], ['B4', 0.14], ['G4', 0.14],
  ['A4', 0.28], ['E4', 0.28],
];

const TRACKS = {
  title: TITLE_TRACK,
  village: VILLAGE_TRACK,
  mine: MINE_TRACK,
  castle: CASTLE_TRACK,
  boss: BOSS_TRACK,
};

export function getTrackNotes(mode) {
  return TRACKS[mode] || VILLAGE_TRACK;
}

export class RetroAudio {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxMuted = false;
    this.musicVolume = 0.55;
    this.sfxVolume = 0.75;
    this.trackMode = 'title';
    this.noteIndex = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicEnabled && !this.timerId) {
      this.startLoop();
    }
  }

  setTrackMode(mode) {
    if (this.trackMode === mode) return;
    this.trackMode = mode;
    this.noteIndex = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  startLoop() {
    if (this.timerId) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.nextNoteTime = Math.max(this.nextNoteTime, ctx.currentTime + 0.05);
    this.timerId = window.setInterval(() => this.scheduler(), 45);
  }

  stopLoop() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  scheduler() {
    if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
    const track = getTrackNotes(this.trackMode);
    while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
      const [note, dur] = track[this.noteIndex % track.length];
      if (note && NOTE_FREQS[note]) {
        this.scheduleMusicNote(NOTE_FREQS[note], this.nextNoteTime, dur);
      }
      this.nextNoteTime += dur;
      this.noteIndex = (this.noteIndex + 1) % track.length;
    }
  }

  scheduleMusicNote(freq, startTime, dur) {
    const ctx = this.ctx;
    if (!ctx || this.musicVolume <= 0.005) return;

    const lead = ctx.createOscillator();
    const leadGain = ctx.createGain();
    lead.type = 'square';
    lead.frequency.setValueAtTime(freq, startTime);

    const vol = 0.085 * this.musicVolume;
    leadGain.gain.setValueAtTime(0.0001, startTime);
    leadGain.gain.exponentialRampToValueAtTime(vol, startTime + 0.015);
    leadGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.9);

    lead.connect(leadGain);
    leadGain.connect(ctx.destination);
    lead.start(startTime);
    lead.stop(startTime + dur);

    // Subtle triangle bass one octave below
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(freq * 0.5, startTime);
    bassGain.gain.setValueAtTime(vol * 0.65, startTime);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.85);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(startTime);
    bass.stop(startTime + dur);
  }

  playTone(freqStart, freqEnd, dur, type = 'square', gainScale = 0.12) {
    if (this.sfxMuted || this.sfxVolume <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }

    const vol = gainScale * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  playJump() {
    this.playTone(240, 560, 0.14, 'square', 0.11);
  }

  playBounce() {
    this.playTone(190, 760, 0.22, 'triangle', 0.16);
  }

  playStar() {
    this.playTone(660, 1320, 0.16, 'square', 0.13);
    setTimeout(() => this.playTone(990, 1580, 0.14, 'triangle', 0.11), 55);
  }

  playPickup() {
    this.playTone(440, 740, 0.11, 'triangle', 0.14);
  }

  playPuzzle() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.16, 'square', 0.13), idx * 75);
    });
  }

  playDoor() {
    this.playTone(320, 480, 0.12, 'triangle', 0.12);
  }

  playHurt() {
    this.playTone(260, 75, 0.22, 'sawtooth', 0.15);
  }

  playHocusPocus() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 0.22, 'triangle', 0.14), idx * 120);
    });
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 0.26, 'square', 0.14), idx * 110);
    });
  }
}
