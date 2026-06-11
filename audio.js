// Web Audio API Synthesis Engine for Cyberpunk Arcade
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.bgmEnabled = true;
    this.sfxEnabled = true;
    this.masterVolume = 0.3;
    
    // BGM state variables
    this.bgmInterval = null;
    this.bgmTempo = 110; // BPM
    this.bgmStep = 0;
    this.bgmBassline = [
      'A1', 'A1', 'C2', 'C2', 'G1', 'G1', 'D2', 'D2',
      'A1', 'A1', 'C2', 'C2', 'E2', 'E2', 'D2', 'D2'
    ];
    this.frequencies = {
      'A1': 55.00, 'A2': 110.00,
      'C2': 65.41, 'C3': 130.81,
      'D2': 73.42, 'D3': 146.83,
      'E2': 82.41, 'E3': 164.81,
      'G1': 49.00, 'G2': 98.00
    };
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (!this.bgmEnabled) {
      this.stopBgm();
    } else {
      this.startBgm();
    }
    return this.bgmEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  // Synthesize BGM loop (Retro Cyberpunk Synthwave Bassline)
  startBgm() {
    this.resume();
    if (!this.bgmEnabled || this.bgmInterval) return;

    const stepDuration = 60 / this.bgmTempo / 2; // Eighth notes
    
    this.bgmInterval = setInterval(() => {
      if (!this.ctx || this.ctx.state === 'suspended') return;
      if (!this.bgmEnabled) return;

      const note = this.bgmBassline[this.bgmStep % this.bgmBassline.length];
      const freq = this.frequencies[note];
      
      this.playSynthBass(freq, stepDuration * 0.9);
      
      if (this.bgmStep % 4 === 0) {
        this.playDrumNoise(0.04, 800, 0.1);
      } else if (this.bgmStep % 4 === 2) {
        this.playDrumNoise(0.08, 1200, 0.05);
      }
      
      this.bgmStep++;
    }, stepDuration * 1000);
  }

  stopBgm() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }

  playSynthBass(frequency, duration) {
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);

    filter.type = 'lowpass';
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(150, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.05);
    filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + duration);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.35, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playDrumNoise(duration, filterFreq, gainAmt) {
    if (!this.ctx) return;
    
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt * this.masterVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start();
  }

  playLaser() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1200, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.12);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.4, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  playPlasma() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.25);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.25);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.7, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
    this.playDrumNoise(0.2, 500, 0.4);
  }

  playStasis() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(1200, this.ctx.currentTime + 0.2);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.3, this.ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(this.masterVolume * 0.05, this.ctx.currentTime + 0.1);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  playRailgun() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.35);

    osc2.type = 'square';
    osc2.frequency.setValueAtTime(85, this.ctx.currentTime);
    osc2.frequency.exponentialRampToValueAtTime(950, this.ctx.currentTime + 0.35);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.8, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

    osc.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc2.start();
    osc.stop(this.ctx.currentTime + 0.4);
    osc2.stop(this.ctx.currentTime + 0.4);
    this.playDrumNoise(0.35, 1500, 0.5);
  }

  playExplosion() {
    this.resume();
    this.playDrumNoise(0.3, 300, 0.85);
  }

  playBaseDamage() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 0.15);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.9, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playUpgrade() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;
      
      gain.gain.setValueAtTime(0, now + idx * 0.05);
      gain.gain.linearRampToValueAtTime(this.masterVolume * 0.25, now + idx * 0.05 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.25);
    });
  }

  playWaveStart() {
    this.resume();
    if (!this.ctx || !this.sfxEnabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.setValueAtTime(450, now + 0.1);
    osc.frequency.setValueAtTime(600, now + 0.2);

    gainNode.gain.setValueAtTime(this.masterVolume * 0.4, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(now + 0.35);
  }

  // Log message helper to print messages into system console log if active
  logConsole(message, type = 'system') {
    const logDiv = document.getElementById('console-log');
    if (!logDiv) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const logTag = type === 'alert' ? '[WARN]' : '[SYS]';
    const classAttr = type === 'alert' ? 'class="neon-text-red"' : '';
    
    logDiv.innerHTML += `<div ${classAttr}>[${time}] ${logTag} ${message}</div>`;
    logDiv.scrollTop = logDiv.scrollHeight;
  }
}

window.audio = new AudioEngine();
