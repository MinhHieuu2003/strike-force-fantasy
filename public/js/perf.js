// v12 Performance & Graphics Quality Manager (Adaptive DPR, Particle Budget, FPS Meter & Dirty-Checked DOM Updates)

const STORAGE_KEY = 'sfh_gfx_mode';

function loadSavedMode() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'auto' || v === 'smooth' || v === 'high') return v;
  } catch {}
  return 'auto';
}

export const perf = {
  mode: loadSavedMode(), // 'auto' | 'smooth' | 'high'
  autoDowngraded: false,
  fps: 60,
  _frames: 0,
  _accum: 0,
  _lowWindows: 0,
  _highWindows: 0,

  isSmooth() {
    return this.mode === 'smooth' || (this.mode === 'auto' && this.autoDowngraded);
  },

  getWorldDpr() {
    const dpr = window.devicePixelRatio || 1;
    return Math.min(dpr, this.isSmooth() ? 1.0 : 1.35);
  },

  getHudDpr() {
    const dpr = window.devicePixelRatio || 1;
    return Math.min(dpr, this.isSmooth() ? 1.0 : 1.5);
  },

  getMaxParticles() {
    return this.isSmooth() ? 64 : 140;
  },

  getAmbientScale() {
    return this.isSmooth() ? 0.45 : 1.0;
  },

  getLabel() {
    if (this.mode === 'smooth') return '🚀 Đồ họa: MƯỢT';
    if (this.mode === 'high') return '✨ Đồ họa: CAO';
    return this.autoDowngraded ? '⚡ Đồ họa: AUTO (Mượt)' : '⚡ Đồ họa: AUTO';
  },

  getShortLabel() {
    if (this.mode === 'smooth') return '🚀 MƯỢT';
    if (this.mode === 'high') return '✨ CAO';
    return this.autoDowngraded ? '⚡ MƯỢT' : '⚡ AUTO';
  },

  cycleMode(onResize) {
    this.mode = this.mode === 'auto' ? 'smooth' : (this.mode === 'smooth' ? 'high' : 'auto');
    if (this.mode !== 'auto') this.autoDowngraded = false;
    this._lowWindows = 0;
    this._highWindows = 0;
    try { localStorage.setItem(STORAGE_KEY, this.mode); } catch {}
    if (onResize) onResize();
    return this.getLabel();
  },

  // Returns true whenever FPS window updates (~every 0.45s)
  tickFrame(rawDt, onResize) {
    this._frames += 1;
    this._accum += rawDt;
    if (this._accum < 0.45) return false;

    const instFps = Math.round(this._frames / this._accum);
    this.fps = Math.round(this.fps * 0.35 + instFps * 0.65);
    this._frames = 0;
    this._accum = 0;

    if (this.mode === 'auto') {
      if (this.fps < 42 && !this.autoDowngraded) {
        this._lowWindows += 1;
        this._highWindows = 0;
        if (this._lowWindows >= 3) {
          this.autoDowngraded = true;
          this._lowWindows = 0;
          if (onResize) onResize();
        }
      } else if (this.fps >= 58 && this.autoDowngraded) {
        this._highWindows += 1;
        this._lowWindows = 0;
        if (this._highWindows >= 8) {
          this.autoDowngraded = false;
          this._highWindows = 0;
          if (onResize) onResize();
        }
      } else {
        this._lowWindows = 0;
        this._highWindows = 0;
      }
    }
    return true;
  },
};

// Dirty-checked DOM mutators to prevent unnecessary browser style/layout thrashing at 60-144 FPS!
export function setTextIfChanged(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

export function setWidthPctIfChanged(el, pctStr) {
  if (el && el.style.width !== pctStr) el.style.width = pctStr;
}

export function setClassIfChanged(el, cls) {
  if (el && el.className !== cls) el.className = cls;
}
