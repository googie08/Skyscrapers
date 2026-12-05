"use strict";

/* background music and sound effects */

const Sound = (() => {
  const FOLDER = "assets/";
  const FILES = {
    music: "bg_music",
    click: "sfx_click",
    button: "sfx_button",
    win: "sfx_win",
    lose: "sfx_lose",
  };
  const EXTS = ["mp3", "wav", "mp4"];
  const GAIN = { click: 0.75, button: 0.75, win: 1, lose: 1 };
  const POOL = 4;

  let musicOn = false,
    sfxOn = true,
    wantMusic = false,
    musicVol = 0.3,
    sfxVol = 0.8;
  const entries = {};

  /* ---------- music status ---------- */
  let status = "",
    statusCb = null;
  const setStatus = (s) => {
    status = s;
    if (statusCb) statusCb(s);
  };
  const missingMsg = () =>
    `Couldn't find ${FOLDER}${FILES.music}.mp3 (also tried .wav and .mp4), so there is no background music. Check the file name and folder.`;

  /* ---------- audio files ---------- */
  function track(key) {
    if (entries[key]) return entries[key];
    const e = (entries[key] = {
      el: new Audio(),
      pool: [],
      i: 0,
      ready: false,
      failed: false,
      next: 0,
    });
    const el = e.el;
    el.preload = "auto";
    const tryNext = () => {
      if (e.next >= EXTS.length) {
        e.failed = true;
        console.warn(
          `Sound: no ${FOLDER}${FILES[key]}.(${EXTS.join("|")}) found.`,
        );
        if (key === "music" && wantMusic) setStatus(missingMsg());
        return;
      }
      e.ready = false;
      el.src = FOLDER + FILES[key] + "." + EXTS[e.next++];
    };
    el.addEventListener("error", tryNext);
    el.addEventListener("canplay", () => {
      if (e.ready) return;
      e.ready = true;
      if (key === "music") {
        if (wantMusic) playMusic();
      } else for (let n = 0; n < POOL; n++) e.pool.push(el.cloneNode());
    });
    tryNext();
    return e;
  }

  function playFile(key) {
    const e = track(key);
    if (e.failed || !e.ready) return false;
    const a = e.pool[e.i++ % e.pool.length];
    a.volume = Math.min(1, sfxVol * GAIN[key]);
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    return true;
  }

  /* ---------- music playback ---------- */
  let fade = null,
    playing = false;
  function fadeTo(el, target, done) {
    clearInterval(fade);
    fade = setInterval(() => {
      const d = target - el.volume;
      if (Math.abs(d) < 0.03) {
        el.volume = Math.max(0, Math.min(1, target));
        clearInterval(fade);
        if (done) done();
      } else
        el.volume = Math.max(0, Math.min(1, el.volume + Math.sign(d) * 0.03));
    }, 40);
  }
  function startMusic() {
    wantMusic = true;
    const e = track("music");
    if (e.failed) {
      setStatus(missingMsg());
      return;
    }
    if (e.ready) playMusic();
    else setStatus("Loading the music…");
  }
  function playMusic() {
    const e = entries.music;
    if (playing || !e || e.failed) return;
    playing = true;
    e.el.loop = true;
    e.el.volume = 0;
    const p = e.el.play();
    if (p && p.then)
      p.then(
        () => {
          setStatus("");
          fadeTo(e.el, musicVol);
        },
        (err) => {
          playing = false;
          if (err && err.name === "NotAllowedError") {
            setStatus(
              "Click anywhere on the page to start the music (browsers block sound until you do).",
            );
          } else {
            console.warn(
              "Sound: the music file couldn't be played:",
              err && err.name,
              err && err.message,
            );
            e.failed = true;
            setStatus(
              `The browser couldn't play ${FOLDER}${FILES.music} (${(err && err.name) || "unknown error"}).`,
            );
          }
        },
      );
    else {
      setStatus("");
      fadeTo(e.el, musicVol);
    }
  }
  function stopMusic() {
    setStatus("");
    wantMusic = false;
    playing = false;
    const e = entries.music;
    if (!e || e.failed) return;
    fadeTo(e.el, 0, () => e.el.pause());
  }

  /* ---------- public API ---------- */
  const api = {
    configure(o) {
      musicOn = !!o.music;
      sfxOn = !!o.sfx;
      api.setVolumes({ music: o.musicVol, sfx: o.sfxVol });
      for (const k of ["click", "button", "win", "lose"]) track(k);
      if (musicOn) track("music");
    },
    autoplay() {
      if (musicOn) startMusic();
    },
    preloadMusic() {
      track("music");
    },
    musicStatus() {
      return status;
    },
    onMusicStatus(fn) {
      statusCb = fn;
    },
    unlock() {
      if (musicOn) startMusic();
    },
    setMusic(v) {
      musicOn = !!v;
      if (musicOn) startMusic();
      else stopMusic();
    },
    setSfx(v) {
      sfxOn = !!v;
    },
    setVolumes(o) {
      if (typeof o.music === "number") {
        musicVol = Math.max(0, Math.min(1, o.music));
        const e = entries.music;
        if (e && playing && !e.failed) {
          clearInterval(fade);
          e.el.volume = musicVol;
        }
      }
      if (typeof o.sfx === "number") {
        sfxVol = Math.max(0, Math.min(1, o.sfx));
      }
    },
    sfx(name) {
      if (!sfxOn || !GAIN[name]) return;
      try {
        playFile(name);
      } catch (e) {}
    },
  };

  /* ---------- browser events ---------- */
  ["pointerdown", "click", "touchend", "keydown"].forEach((ev) =>
    document.addEventListener(ev, () => api.unlock(), { passive: true }),
  );
  document.addEventListener("visibilitychange", () => {
    const m = entries.music;
    if (document.hidden) {
      if (m && !m.failed) m.el.pause();
    } else if (musicOn && playing && m && !m.failed) {
      const p = m.el.play();
      if (p && p.catch) p.catch(() => {});
    }
  });

  return api;
})();
