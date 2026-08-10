'use strict';

/* ============================================================

   Regex Challenge Game — sound

   Wrong answers get the "FAHHH" — and the comedy escalates with
   each consecutive miss: 2nd wrong → TOBOL, 3rd → "Malupiton
   ARAY KO!!", 4th → BRUH, 5th+ → "LAHAT NG MURA TRASHTALK".
   Sounds via https://www.myinstants.com (individual credits
   below); correct answers and the end screen get short synthesized
   chimes; buttons get a filtered-noise tick. All synth sounds
   use a single AudioContext with exponential envelopes.

   Sound is muted by default for users who prefer reduced
   motion; the in-window toggle overrides and persists.

   ============================================================ */

(function () {
  const MUTE_KEY = 'rcg:sound-muted';

  let ctx = null;
  let muted = initialMuted();

  /* The wrong-answer ladder — one sound per consecutive miss.
     Credits (Myinstants): faaah "Faaaah" by Taileons (faaah-63455);
     tobol by raul6664 (tobol-19441); "Malupiton ARAY KO!!" by
     darel46 (malupiton-aray-ko-68557); BRUH by tyronebigthugs213
     (bruh); "LAHAT NG MURA TRASHTALK" by napapadaan
     (lahat-ng-mura-trashtalk-putangina-mo-86636). */

  const WRONG_LADDER = [
    { key: 'fahh',      src: 'sounds/fahh.mp3' },
    { key: 'tobol',     src: 'sounds/tobol.mp3' },
    { key: 'aray-ko',   src: 'sounds/aray-ko.mp3' },
    { key: 'bruh',      src: 'sounds/bruh.mp3' },
    { key: 'trashtalk', src: 'sounds/trashtalk.mp3' }
  ];

  const wrongAudios = WRONG_LADDER.map((entry) => {
    const audio = new Audio(entry.src);
    audio.preload = 'auto';
    audio.volume = 0.5;
    return audio;
  });

  /* stats only exist so automated checks can assert playback */
  const stats = { wrong: 0, correct: 0, end: 0, click: 0, streak: 0, lastWrong: null, looping: null, music: 'stopped', musicSteps: 0 };

  function initialMuted() {
    try {
      const stored = localStorage.getItem(MUTE_KEY);
      if (stored !== null) return stored === '1';
    } catch (e) { /* file:// or private mode */ }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function isMuted() {
    return muted;
  }

  /* ---------- synthesized UI sounds ---------- */

  function playClick() {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime;
    const buffer = c.createBuffer(1, c.sampleRate * 0.008, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 60);
    }
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 4000;
    filter.Q.value = 3;
    const gain = c.createGain();
    gain.gain.value = 0.2;
    source.connect(filter).connect(gain).connect(c.destination);
    source.start(t);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    stats.click += 1;
  }

  function chime(freqs, step, duration, wave, volume) {
    const c = getCtx();
    if (!c) return;
    const t0 = c.currentTime;
    freqs.forEach((freq, i) => {
      const t = t0 + i * step;
      const osc = c.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    });
  }

  /* The correct-answer chime rises a major third with each combo
     level, so a hot streak sounds like it's climbing. */
  const CORRECT_SCALES = [
    [523.25, 783.99], // C5 -> G5  (x1)
    [587.33, 880.00], // D5 -> A5  (x2)
    [659.25, 987.77], // E5 -> B5  (x3)
    [698.46, 1046.50],// F5 -> C6  (x4)
    [783.99, 1174.66] // G5 -> D6  (x5)
  ];

  function playCorrect(combo) {
    const step = Math.min(Math.max(combo || 1, 1), CORRECT_SCALES.length) - 1;
    chime(CORRECT_SCALES[step], 0.09, 0.4, 'triangle', 0.28);
    stats.correct += 1;
  }

  function playEnd() {
    chime([523.25, 659.25, 783.99, 1046.5], 0.11, 0.55, 'triangle', 0.26);
    stats.end += 1;
  }

  /* ---------- wrong answer: the FAHHH ladder (loops) ---------- */

  function playWrong(consecutive) {
    if (muted) return;
    const index = Math.min(Math.max(consecutive, 1), WRONG_LADDER.length) - 1;
    const entry = WRONG_LADDER[index];
    wrongAudios.forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
      audio.loop = false;
    });
    const audio = wrongAudios[index];
    audio.loop = true;
    try {
      const play = audio.play();
      if (play && play.catch) play.catch(() => {});
    } catch (e) { /* audio unavailable */ }
    stats.wrong += 1;
    stats.streak = consecutive;
    stats.lastWrong = entry.key;
    stats.looping = entry.key;
  }

  /* Stop the wrong-answer loop — call on a correct answer, a
     skip, or when leaving the level. */
  function stopWrong() {
    wrongAudios.forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
      audio.loop = false;
    });
    stats.looping = null;
  }

  /* ---------- gameplay music: a procedural lo-fi loop ----------

     A mellow 4-chord loop (Am7 – Fmaj7 – Cmaj7 – G6) synthesized
     live with the shared AudioContext — no audio file needed.
     Scheduled with a lookahead timer ("two clocks" pattern) so it
     stays tight. Plays only while a level is running, follows the
     mute toggle, and pauses when the tab is hidden. */

  const MUSIC_BPM = 76;
  const MUSIC_SPB = 60 / MUSIC_BPM;      // seconds per beat
  const MUSIC_EIGHTH = MUSIC_SPB / 2;    // one arpeggio step
  const MUSIC_STEPS = 16;                // 8 beats, one chord per 2 beats

  const MUSIC_CHORDS = [
    { bass: 110.00, arp: [220.00, 261.63, 329.63, 392.00] }, // Am7
    { bass: 87.31,  arp: [174.61, 220.00, 261.63, 329.63] }, // Fmaj7
    { bass: 130.81, arp: [261.63, 329.63, 392.00, 493.88] }, // Cmaj7
    { bass: 98.00,  arp: [196.00, 246.94, 293.66, 329.63] }   // G6
  ];

  const music = {
    gain: null,
    timer: null,
    step: 0,
    nextTime: 0,
    shouldPlay: false, // intended state, survives tab-hide pauses
    playing: false     // actually audible right now
  };

  function musicNote(freq, when, dur, type, vol) {
    const osc = music.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = music.ctx.createGain();
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(gain).connect(music.gain);
    osc.start(when);
    osc.stop(when + dur + 0.03);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  function musicHat(when) {
    const len = Math.ceil(music.ctx.sampleRate * 0.05);
    const buffer = music.ctx.createBuffer(1, len, music.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (music.ctx.sampleRate * 0.012));
    }
    const source = music.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = music.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    const gain = music.ctx.createGain();
    gain.gain.setValueAtTime(0.02, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
    source.connect(filter).connect(gain).connect(music.gain);
    source.start(when);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  function scheduleMusicStep(step, when) {
    const chord = MUSIC_CHORDS[Math.floor(step / 4) % MUSIC_CHORDS.length];
    const idx = step % 4;
    musicNote(chord.arp[idx], when, MUSIC_EIGHTH * 0.9, 'triangle', 0.055);
    if (idx === 0) musicNote(chord.bass, when, MUSIC_EIGHTH * 3.6, 'sine', 0.09);
    if (step % 2 === 0) musicHat(when);
    if (step % 8 === 0) musicNote(55, when, 0.3, 'sine', 0.07); // soft kick
    stats.musicSteps += 1;
  }

  function scheduleMusic() {
    while (music.nextTime < music.ctx.currentTime + 0.3) {
      scheduleMusicStep(music.step, music.nextTime);
      music.nextTime += MUSIC_EIGHTH;
      music.step = (music.step + 1) % MUSIC_STEPS;
    }
  }

  function musicStart() {
    const c = getCtx();
    if (!c || muted) return;
    music.ctx = c;
    if (!music.gain) {
      music.gain = c.createGain();
      music.gain.connect(c.destination);
    }
    music.shouldPlay = true;
    if (music.playing) return;
    music.playing = true;
    music.nextTime = c.currentTime + 0.08;
    const t = c.currentTime;
    music.gain.gain.cancelScheduledValues(t);
    music.gain.gain.setValueAtTime(Math.max(music.gain.gain.value, 0.0001), t);
    music.gain.gain.exponentialRampToValueAtTime(0.5, t + 0.4);
    music.timer = setInterval(scheduleMusic, 100);
    stats.music = 'playing';
  }

  function musicStop() {
    music.shouldPlay = false;
    if (!music.playing) {
      stats.music = 'stopped';
      return;
    }
    music.playing = false;
    if (music.timer) {
      clearInterval(music.timer);
      music.timer = null;
    }
    if (music.ctx && music.gain) {
      const t = music.ctx.currentTime;
      music.gain.gain.cancelScheduledValues(t);
      music.gain.gain.setValueAtTime(Math.max(music.gain.gain.value, 0.0001), t);
      music.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    }
    stats.music = 'stopped';
  }

  /* Pause without forgetting intent — used when the tab hides. */
  function musicPause() {
    if (!music.playing) return;
    music.playing = false;
    if (music.timer) {
      clearInterval(music.timer);
      music.timer = null;
    }
    if (music.ctx && music.gain) {
      const t = music.ctx.currentTime;
      music.gain.gain.cancelScheduledValues(t);
      music.gain.gain.setValueAtTime(Math.max(music.gain.gain.value, 0.0001), t);
      music.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    }
    stats.music = 'paused';
  }

  /* ---------- mute toggle ---------- */

  function syncToggles() {
    document.querySelectorAll('.js-sound-toggle').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(!muted));
      btn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
      btn.querySelector('.sound-toggle__label').textContent = muted ? 'Sound off' : 'Sound on';
    });
  }

  function setMuted(value) {
    muted = value;
    try {
      localStorage.setItem(MUTE_KEY, value ? '1' : '0');
    } catch (e) { /* ignore */ }
    if (value) {
      wrongAudios.forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
        audio.loop = false;
      });
      stats.looping = null;
      musicStop();
    } else {
      playClick();
    }
    syncToggles();
  }

  /* ---------- init ---------- */

  function init() {
    syncToggles();
    document.querySelectorAll('.js-sound-toggle').forEach((btn) => {
      btn.addEventListener('click', () => setMuted(!muted));
    });
    document.addEventListener('click', (event) => {
      if (muted) return;
      const hit = event.target.closest('.btn, .level-row');
      if (hit) playClick();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        musicPause();
      } else if (music.shouldPlay && !muted) {
        musicStart();
      }
    });
  }

  window.Sound = {
    init,
    isMuted,
    setMuted,
    playWrong,
    stopWrong,
    playCorrect,
    playEnd,
    musicStart,
    musicStop,
    stats
  };

  init();
})();
