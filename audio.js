/* ============================================================
   ROMANTIC AUDIO ENGINE — Web Audio API
   Zero external downloads (instant mobile load):
   - Dreamy felt-piano / music-box melody + warm string pad
     in F major (Fmaj7 → Dm9 → Bbmaj7 → C6/9) through a
     procedural stereo hall reverb.
   - Synced foley & cinematic SFX for bow draw, string twang,
     arrow whoosh, heart strike, flood swell, wish chimes,
     golden bloom, and tree blossom sparkles.
   ============================================================ */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, Bb5: 932.33,
  C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91,
};

/* 4-chord romantic progression (1 bar = 4 beats at ~68 BPM, 0.88s/beat) */
const PROGRESSION = [
  {
    pad: ['F3', 'C4', 'E4', 'A4'],
    arp: ['F4', 'A4', 'C5', 'E5', 'A5', 'E5', 'C5', 'A4'],
    mel: [
      { step: 0, note: 'A5', dur: 1.8, vel: 0.48 },
      { step: 3, note: 'G5', dur: 0.9, vel: 0.36 },
      { step: 4, note: 'F5', dur: 1.5, vel: 0.42 },
      { step: 6, note: 'E5', dur: 1.2, vel: 0.34 },
    ],
  },
  {
    pad: ['D3', 'A3', 'E4', 'F4'],
    arp: ['D4', 'F4', 'A4', 'E5', 'F5', 'E5', 'A4', 'F4'],
    mel: [
      { step: 0, note: 'F5', dur: 1.9, vel: 0.46 },
      { step: 3, note: 'E5', dur: 0.9, vel: 0.36 },
      { step: 4, note: 'D5', dur: 1.8, vel: 0.42 },
      { step: 7, note: 'C5', dur: 0.9, vel: 0.32 },
    ],
  },
  {
    pad: ['Bb3', 'F4', 'A4', 'D5'],
    arp: ['Bb3', 'F4', 'A4', 'D5', 'F5', 'D5', 'A4', 'F4'],
    mel: [
      { step: 0, note: 'D5', dur: 1.4, vel: 0.44 },
      { step: 2, note: 'F5', dur: 1.2, vel: 0.44 },
      { step: 4, note: 'A5', dur: 1.8, vel: 0.50 },
      { step: 6, note: 'G5', dur: 1.1, vel: 0.38 },
    ],
  },
  {
    pad: ['C3', 'G3', 'D4', 'E4'],
    arp: ['C4', 'E4', 'G4', 'D5', 'E5', 'D5', 'G4', 'E4'],
    mel: [
      { step: 0, note: 'G5', dur: 2.0, vel: 0.46 },
      { step: 4, note: 'E5', dur: 1.4, vel: 0.40 },
      { step: 6, note: 'C5', dur: 1.5, vel: 0.36 },
    ],
  },
];

class RomanticAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.reverb = null;
    this.noiseBuf = null;

    this.muted = false;
    this.started = false;
    this.musicTimer = 0;
    this.barIndex = 0;
    this.lastDrawSfx = 0;
    this.onStateChange = null;
  }

  _init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;

    const ctx = new AC();
    this.ctx = ctx;

    // Master bus with gentle limiter-like headroom
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Warm stereo hall reverb
    this.reverb = this._makeReverb(ctx, 2.5, 2.2);
    const revWet = ctx.createGain();
    revWet.gain.value = 0.42;
    this.reverb.connect(revWet);
    revWet.connect(this.master);

    // Music bus (dry + reverb send)
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.62;
    this.musicBus.connect(this.master);
    this.musicBus.connect(this.reverb);

    // SFX bus (slightly brighter, light reverb send)
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.78;
    const sfxRev = ctx.createGain();
    sfxRev.gain.value = 0.28;
    this.sfxBus.connect(this.master);
    this.sfxBus.connect(sfxRev);
    sfxRev.connect(this.reverb);

    // Reusable white noise buffer for whoosh / shimmer
    const nLen = Math.floor(ctx.sampleRate * 1.2);
    this.noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) data[i] = Math.random() * 2 - 1;

    return true;
  }

  _makeReverb(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const w = (Math.random() * 2 - 1) * env;
        lp = lp * 0.65 + w * 0.35; // warm damped tail
        out[i] = lp;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  async unlock() {
    if (!this._init()) return false;
    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
    } catch (_) {
      return false;
    }
    if (this.ctx.state === 'running') {
      if (!this.started) {
        this.started = true;
        this._startMusicLoop();
      }
      this._notify();
      return true;
    }
    return false;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.ctx) {
      if (!this.muted) this.unlock();
      this._notify();
      return this.muted;
    }
    if (!this.muted && this.ctx.state === 'suspended') {
      this.unlock();
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, now, 0.08);
    this._notify();
    return this.muted;
  }

  isPlaying() {
    return !this.muted && !!this.ctx && this.ctx.state === 'running';
  }

  _notify() {
    if (this.onStateChange) this.onStateChange(this.isPlaying(), this.muted);
  }

  /* ============================================================
     ROMANTIC MUSIC ENGINE (Felt Piano + Warm String Pad)
     ============================================================ */
  _playFeltNote(freq, time, dur, vel = 0.35, bus = this.musicBus) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2600, freq * 3.6), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + dur);

    // Warm fundamental + gentle 2nd harmonic
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);
    const g2 = ctx.createGain();
    g2.gain.value = 0.11;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(bus);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel * 0.24, time + 0.022);
    g.gain.exponentialRampToValueAtTime(vel * 0.06, time + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.35);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.4);
    osc2.stop(time + dur + 0.4);
  }

  _playPadChord(notes, time, dur) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, time);
    lp.frequency.linearRampToValueAtTime(840, time + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(500, time + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.095, time + 0.85);
    g.gain.setValueAtTime(0.095, time + dur - 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.45);

    lp.connect(g);
    g.connect(this.musicBus);

    notes.forEach((n, idx) => {
      const freq = NOTE_FREQ[n];
      if (!freq) return;
      const o = ctx.createOscillator();
      o.type = idx === 0 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, time);
      o.detune.setValueAtTime((idx % 2 === 0 ? -4 : 4), time);
      o.connect(lp);
      o.start(time);
      o.stop(time + dur + 0.5);
    });
  }

  _scheduleBar(startTime) {
    const bar = PROGRESSION[this.barIndex % PROGRESSION.length];
    const stepDur = 0.44; // eighth note at ~68 BPM
    const barDur = stepDur * 8;

    this._playPadChord(bar.pad, startTime, barDur);

    bar.arp.forEach((n, i) => {
      const f = NOTE_FREQ[n];
      if (!f) return;
      const vel = i === 0 ? 0.30 : (i % 2 === 0 ? 0.22 : 0.16);
      this._playFeltNote(f, startTime + i * stepDur, stepDur * 2.4, vel);
    });

    bar.mel.forEach((m) => {
      const f = NOTE_FREQ[m.note];
      if (!f) return;
      this._playFeltNote(f, startTime + m.step * stepDur, m.dur * stepDur * 2.1, m.vel);
    });

    this.barIndex++;
    return barDur;
  }

  _startMusicLoop() {
    if (this.musicTimer) return;
    let nextTime = this.ctx.currentTime + 0.08;
    const tick = () => {
      if (!this.ctx) return;
      while (nextTime < this.ctx.currentTime + 0.5) {
        const dur = this._scheduleBar(nextTime);
        nextTime += dur;
      }
      this.musicTimer = window.setTimeout(tick, 220);
    };
    tick();
  }

  /* ============================================================
     CINEMATIC SOUND EFFECTS (SFX)
     ============================================================ */
  playDrawTension(ratio) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastDrawSfx < 90) return;
    this.lastDrawSfx = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 140 + ratio * 120;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.08, t + 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.032 * (0.4 + ratio * 0.6), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playCue(name) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    if (name === 'release') {
      // Bowstring twang
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, t);
      osc.frequency.exponentialRampToValueAtTime(92, t + 0.24);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.3);
      return;
    }

    if (name === 'whoosh') {
      // Airy arrow flight
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      bp.frequency.setValueAtTime(600, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 0.14);
      bp.frequency.exponentialRampToValueAtTime(900, t + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(t);
      src.stop(t + 0.3);
      return;
    }

    if (name === 'hit') {
      // Heart strike: warm thump + sparkling chime chord
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, t);
      sub.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      sg.gain.setValueAtTime(0.26, t);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      sub.start(t);
      sub.stop(t + 0.24);

      ['F5', 'A5', 'C6', 'E6'].forEach((n, i) => {
        this._playFeltNote(NOTE_FREQ[n], t + i * 0.035, 1.1, 0.34, this.sfxBus);
      });
      return;
    }

    if (name === 'flood') {
      // Lush rising harp sweep into the rose flood
      const notes = ['F4', 'A4', 'C5', 'E5', 'F5', 'A5', 'C6'];
      notes.forEach((n, i) => {
        this._playFeltNote(NOTE_FREQ[n], t + i * 0.045, 0.9, 0.24, this.sfxBus);
      });
      return;
    }

    if (name === 'wish') {
      this._playFeltNote(NOTE_FREQ.C6, t, 0.9, 0.26, this.sfxBus);
      this._playFeltNote(NOTE_FREQ.E6, t + 0.07, 1.0, 0.22, this.sfxBus);
      return;
    }

    if (name === 'wish2') {
      this._playFeltNote(NOTE_FREQ.D6, t, 0.9, 0.26, this.sfxBus);
      this._playFeltNote(NOTE_FREQ.F6, t + 0.08, 1.2, 0.24, this.sfxBus);
      return;
    }

    if (name === 'bloom') {
      // Radiant golden transition swell + sparkle
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1400, t);
      hp.frequency.exponentialRampToValueAtTime(4200, t + 0.55);
      hp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxBus);
      src.start(t);
      src.stop(t + 0.8);

      ['F5', 'G5', 'A5', 'C6', 'E6', 'F6'].forEach((n, i) => {
        this._playFeltNote(NOTE_FREQ[n], t + i * 0.06, 1.5, 0.26, this.sfxBus);
      });
      return;
    }

    if (name === 'grow') {
      // Soft blooming sparkles as the purple blossom tree opens
      const notes = ['A5', 'C6', 'E6', 'F6', 'C6', 'A5', 'D6', 'F6'];
      notes.forEach((n, i) => {
        this._playFeltNote(NOTE_FREQ[n], t + 0.9 + i * 0.26, 1.3, 0.18, this.sfxBus);
      });
    }
  }
}

export const audio = new RomanticAudio();
