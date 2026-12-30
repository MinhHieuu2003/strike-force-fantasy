import { SOUNDS } from './mapSources.js';
import { ART_SCALE } from './maps.js';
import { CUES } from './audioCues.js';
import { CASTS, EFFECTS } from './audioPalette.js';

const tracks = new Set(['village', 'liurnia', 'erdtree', 'altus', 'mountaintop', 'farum', 'lobby']);
const url = name => new URL('../assets/audio/' + name + '.mp3', import.meta.url);

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxMuted = false;
    this.bgmMuted = false;
    this.track = null;
    this.music = null;
    this.loading = null;
    this.bank = null;
    this.active = new Set();
    this.last = new Map();
    this.voiceUntil = 0;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = this.ctx = new AudioCtx();
      const master = ctx.createDynamicsCompressor();
      master.threshold.value = -10;
      master.knee.value = 8;
      master.ratio.value = 6;
      master.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = .55;
      this.musicBus.connect(master);
      this.fxBus = ctx.createGain();
      this.fxBus.gain.value = .78;
      this.fxBus.connect(master);
      this.loadBank();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.clearEffects();
          ctx.suspend().catch(() => {});
        } else ctx.resume().catch(() => {});
      });
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }

  async load(name, signal) {
    const response = await fetch(url(name), { signal });
    if (!response.ok) throw Error('HTTP ' + response.status);
    return this.ctx.decodeAudioData(await response.arrayBuffer());
  }

  loadBank() {
    if (this.bank || this.bankLoading) return;
    this.bankLoading = this.load('cues')
      .then(buffer => { this.bank = buffer; this.syncAmbience(); })
      .catch(err => console.warn('Audio cues unavailable', err))
      .finally(() => { this.bankLoading = null; });
  }

  toggleSfx() {
    this.sfxMuted = !this.sfxMuted;
    if (this.sfxMuted) this.clearEffects();
    else {
      this.unlock();
      if (this.ctx) this.loadBank();
      this.play('ui_click');
    }
    this.syncAmbience();
    return !this.sfxMuted;
  }

  toggleBgm() {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmMuted) this.stopMusic();
    else if (this.track) this.startBgm(this.track);
    return !this.bgmMuted;
  }

  stopMusic() {
    this.fanfare?.stop();
    this.fanfare = null;
    this.loading?.abort();
    this.loading = null;
    if (!this.music) return;
    const now = this.ctx.currentTime;
    this.music.gain.gain.setTargetAtTime(0, now, .026);
    this.music.source.stop(now + .16);
    this.music = null;
  }

  async startBgm(name) {
    if (!tracks.has(name)) return;
    this.unlock();
    if (this.ctx) this.loadBank();
    if (name === this.track && (this.loading || this.music)) return;
    this.stopMusic();
    this.track = name;
    this.syncAmbience();
    if (!this.ctx || this.bgmMuted) return;
    // Decoding can finish after a practice map change, even after aborting fetch.
    const request = this.loading = new AbortController();
    try {
      const buffer = await this.load(name, request.signal);
      if (request.signal.aborted) return;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, this.ctx.currentTime, .11);
      source.connect(gain).connect(this.musicBus);
      source.start();
      this.music = { source, gain, name };
    } catch (err) {
      if (!request.signal.aborted) console.warn('Music unavailable: ' + name, err);
    } finally {
      if (this.loading === request) this.loading = null;
    }
  }

  stopBgm() {
    this.track = null;
    this.syncAmbience();
    this.stopMusic();
  }

  // Each environment has padded, crossfaded loop points in the same decoded bank.
  // It follows the effects switch even when the music is off.
  syncAmbience() {
    if (this.ambience?.name === this.track && !this.sfxMuted) return;
    if (this.ambience) {
      const now = this.ctx.currentTime;
      this.ambience.gain.gain.setTargetAtTime(0, now, .025);
      this.ambience.source.stop(now + .14);
      if (this.ambientSpot) {
        this.ambientSpot.gain.gain.setTargetAtTime(0, now, .025);
        this.ambientSpot.source.stop(now + .14);
        this.ambientSpot = null;
      }
      this.ambience = null;
    }
    if (!this.bank || !CUES[this.track] || this.sfxMuted) return;
    this.ambience = this.loop(this.track, .115);
    const spot = SOUNDS[this.track];
    if (spot) this.ambientSpot = this.loop(spot.key, 0);
  }

  loop(name, volume) {
    const [start, duration] = CUES[name];
    const source = this.ctx.createBufferSource();
    source.buffer = this.bank;
    source.loop = true;
    source.loopStart = start;
    source.loopEnd = start + duration;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, this.ctx.currentTime, .2);
    source.connect(gain).connect(this.fxBus);
    source.start(0, start);
    return { name, source, gain };
  }

  updateSpot(hero) {
    // Use the nearest emitter, not multiple copies of the same loop.
    const now = this.ctx.currentTime;
    if (now < (this.ambientSpot.next ?? 0)) return;
    this.ambientSpot.next = now + .06;
    let level = 0;
    for (const [x,y,gain] of SOUNDS[this.track].points) {
      const d = Math.hypot(hero.x / ART_SCALE - x, (hero.y - 34) / ART_SCALE - y);
      level = Math.max(level, gain * Math.max(0, 1 - d / 160) ** 2);
    }
    this.ambientSpot.gain.gain.setTargetAtTime(level, now, .11);
  }

  // Both local physics and remote interpolation already animate these phases.
  movement(hero) {
    if (hero && this.ambientSpot) this.updateSpot(hero);
    if (!hero || hero.downed || hero.spawnPrepTimer > 0 || this.sfxMuted || !this.bank) return;
    const phase = hero.onLadder ? hero.climbPhase : hero.runPhase;
    const step = Math.floor(phase / Math.PI);
    const moving = hero.onLadder ? Math.abs(hero.vy) > 10 : hero.onGround && Math.abs(hero.vx) > 22;
    if (moving && this.stepIndex != null && step !== this.stepIndex && this.climbing === hero.onLadder) {
      this.play(hero.onLadder ? 'climb' : 'footstep');
    }
    if (hero.onGround && this.falling) this.play('land');
    this.falling = !hero.onGround && !hero.onLadder && hero.vy > 310;
    this.climbing = hero.onLadder;
    this.stepIndex = step;
  }

  clearEffects() {
    this.stepIndex = null;
    this.falling = false;
    this.selfVoiceUntil = 0;
    for (const node of this.active) node.stop();
    this.active.clear();
    this.fanfare = null;
    this.last.clear();
    this.voiceUntil = 0;
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.value = .55;
    }
    this.stopAnnouncement();
  }

  stopAnnouncement() {
    if (this.announcement) {
      const { node, gain } = this.announcement;
      const now = this.ctx.currentTime;
      gain.gain.setTargetAtTime(0, now, .006);
      node.stop(now + .03);
      this.announcement = null;
    }
    if (this.spokenLine) {
      window.speechSynthesis.cancel();
      this.spokenLine = null;
    }
  }

  layer(output, [key, rate, level, delay = 0], variation = 1) {
    const isFanfare = key === 'dragonFanfare';
    if (isFanfare && this.bgmMuted) return;
    const [start, length] = CUES[key];
    const node = this.ctx.createBufferSource();
    node.buffer = this.bank;
    node.playbackRate.value = rate * variation;
    const gain = this.ctx.createGain();
    gain.gain.value = level;
    node.connect(gain).connect(output);
    this.active.add(node);
    if (isFanfare) {
      this.fanfare?.stop();
      this.fanfare = node;
    }
    node.onended = () => {
      this.active.delete(node);
      if (node === this.fanfare) this.fanfare = null;
      if (node === this.announcement?.node) this.announcement = null;
    };
    node.start(this.ctx.currentTime + delay, start, length);
    return { node, gain };
  }

  // Short feedback on first click and on browsers that cannot decode the pack.
  fallback(output, name) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    const base = name === 'ui_click' ? 960 : 190 + name.charCodeAt(0) * 2;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * .36, t + .085);
    gain.gain.setValueAtTime(.07, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + .09);
    osc.connect(gain).connect(output);
    osc.start();
    osc.stop(t + .1);
    this.active.add(osc);
    osc.onended = () => this.active.delete(osc);
  }

  play(name, event = {}, listener = null) {
    if (this.sfxMuted || typeof window === 'undefined' || document.hidden) return;
    this.unlock();
    if (!this.ctx) return;
    const { weapon, voice, slot, x, red } = event;
    const layers = slot ? CASTS[weapon]?.[slot] : EFFECTS[name];
    if (!Array.isArray(layers)) return;
    const now = this.ctx.currentTime;
    const dx = listener && Number.isFinite(x) ? x - listener.x : 0;
    const local = event.actor != null && event.actor === listener?.slotId;
    const id = (local ? 'self' : 'world') + (slot ? weapon + slot : name);
    // Limit repeated projectiles and summon hits without suppressing the local cast.
    if (now - (this.last.get(id) ?? -1) < (slot ? .08 : .052)) return;
    if (this.active.size >= (local && slot ? 48 : 36)) return;
    this.last.set(id, now);
    const bus = this.ctx.createGain();
    bus.gain.value = local ? 1 : 1 / (1 + Math.abs(dx) / 590);
    if (dx && this.ctx.createStereoPanner) {
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = Math.max(-.76, Math.min(.76, dx / 900));
      bus.connect(pan).connect(this.fxBus);
    } else bus.connect(this.fxBus);
    if (!this.bank) return this.fallback(bus, name);
    const variation = slot ? 1 : .966 + Math.random() * .068;
    for (const layer of layers) this.layer(bus, layer, variation);
    if (red && weapon === 'beast_staff' && slot === 'Q') this.layer(bus, ['crow', 1.15, .49]);
    if (!voice || !CUES[voice] || (!local && (now < this.voiceUntil || Math.abs(dx) > 870))) return;
    if (local && now < this.selfVoiceUntil) return;
    if (local) this.selfVoiceUntil = now + .3;
    this.layer(bus, [voice, 1, local ? 1.08 : .78]);
    this.duckMusic(CUES[voice][1]);
  }

  duckMusic(seconds) {
    const now = this.ctx.currentTime;
    this.voiceUntil = Math.max(this.voiceUntil, now + seconds);
    const volume = this.musicBus.gain;
    volume.cancelScheduledValues(now);
    volume.setTargetAtTime(.34, now, .035);
    volume.setTargetAtTime(.55, this.voiceUntil, .16);
  }

  playAnnouncer(kind) {
    if (this.sfxMuted || typeof window === 'undefined' || document.hidden) return;
    const phrase = { double: 'Double Kill!', triple: 'Triple Kill!', clean: 'Clean! Team Wipe!' }[kind];
    if (typeof phrase !== 'string') return;
    this.unlock();
    this.stopAnnouncement();
    if (this.bank) {
      // The call and its impacts are one clip. Keep it centred, at a fixed
      // pitch and outside the combat sound cap even in a crowded fight.
      this.announcement = this.layer(this.fxBus, [kind, 1, 1.1]);
      this.duckMusic(CUES[kind][1] - .4);
      return;
    }
    // The platform voice is only needed before decoding or on a failed load.
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const line = this.spokenLine = new SpeechSynthesisUtterance(phrase);
    line.lang = 'en-US';
    line.pitch = .75;
    line.volume = .9;
    line.onend = line.onerror = () => { if (this.spokenLine === line) this.spokenLine = null; };
    window.speechSynthesis.speak(line);
  }
}

export const audio = new SoundEngine();
