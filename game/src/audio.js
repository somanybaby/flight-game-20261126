// Skyline Courier — every sound is synthesized with WebAudio at run time:
// the engine hums with the throttle, a ring chimes, a parcel blips, a crash
// thuds and the wind rises with speed. No audio files, no network. M mutes.

/** The sounds. `setFlight` is called every frame with speed and throttle. */
export function createAudio() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let wind = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engine = context.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(context.destination);
      engine.start();
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windGain = context.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter).connect(windGain).connect(context.destination);
      wind.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  /** Start the audio graph: call from a key or click, the browser's rule. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  /** The engine and the wind follow the flight, every frame. */
  function setFlight(speed, throttle) {
    if (context === null || muted) return;
    const t = context.currentTime;
    engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.1);
    engine.frequency.setTargetAtTime(48 + speed * 0.55, t, 0.1);
    windGain.gain.setTargetAtTime(Math.max(0, (speed - 100) / 2600), t, 0.2);
  }

  function tone(frequency, seconds, type, volume, when = 0) {
    if (context === null || muted) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  /** Two notes up: a ring passed. */
  function ring() {
    tone(660, 0.35, 'sine', 0.16);
    tone(990, 0.5, 'sine', 0.14, 0.09);
  }

  /** One short note: a parcel pocketed. */
  function blip() {
    tone(1180, 0.16, 'triangle', 0.12);
  }

  /** A low thud: a crash. */
  function thud() {
    if (context === null || muted) return;
    tone(70, 0.5, 'sine', 0.3);
    tone(46, 0.7, 'sine', 0.22, 0.05);
  }

  /** Three rising notes: the route is done. */
  function fanfare() {
    tone(523, 0.3, 'triangle', 0.15);
    tone(659, 0.3, 'triangle', 0.15, 0.12);
    tone(784, 0.55, 'triangle', 0.16, 0.24);
  }

  function toggleMute() {
    muted = !muted;
    if (context !== null) {
      const t = context.currentTime;
      if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.05);
      if (windGain) windGain.gain.setTargetAtTime(0, t, 0.05);
    }
    return muted;
  }

  return { unlock, setFlight, ring, blip, thud, fanfare, toggleMute };
}
