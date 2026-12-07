// Sound only: tiny WebAudio effects made from oscillators and filtered
// noise, no audio files and no network. The context is created lazily on
// the first gesture; in screenshot mode it is never created at all.
export function createSound() {
  let context = null;
  let crowdGain = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, delay = 0, slideTo = 0) {
    const audio = ensure();
    if (!audio) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audio.currentTime + delay);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + delay + seconds);
      gain.gain.setValueAtTime(0, audio.currentTime + delay);
      gain.gain.linearRampToValueAtTime(gainValue, audio.currentTime + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + delay + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + delay);
      oscillator.stop(audio.currentTime + delay + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure never stops the game.
    }
  }

  function noise(seconds, gainValue, filterFrequency, delay = 0) {
    const audio = ensure();
    if (!audio) return;
    try {
      const length = Math.max(1, Math.floor(audio.sampleRate * seconds));
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFrequency;
      filter.Q.value = 0.7;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, audio.currentTime + delay);
      gain.gain.linearRampToValueAtTime(gainValue, audio.currentTime + delay + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + delay + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);
      source.start(audio.currentTime + delay);
    } catch {
      // Sound is garnish: a failure never stops the game.
    }
  }

  return {
    /** A boot off the turf. */
    kick() {
      tone(130, 0.09, 'sine', 0.16, 0, 55);
      noise(0.06, 0.05, 900);
    },
    /** A soft pass: a short tap. */
    pass() {
      tone(520, 0.07, 'triangle', 0.07);
    },
    /** A tackle thud. */
    tackle() {
      noise(0.12, 0.09, 500);
      tone(90, 0.1, 'sine', 0.1, 0, 50);
    },
    /** The referee's whistle: two blasts. */
    whistle() {
      tone(2350, 0.22, 'square', 0.05);
      tone(2350, 0.4, 'square', 0.05, 0.3);
    },
    /** A goal: the crowd roars and a little rising cheer. */
    goal() {
      noise(1.4, 0.16, 800);
      tone(523, 0.3, 'sine', 0.08, 0.05);
      tone(659, 0.3, 'sine', 0.08, 0.18);
      tone(784, 0.55, 'sine', 0.08, 0.31);
    },
    /** A quiet crowd bed under play; starts on kick-off, never before a gesture. */
    crowdStart() {
      const audio = ensure();
      if (!audio || crowdGain) return;
      try {
        const length = audio.sampleRate * 2;
        const buffer = audio.createBuffer(1, length, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        crowdGain = audio.createGain();
        crowdGain.gain.value = 0.03;
        source.connect(filter);
        filter.connect(crowdGain);
        crowdGain.connect(audio.destination);
        source.start();
      } catch {
        crowdGain = null;
      }
    },
    /** The crowd swells after a goal, then settles. */
    crowdSwell() {
      if (!crowdGain || !context) return;
      try {
        crowdGain.gain.setTargetAtTime(0.1, context.currentTime, 0.1);
        crowdGain.gain.setTargetAtTime(0.03, context.currentTime + 1.2, 0.8);
      } catch {
        // Sound is garnish.
      }
    },
  };
}
