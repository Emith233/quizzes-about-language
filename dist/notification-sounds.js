const NotificationSound = (() => {
  const tones = {
    unlock: {
      notes: [[698.46, 0, 0.62], [932.33, 0.06]],
      volume: 0.158, attack: 0.023, decay: 0.255, room: 0.31,
    },
    mail: { notes: [[660, 0], [880, 0.11]], volume: 0.075 },
    download: { notes: [[392, 0], [784, 0, 0.13]], volume: 0.052, attack: 0.014, decay: 0.155 },
    chat: { notes: [[659.25, 0], [880, .09]], volume: .13, attack: .016, decay: .19 },
    achievement: { notes: [[783.99, 0, .65], [987.77, .075], [1174.66, .16, .75]], volume: .062, decay: .3 },
    ending: {
      notes: [[523.25, 0, .75], [392, .14, .72], [329.63, .29, .54]],
      volume: .108, attack: .06, decay: .72, room: .28,
    },
  };
  const achievementDelay = 150;
  let achievementTimer;
  let otherSoundUntil = 0;

  function play(name, options) {
    if (name === 'achievement') {
      if (achievementTimer !== undefined) return;
      achievementTimer = setTimeout(() => {
        achievementTimer = undefined;
        if (performance.now() >= otherSoundUntil) playSound(name);
      }, achievementDelay);
      return;
    }
    if (name !== 'unlock' && !desktopNotificationsAvailable()) return;
    clearTimeout(achievementTimer);
    achievementTimer = undefined;
    const preset = tones[name];
    const duration = name === 'cameraRinging' ? (options?.duration ?? 6.75)
      : preset.notes.at(-1)[1] + (preset.decay ?? .19);
    otherSoundUntil = Math.max(otherSoundUntil, performance.now() + duration * 1000);
    return playSound(name, options, duration);
  }

  function playSound(name, options, duration = 0) {
    const canPlay = () => (name === 'unlock' || desktopNotificationsAvailable())
      && (name !== 'achievement' || performance.now() >= otherSoundUntil);
    if (!canPlay()) return;
    const start = () => {
      if (duration) otherSoundUntil = Math.max(otherSoundUntil, performance.now() + duration * 1000);
      return name === 'cameraRinging' ? cameraRinging(options) : chime(tones[name]);
    };
    const ready = GameAudio.prepare();
    if (GameAudio.effects?.context.state === 'running') {
      return start();
    }
    return ready?.then(() => {
      if (canPlay() && GameAudio.effects?.context.state === 'running') return start();
    });
  }

  function roomReverb(audio) {
    const rate = audio.sampleRate;
    const impulse = audio.createBuffer(2, Math.ceil(rate * 1.45), rate);
    const reflections = [[.037, .071, .109, .167], [.052, .088, .127, .191]];
    const amplitudes = [.46, .32, .23, .14];
    const tailStart = Math.round(rate * .064);
    reflections.forEach((delays, channel) => {
      const samples = impulse.getChannelData(channel);
      for (let index = tailStart; index < samples.length; index++) {
        const elapsed = (index - tailStart) / rate;
        samples[index] = (Math.random() * 2 - 1) * .007 * Math.exp(-5.6 * elapsed);
      }
      delays.forEach((delay, index) => { samples[Math.round(delay * rate)] += amplitudes[index]; });
    });
    const reverb = audio.createConvolver();
    reverb.normalize = false;
    reverb.buffer = impulse;
    return reverb;
  }

  function cameraRinging({ duration = 6.75 } = {}) {
    const output = GameAudio.effects;
    const audio = output.context;
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    const reverb = roomReverb(audio);
    const reverbSend = audio.createGain();
    tone.frequency.setValueAtTime(3800, now);
    tone.frequency.linearRampToValueAtTime(3600, now + duration);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(.07, now + duration * .17);
    level.gain.setValueAtTime(.07, now + duration * .68);
    level.gain.linearRampToValueAtTime(.027, now + duration * .83);
    level.gain.exponentialRampToValueAtTime(.0001, now + duration);
    reverbSend.gain.setValueAtTime(0, now);
    reverbSend.gain.linearRampToValueAtTime(.0385, now + duration * .17);
    reverbSend.gain.setValueAtTime(.0385, now + duration * .68);
    reverbSend.gain.linearRampToValueAtTime(.012, now + duration - .045);
    reverbSend.gain.linearRampToValueAtTime(0, now + duration);
    tone.connect(level).connect(output);
    tone.connect(reverbSend).connect(reverb).connect(output);
    const finished = new Promise((resolve) => tone.addEventListener('ended', resolve, { once: true }));
    tone.start(now);
    tone.stop(now + duration + .01);
    return finished;
  }

  function chime({ notes, volume, attack = 0.018, decay = 0.19, room = 0 }) {
    const output = GameAudio.effects;
    const audio = output.context;
    const reverbSend = room > 0 ? audio.createGain() : null;
    if (reverbSend) {
      const damping = audio.createBiquadFilter();
      damping.type = 'lowpass';
      damping.frequency.value = 1400;
      damping.Q.value = 0.4;
      reverbSend.gain.value = room;
      reverbSend.connect(damping).connect(roomReverb(audio)).connect(output);
    }
    const now = audio.currentTime;
    for (const [frequency, offset, strength = 1] of notes) {
      const tone = audio.createOscillator();
      const level = audio.createGain();
      const when = now + offset;
      tone.frequency.value = frequency;
      level.gain.setValueAtTime(0, when);
      level.gain.linearRampToValueAtTime(volume * strength, when + attack);
      level.gain.exponentialRampToValueAtTime(0.001 * strength, when + decay);
      tone.connect(level).connect(output);
      if (reverbSend) level.connect(reverbSend);
      tone.start(when);
      tone.stop(when + decay + 0.01);
    }
  }

  return { prepare: GameAudio.prepare, play };
})();
