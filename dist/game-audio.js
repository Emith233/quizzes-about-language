const GameAudio = (() => {
  const defaults = Object.freeze({ masterVolume: 100, musicVolume: 25, effectsVolume: 100 });
  const titleTrack = { path: './assets/audio/digital-stillness-loop.mp3', fadeIn: 2.5, fadeOut: 2.1, position: 0 };
  const workspaceTracks = ['workspace-focus', 'sine-workspace', 'between-the-notes'].map((name) => ({
    path: './assets/audio/' + name + '.mp3', fadeIn: 2.6, fadeOut: 2.6, position: 0,
  }));
  const nostalgicTrack = { path: './assets/audio/nostalgic-romance.mp3', fadeIn: 2.6, fadeOut: 2.1, position: 0 };
  const watchdogTrack = { path: './assets/audio/system-watchdog-loop.mp3', fadeIn: 1.6, fadeOut: 1.15, position: 0 };
  const musicPause = 700;
  const tracks = [titleTrack, ...workspaceTracks, nostalgicTrack, watchdogTrack];
  const lock = document.getElementById('lock-screen');
  const desktop = document.getElementById('desktop-shell');
  const useLocalPlayer = location.protocol === 'file:';
  let selectedTrack;
  let silenceUntil = 0;
  let transitionTimer;
  let restartTitlePending = false;
  let cameraRinging = false;
  let secretEndingReached = false;
  let workspaceIndex = 0;
  let playlistTimer;
  let settings = defaults;
  let ready = false;
  let context;
  let master;
  let effects;
  let music;
  let localUnlocked = false;
  const scheduledRamps = new WeakMap();

  function ramp(param, value, duration, start = param.value) {
    const now = context.currentTime;
    const previous = scheduledRamps.get(param);
    if (previous) {
      const progress = Math.min(1, Math.max(0, (now - previous.time) / previous.duration));
      start = previous.start + (previous.value - previous.start) * progress;
    }
    param.cancelScheduledValues(now);
    param.setValueAtTime(start, now);
    param.linearRampToValueAtTime(value, now + duration);
    scheduledRamps.set(param, { time: now, duration, start, value });
    return now + duration;
  }

  function fadeOutDuration(track) {
    if (track !== titleTrack && secretEndingReached) return 2.6;
    return cameraRinging && track !== titleTrack ? 2 : track.fadeOut;
  }

  function setVolumes(value) {
    settings = value;
    if (context) {
      ramp(master.gain, value.masterVolume / 100, .06);
      ramp(effects.gain, value.effectsVolume / 100, .06);
      ramp(music.gain, value.musicVolume / 100, .06);
    }
    updateMusic();
  }

  function prepare() {
    try {
      if (!context) {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        effects = context.createGain();
        music = context.createGain();
        master.gain.value = settings.masterVolume / 100;
        effects.gain.value = settings.effectsVolume / 100;
        music.gain.value = settings.musicVolume / 100;
        effects.connect(master);
        music.connect(master);
        master.connect(context.destination);
        context.addEventListener('statechange', updateMusic);
      }
      if (context.state !== 'running') return context.resume().catch(() => {});
    } catch {}
  }

  // Directly opened HTML can play a local media URL even when file fetch is blocked.
  function createLocalPlayer(track) {
    const player = new Audio(track.path);
    player.loop = true;
    player.volume = 0;
    player.addEventListener('playing', updateMusic);
    track.player = player;
    track.localTarget = 0;
    return player;
  }

  function updateLocalMusic(track, wanted) {
    if (!track.player) {
      if (!wanted || !localUnlocked) return;
      createLocalPlayer(track);
    }
    const player = track.player;
    const target = wanted ? settings.masterVolume * settings.musicVolume / 10000 : 0;
    if (wanted && player.paused) player.play().catch(() => {});
    if (target === track.localTarget) return;
    track.localTarget = target;
    clearTimeout(track.localFadeTimer);
    const initial = player.volume;
    const start = performance.now();
    const duration = (wanted === track.active ? .06 : wanted ? track.fadeIn : fadeOutDuration(track)) * 1000;
    track.active = wanted;
    const frame = () => {
      const fraction = Math.max(0, Math.min(1, (performance.now() - start) / duration));
      player.volume = initial + (target - initial) * fraction;
      if (fraction < 1) track.localFadeTimer = setTimeout(frame, 20);
      else if (!wanted) {
        player.pause();
        if (track.restartAfterFade) {
          player.currentTime = 0;
          track.restartAfterFade = false;
        }
      }
    };
    frame();
  }

  function stopMusicSource(track) {
    track.source.stop();
    track.source.disconnect();
    track.source = undefined;
  }

  function loadBuffer(track) {
    if (track.buffer || track.loading) return;
    track.loading = fetch(track.path).then((response) => {
      if (!response.ok) throw new Error('Cannot load background music');
      return response.arrayBuffer();
    }).then((bytes) => context.decodeAudioData(bytes)).then((decoded) => {
      track.buffer = decoded;
      updateMusic();
    }).catch(() => {}).finally(() => { track.loading = undefined; });
  }

  function startMusicSource(track) {
    if (!track.gain) {
      track.gain = context.createGain();
      track.gain.connect(music);
    }
    const now = context.currentTime;
    const gain = track.gain.gain;
    scheduledRamps.delete(gain);
    ramp(gain, 1, track.fadeIn, 0);
    track.source = context.createBufferSource();
    track.source.buffer = track.buffer;
    track.source.loop = true;
    track.source.connect(track.gain);
    track.startedAt = now - track.position;
    track.source.start(now, track.position);
  }

  function updateBufferedMusic(track, wanted) {
    if (wanted) {
      if (context.state !== 'running') return;
      if (!track.buffer) {
        loadBuffer(track);
        return;
      }
      if (track.active) return;
      clearTimeout(track.stopTimer);
      if (track.source) ramp(track.gain.gain, 1, track.fadeIn);
      else startMusicSource(track);
      track.active = true;
    } else if (track.active) {
      track.active = false;
      const fadeOut = fadeOutDuration(track);
      const fadeEndsAt = ramp(track.gain.gain, 0, fadeOut);
      const finishFade = () => {
        const remaining = (fadeEndsAt - context.currentTime) * 1000;
        if (remaining > 0 && context.state !== 'closed') {
          track.stopTimer = setTimeout(finishFade, remaining + 30);
          return;
        }
        track.position = track.restartAfterFade ? 0 : Math.max(0, context.currentTime - track.startedAt) % track.buffer.duration;
        stopMusicSource(track);
        if (track.restartAfterFade) track.buffer = undefined;
        track.restartAfterFade = false;
      };
      track.stopTimer = setTimeout(finishFade, fadeOut * 1000 + 30);
    }
  }

  function usesNostalgicMusic() {
    return desk.nostalgicMusic === true || (desk.ending === 'E-02' && desk.endingReplay === true);
  }

  function afterCameraTrack() {
    return usesNostalgicMusic() ? nostalgicTrack : watchdogTrack;
  }

  function desktopTrack() {
    if (usesNostalgicMusic()) return nostalgicTrack;
    return desk.cameraRingingFinished ? watchdogTrack : workspaceTracks[workspaceIndex];
  }

  function scheduleWorkspaceTrack(track) {
    clearTimeout(playlistTimer);
    if (!workspaceTracks.includes(track) || !track.active) return;
    const next = workspaceTracks[(workspaceIndex + 1) % workspaceTracks.length];
    if (useLocalPlayer && !next.player) createLocalPlayer(next);
    else if (!useLocalPlayer) loadBuffer(next);
    const duration = useLocalPlayer ? track.player.duration : track.buffer?.duration;
    if (!Number.isFinite(duration) || duration <= 0 || (useLocalPlayer && track.player.paused)) return;
    const position = useLocalPlayer ? track.player.currentTime : Math.max(0, context.currentTime - track.startedAt) % duration;
    const remaining = duration - position - track.fadeOut;
    playlistTimer = setTimeout(() => {
      if (selectedTrack !== track || !track.active) return;
      const time = useLocalPlayer ? track.player.currentTime : Math.max(0, context.currentTime - track.startedAt) % duration;
      if (duration - time > track.fadeOut + .18) {
        scheduleWorkspaceTrack(track);
        return;
      }
      if (!useLocalPlayer && !next.buffer) {
        loadBuffer(next);
        playlistTimer = setTimeout(updateMusic, 250);
        return;
      }
      track.restartAfterFade = true;
      workspaceIndex = (workspaceIndex + 1) % workspaceTracks.length;
      syncDesktopAccess();
    }, Math.max(50, remaining * 1000));
  }

  function updateMusic() {
    clearTimeout(transitionTimer);
    const enabled = ready && settings.masterVolume > 0 && settings.musicVolume > 0;
    const waiting = enabled && selectedTrack && silenceUntil > performance.now();
    if (waiting) transitionTimer = setTimeout(updateMusic, silenceUntil - performance.now());
    const wanted = enabled && !waiting ? selectedTrack : undefined;
    if (wanted === titleTrack && restartTitlePending) {
      restartTitlePending = false;
      rewindTitleMusic();
    }
    if (useLocalPlayer) {
      for (const track of tracks) updateLocalMusic(track, track === wanted);
    } else if (context) {
      for (const track of tracks) updateBufferedMusic(track, track === wanted);
      if (enabled && !secretEndingReached && context.state === 'running') {
        if (cameraRinging) loadBuffer(afterCameraTrack());
        else if (waiting) loadBuffer(selectedTrack);
        else if (selectedTrack === titleTrack && titleTrack.buffer) loadBuffer(desktopTrack());
      }
    }
    scheduleWorkspaceTrack(wanted);
  }

  function rewindTitleMusic() {
    clearTimeout(titleTrack.stopTimer);
    titleTrack.position = 0;
    titleTrack.active = false;
    if (titleTrack.source) stopMusicSource(titleTrack);
    if (titleTrack.player) {
      clearTimeout(titleTrack.localFadeTimer);
      titleTrack.player.pause();
      titleTrack.player.volume = 0;
      titleTrack.player.currentTime = 0;
      titleTrack.localTarget = 0;
    }
  }

  function syncDesktopAccess() {
    // The monitor scene locks input without leaving the desktop.
    const desktopActive = !desktop.hidden && (!desktop.inert || lock.hidden);
    const nextTrack = !desktopActive
      ? (!lock.hidden ? titleTrack : undefined)
      : (cameraRinging || secretEndingReached ? undefined : desktopTrack());
    if (nextTrack !== selectedTrack) {
      const outgoing = tracks.find((track) => track.active);
      if (outgoing) silenceUntil = performance.now() + fadeOutDuration(outgoing) * 1000 + musicPause;
      restartTitlePending = nextTrack === titleTrack;
    }
    selectedTrack = nextTrack;
    updateMusic();
  }

  function setCameraRinging(active) {
    cameraRinging = active;
    const nextDesktopTrack = afterCameraTrack();
    if (active && !secretEndingReached && useLocalPlayer && localUnlocked && !nextDesktopTrack.player
      && settings.masterVolume > 0 && settings.musicVolume > 0) {
      // Start from the photo click so this media element can play later without a new gesture.
      const player = createLocalPlayer(nextDesktopTrack);
      player.play().then(() => {
        if (!nextDesktopTrack.active) {
          player.pause();
          player.currentTime = 0;
        }
      }).catch(() => {});
    }
    syncDesktopAccess();
  }

  function setSecretEnding(active) {
    if (active === secretEndingReached) return;
    secretEndingReached = active;
    syncDesktopAccess();
  }

  function unlock(event) {
    if (!event.isTrusted) return;
    localUnlocked = true;
    prepare();
    updateMusic();
  }

  window.addEventListener('click', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('game:desktop-access', syncDesktopAccess);
  document.addEventListener('visibilitychange', updateMusic);
  document.addEventListener('game-ready', () => {
    ready = true;
    syncDesktopAccess();
  }, { once: true });

  return { defaults, prepare, setVolumes, setCameraRinging, setSecretEnding, syncMusic: syncDesktopAccess, get effects() { return effects; } };
})();
