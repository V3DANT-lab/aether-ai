// AETHER AI — audio engine.
//
// - Plays ElevenLabs audio (MP3 blob) through the Web Audio API.
// - Analyses the REAL generated audio (AnalyserNode) so the 3D face, HUD
//   rings and waveform react to the actual speech, not a fake animation.
// - A DynamicsCompressorNode prevents clipping; the OS master volume is
//   never touched — loudness is only the <audio> element volume (0..1).
//
// Fallback path: browser speechSynthesis (no analyser access exists for it,
// so a gentle envelope approximation drives the visuals there — documented
// in the README).

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.compressor = null;
    this.audioEl = null;
    this.sourceNode = null;
    this.level = 0; // 0..1 smoothed audio intensity
    this.freq = null; // Uint8Array frequency data
    this.playing = false;
    this._raf = null;
    this._freqData = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('web-audio-unavailable');
      this.ctx = new AC();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 20;
      this.compressor.ratio.value = 8;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.25;
      // source -> analyser -> compressor -> speakers (compressor = anti-clipping)
      this.analyser.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this._freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _element() {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.preload = 'auto';
    }
    return this.audioEl;
  }

  /** Play an object URL of generated speech. Resolves when playback finishes. */
  playBlobUrl(url, volume = 0.9) {
    return new Promise((resolve, reject) => {
      const el = this._element();
      el.src = url;
      el.volume = Math.min(1, Math.max(0, volume));
      try {
        this.ensureContext();
        if (!this.sourceNode) {
          this.sourceNode = this.ctx.createMediaElementSource(el);
          this.sourceNode.connect(this.analyser);
        }
      } catch (err) {
        reject(err);
        return;
      }
      this.playing = true;
      this._startLoop();
      const onEnded = () => {
        this.playing = false;
        cleanup();
        resolve(true);
      };
      const onError = () => {
        this.playing = false;
        cleanup();
        reject(new Error('audio-playback-error'));
      };
      const cleanup = () => {
        el.removeEventListener('ended', onEnded);
        el.removeEventListener('error', onError);
      };
      el.addEventListener('ended', onEnded);
      el.addEventListener('error', onError);
      el.play().catch((err) => {
        this.playing = false;
        cleanup();
        reject(err); // e.g. NotAllowedError (autoplay policy)
      });
    });
  }

  /**
   * Browser TTS fallback. Returns true when a matching voice was used,
   * 'no-voice' when the default voice had to be used, rejects when speech
   * synthesis is unavailable or fails.
   * opts.voiceURI: user-selected preferred voice (Settings panel).
   */
  speakBrowser(text, lang, volume = 0.9, { onstart, onend, voiceURI } = {}) {
    return new Promise((resolve, reject) => {
      if (!('speechSynthesis' in window)) {
        reject(new Error('speech-synthesis-unavailable'));
        return;
      }
      const synth = window.speechSynthesis;
      const voices = synth.getVoices() || [];
      const base = lang.split('-')[0];
      const voice =
        (voiceURI ? voices.find((v) => v.voiceURI === voiceURI) || null : null) ||
        voices.find((v) => v.lang === lang) ||
        voices.find((v) => (v.lang || '').startsWith(base)) ||
        null;

      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.volume = Math.min(1, Math.max(0, volume));
      u.rate = 0.95; // slightly slower = clear, natural Hindi/Marathi
      u.pitch = 1.0;
      if (voice) u.voice = voice;

      this.playing = true;
      this._startLoop();
      u.onstart = () => onstart && onstart();
      // Approximate audio envelope (Web Speech exposes no audio stream).
      u.onboundary = () => {
        this.level = 0.55;
      };
      const finish = () => {
        this.playing = false;
        onend && onend();
        resolve(voice ? true : 'no-voice');
      };
      u.onend = finish;
      u.onerror = (e) => {
        this.playing = false;
        reject(new Error('tts-error:' + (e.error || 'unknown')));
      };
      synth.cancel();
      synth.speak(u);
    });
  }

  /** Copy of the current frequency spectrum for visualisations. */
  getByteFrequency(arr) {
    if (this.analyser) {
      this.analyser.getByteFrequencyData(arr);
      return true;
    }
    return false;
  }

  stop() {
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.playing = false;
    this.level = 0;
    this._stopLoop();
  }

  _startLoop() {
    if (this._raf) return;
    const tick = () => {
      if (this.analyser) {
        this.analyser.getByteFrequencyData(this._freqData);
        this.freq = this._freqData;
        let sum = 0;
        for (let i = 0; i < this._freqData.length; i++) sum += this._freqData[i];
        const norm = (sum / this._freqData.length) / 255;
        const target = Math.min(1, norm * 2.2);
        this.level = this.playing ? this.level * 0.55 + target * 0.45 : this.level * 0.82;
      }
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    if (this.level < 0.01) {
      this.level = 0;
    }
  }
}

export const audioEngine = new AudioEngine();
