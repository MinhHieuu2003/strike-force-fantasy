// Procedural Web Audio API Sound Engine:
// - Crisp weapon, spell, hit, shield, jump, pickup SFX
// - Looping Heroic Fantasy Action BGM
// - Epic Announcer ("DOUBLE KILL!", "TRIPLE KILL!", "CLEAN!") with dramatic brass/synth sting + speech

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxMuted = false;
    this.bgmMuted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  toggleSfx() {
    this.sfxMuted = !this.sfxMuted;
    return !this.sfxMuted;
  }

  toggleBgm() {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmMuted) this.stopBgm();
    else this.startBgm();
    return !this.bgmMuted;
  }

  tone(freq, dur, type = 'triangle', vol = 0.14, freqEnd = null, delay = 0) {
    if (this.sfxMuted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, filterFreq = 1200, filterType = 'bandpass', vol = 0.15, delay = 0) {
    if (this.sfxMuted || !this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(filterFreq, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  play(name) {
    this.unlock();
    if (this.sfxMuted || !this.ctx) return;
    switch (name) {
      case 'sword':
        this.noise(0.11, 2400, 'highpass', 0.12);
        this.tone(420, 0.11, 'sawtooth', 0.09, 140);
        break;
      case 'spear':
        this.noise(0.09, 3200, 'bandpass', 0.11);
        this.tone(620, 0.09, 'triangle', 0.1, 240);
        break;
      case 'hammer':
        this.tone(130, 0.28, 'sawtooth', 0.19, 38);
        this.noise(0.24, 420, 'lowpass', 0.2);
        break;
      case 'block':
        this.tone(860, 0.12, 'square', 0.09, 520);
        this.tone(1280, 0.09, 'triangle', 0.08, 920);
        break;
      case 'shield_wall':
        this.tone(240, 0.28, 'triangle', 0.14, 520);
        this.tone(480, 0.25, 'sine', 0.1, 760, 0.06);
        break;
      case 'vanguard_ult':
        // Massive thunderous ground-shattering explosion boom!
        this.noise(0.14, 1500, 'bandpass', 0.36);
        this.noise(0.68, 360, 'lowpass', 0.48);
        this.noise(0.45, 220, 'lowpass', 0.38, 0.08);
        this.tone(175, 0.42, 'sawtooth', 0.32, 34);
        this.tone(105, 0.62, 'sine', 0.42, 26);
        this.tone(68, 0.55, 'triangle', 0.34, 24, 0.06);
        break;
      case 'fireball':
        this.noise(0.18, 800, 'bandpass', 0.13);
        this.tone(320, 0.18, 'sawtooth', 0.1, 110);
        break;
      case 'explode':
        this.noise(0.34, 450, 'lowpass', 0.22);
        this.tone(120, 0.34, 'sawtooth', 0.16, 35);
        break;
      case 'ice':
        this.tone(1180, 0.14, 'sine', 0.1, 1680);
        this.noise(0.11, 4200, 'highpass', 0.08);
        break;
      case 'freeze':
        this.tone(1560, 0.18, 'triangle', 0.12, 820);
        this.tone(2100, 0.16, 'sine', 0.1, 1200, 0.05);
        break;
      case 'blizzard':
        this.noise(0.75, 1900, 'bandpass', 0.16);
        this.tone(720, 0.5, 'sine', 0.09, 1340);
        this.tone(1080, 0.45, 'triangle', 0.08, 640, 0.12);
        break;
      case 'lightning':
        this.noise(0.18, 3600, 'highpass', 0.17);
        this.tone(980, 0.15, 'sawtooth', 0.12, 160);
        break;
      case 'thunder':
        this.noise(0.45, 900, 'lowpass', 0.28);
        this.noise(0.16, 4800, 'highpass', 0.2);
        this.tone(160, 0.42, 'sawtooth', 0.18, 38);
        break;
      case 'blink':
        this.tone(360, 0.16, 'sine', 0.12, 1240);
        this.tone(940, 0.12, 'triangle', 0.08, 420, 0.06);
        break;
      case 'arrow':
        this.tone(540, 0.08, 'triangle', 0.1, 210);
        this.noise(0.07, 2900, 'bandpass', 0.08);
        break;
      case 'xbow':
        this.tone(780, 0.09, 'square', 0.1, 180);
        this.noise(0.08, 3400, 'highpass', 0.11);
        break;
      case 'mark_ult':
        this.tone(880, 0.22, 'sawtooth', 0.11, 1420);
        this.tone(660, 0.2, 'triangle', 0.1, 1100, 0.04);
        break;
      case 'roll':
        this.noise(0.13, 1200, 'lowpass', 0.1);
        break;
      case 'heal':
        this.tone(523, 0.16, 'sine', 0.1, 659);
        this.tone(659, 0.22, 'sine', 0.1, 784, 0.07);
        break;
      case 'holy_wave':
        this.tone(440, 0.24, 'triangle', 0.12, 880);
        this.tone(660, 0.22, 'sine', 0.1, 990, 0.05);
        break;
      case 'revive':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.13, f * 1.02, i * 0.07));
        break;
      case 'crit':
        this.tone(1120, 0.12, 'square', 0.13, 1680);
        this.tone(1680, 0.16, 'triangle', 0.12, 2240, 0.05);
        break;
      case 'pickup':
        this.tone(587, 0.12, 'sine', 0.13, 880);
        this.tone(880, 0.18, 'sine', 0.13, 1174, 0.08);
        break;
      case 'jump':
        this.tone(210, 0.11, 'sine', 0.08, 410);
        break;
      case 'jumppad':
        this.tone(240, 0.24, 'triangle', 0.14, 920);
        break;
      case 'kill':
        this.tone(330, 0.14, 'sawtooth', 0.11, 440);
        this.tone(554, 0.2, 'triangle', 0.12, 660, 0.06);
        break;
      case 'ui_click':
        this.tone(640, 0.05, 'sine', 0.07, 820);
        break;
      case 'empower':
        this.tone(330, 0.22, 'triangle', 0.14, 660);
        this.tone(495, 0.24, 'sine', 0.12, 990, 0.05);
        break;
      case 'sword_dash':
        this.noise(0.18, 2800, 'highpass', 0.17);
        this.tone(580, 0.18, 'sawtooth', 0.14, 190);
        break;
      case 'sword_spin':
        this.noise(0.28, 1800, 'bandpass', 0.2);
        this.tone(440, 0.26, 'sawtooth', 0.15, 760);
        this.tone(660, 0.24, 'triangle', 0.12, 260, 0.06);
        break;
      case 'spear_throw':
        this.noise(0.22, 3400, 'bandpass', 0.18);
        this.tone(820, 0.22, 'sawtooth', 0.15, 190);
        break;
      case 'execute':
        this.tone(110, 0.45, 'sawtooth', 0.22, 42);
        this.tone(880, 0.28, 'square', 0.14, 1320, 0.04);
        this.noise(0.32, 650, 'lowpass', 0.24);
        break;
      case 'dagger':
        this.noise(0.07, 4200, 'highpass', 0.12);
        this.tone(760, 0.07, 'triangle', 0.09, 320);
        break;
      case 'shuriken':
        this.noise(0.08, 4800, 'bandpass', 0.11);
        this.tone(1180, 0.08, 'sine', 0.09, 540);
        break;
      case 'katana':
        this.noise(0.11, 3400, 'highpass', 0.14);
        this.tone(920, 0.12, 'sawtooth', 0.10, 260);
        break;
      case 'katana_parry':
        this.tone(1480, 0.16, 'square', 0.14, 2220);
        this.tone(1980, 0.22, 'triangle', 0.13, 1320, 0.04);
        this.noise(0.14, 3800, 'highpass', 0.16);
        break;
      case 'katana_ult':
        this.noise(0.18, 3600, 'highpass', 0.22);
        this.tone(1680, 0.14, 'sawtooth', 0.15, 220);
        this.tone(130, 0.36, 'sine', 0.24, 38, 0.05);
        break;
      case 'smoke':
        this.noise(0.42, 720, 'lowpass', 0.22);
        this.tone(190, 0.24, 'sine', 0.12, 68);
        break;
      case 'shadow_step':
        this.noise(0.16, 1800, 'bandpass', 0.16);
        this.tone(420, 0.14, 'sawtooth', 0.12, 980);
        this.tone(880, 0.12, 'triangle', 0.11, 280, 0.04);
        break;
      case 'double_jump':
        this.noise(0.09, 2600, 'bandpass', 0.11);
        this.tone(320, 0.12, 'sine', 0.10, 680);
        break;
      case 'summon':
        this.tone(294, 0.24, 'triangle', 0.13, 588);
        this.tone(440, 0.28, 'sine', 0.12, 880, 0.06);
        break;
      case 'golem_slam':
        this.noise(0.48, 340, 'lowpass', 0.34);
        this.tone(120, 0.44, 'sawtooth', 0.24, 32);
        this.tone(72, 0.5, 'sine', 0.30, 24, 0.04);
        break;
      case 'wolf_bite':
        this.noise(0.12, 1600, 'bandpass', 0.14);
        this.tone(360, 0.11, 'sawtooth', 0.11, 140);
        break;
      case 'drake_breath':
        this.noise(0.32, 1100, 'bandpass', 0.18);
        this.tone(420, 0.28, 'sawtooth', 0.12, 150);
        break;
      case 'skel_boom':
        this.noise(0.24, 900, 'lowpass', 0.2);
        this.tone(210, 0.22, 'sawtooth', 0.14, 52);
        break;
      case 'bird_flock':
        this.noise(0.26, 2200, 'bandpass', 0.16);
        this.tone(720, 0.12, 'sine', 0.10, 1180);
        this.tone(940, 0.14, 'triangle', 0.09, 620, 0.08);
        break;
      case 'soul_curse':
        this.tone(260, 0.34, 'sawtooth', 0.13, 120);
        this.tone(520, 0.28, 'sine', 0.11, 310, 0.05);
        this.noise(0.22, 950, 'bandpass', 0.12);
        break;
      case 'undead_rise':
        [196, 233, 294, 392].forEach((f, i) => this.tone(f, 0.38, 'sawtooth', 0.12, f * 0.96, i * 0.065));
        this.noise(0.32, 650, 'lowpass', 0.18, 0.05);
        break;
    }
  }

  // Epic Killstreak Announcer ("DOUBLE KILL", "TRIPLE KILL", "CLEAN")!
  playAnnouncer(kind) {
    this.unlock();
    if (this.sfxMuted) return;

    // 1. Dramatic Arena Synth Brass / Chime Fanfare
    if (kind === 'double') {
      this.tone(220, 0.35, 'sawtooth', 0.16, 220);
      this.tone(330, 0.35, 'sawtooth', 0.14, 330, 0.08);
      this.tone(440, 0.45, 'triangle', 0.18, 440, 0.16);
      this.noise(0.18, 900, 'lowpass', 0.15, 0.15);
    } else if (kind === 'triple') {
      [261, 329, 392, 523].forEach((f, idx) => {
        this.tone(f, 0.42, 'sawtooth', 0.15, f * 1.01, idx * 0.08);
      });
      this.tone(130, 0.65, 'sawtooth', 0.18, 98, 0.15);
      this.noise(0.28, 700, 'lowpass', 0.2, 0.22);
    } else if (kind === 'clean') {
      // Colossal triumphant chord for Team Wipe CLEAN!
      [293, 370, 440, 587, 740, 880].forEach((f, idx) => {
        this.tone(f, 0.72, idx % 2 === 0 ? 'sawtooth' : 'triangle', 0.14, f, idx * 0.055);
      });
      this.tone(146, 0.85, 'sine', 0.22, 110, 0.04);
      this.noise(0.36, 1600, 'bandpass', 0.18, 0.12);
    }

    // 2. Deep Arena Announcer Voice via Web Speech API (non-blocking, safe fallback)
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const phrase = kind === 'double' ? 'Double Kill!' : (kind === 'triple' ? 'Triple Kill!' : 'Clean! Team Wipe!');
        const u = new SpeechSynthesisUtterance(phrase);
        u.lang = 'en-US';
        u.rate = kind === 'clean' ? 0.92 : 1.02;
        u.pitch = 0.58; // Deep epic SFH/Unreal announcer tone!
        u.volume = 0.95;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // Synth fanfare already played cleanly
    }
  }

  // Heroic Fantasy Action BGM Loop (D-minor driving medieval-arcade pulse)
  startBgm() {
    if (this.bgmMuted || this.bgmPlaying) return;
    this.unlock();
    if (!this.ctx) return;
    this.bgmPlaying = true;
    const bassLine = [146.8, 146.8, 174.6, 146.8, 130.8, 130.8, 164.8, 130.8, 116.5, 116.5, 146.8, 174.6, 130.8, 146.8, 164.8, 130.8];
    const leadLine = [587.3, 0, 698.5, 659.3, 587.3, 0, 523.3, 440.0, 466.2, 0, 587.3, 523.3, 440.0, 523.3, 659.3, 0];

    const stepTick = () => {
      if (!this.bgmPlaying || this.bgmMuted || !this.ctx) return;
      if (this.ctx.state === 'running') {
        const i = this.bgmStep % bassLine.length;
        const t = this.ctx.currentTime;
        // Soft driving bass pulse
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassLine[i], t);
        bGain.gain.setValueAtTime(0.042, t);
        bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
        bOsc.connect(bGain); bGain.connect(this.ctx.destination);
        bOsc.start(t); bOsc.stop(t + 0.22);

        // Heroic melody arp
        const lead = leadLine[i];
        if (lead > 0) {
          const lOsc = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lOsc.type = 'sine';
          lOsc.frequency.setValueAtTime(lead, t);
          lGain.gain.setValueAtTime(0.028, t);
          lGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
          lOsc.connect(lGain); lGain.connect(this.ctx.destination);
          lOsc.start(t); lOsc.stop(t + 0.24);
        }
        this.bgmStep++;
      }
      this.bgmTimer = setTimeout(stepTick, 230);
    };
    stepTick();
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
  }
}

export const audio = new SoundEngine();
