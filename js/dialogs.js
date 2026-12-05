"use strict";
/* help, credits, settings and confirmation dialogs */

/* ---------- confirmation dialog ---------- */
let cfAction = null,
  cfOpener = null,
  cfQuiet = false;
function askConfirm(title, text, yes, no, action, quiet = false) {
  cfOpener = document.activeElement;
  cfAction = action;
  cfQuiet = quiet;
  $("#cfTitle").textContent = title;
  $("#cfText").textContent = text;
  $("#cfYes").textContent = yes;
  $("#cfNo").textContent = no;
  $("#confirm").classList.add("on");
  $("#cfNo").focus();
}
function closeConfirm(quiet) {
  if (!$("#confirm").classList.contains("on")) return;
  $("#confirm").classList.remove("on");
  cfAction = null;
  cfQuiet = false;
  if (!quiet && cfOpener && cfOpener.focus) cfOpener.focus();
}
$("#cfNo").onclick = () => closeConfirm();
$("#cfYes").onclick = () => {
  const go = cfAction;
  closeConfirm(true);
  if (go) go();
};
$("#confirm").onclick = (e) => {
  if (e.target === $("#confirm")) closeConfirm();
};

/* ---------- score dialog ---------- */
function skipWin() {
  if ($("#winSave").hidden) return closeWin();
  askConfirm(
    "Skip saving your score?",
    "Your time won't be added to the leaderboard if you skip.",
    "Skip",
    "Go back",
    closeWin,
  );
}
$("#winSkip").onclick = skipWin;
$("#winSave").onclick = () => {
  const r = saveWin();
  if (r) openLeaderboard(r.size, r.id);
};
$("#winName").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#winSave").click();
  }
};

/* ---------- help dialog ---------- */
function openHelp() {
  $("#helpN").textContent = N;
  $("#help").classList.add("on");
  $("#helpOk").focus();
}
function closeHelp() {
  if (!$("#help").classList.contains("on")) return;
  $("#help").classList.remove("on");
  $("#bHelp").focus();
}
$("#bHelp").onclick = openHelp;
$("#helpOk").onclick = closeHelp;
$("#help").onclick = (e) => {
  if (e.target === $("#help")) closeHelp();
};

/* ---------- credits dialog ---------- */
let crOpener = null;
function openCredits() {
  crOpener = document.activeElement;
  $("#credits").classList.add("on");
  $("#crOk").focus();
}
function closeCredits(quiet) {
  if (!$("#credits").classList.contains("on")) return;
  $("#credits").classList.remove("on");
  if (!quiet && crOpener && crOpener.focus) crOpener.focus();
}
$("#bCredits").onclick = openCredits;
$("#crOk").onclick = () => closeCredits();
$("#credits").onclick = (e) => {
  if (e.target === $("#credits")) closeCredits();
};

/* ---------- settings dialog ---------- */
// markup builders
let setOpener = null;
const switchRow = (attr, key, name, desc, on) =>
  `<label class="set-row"><span class="set-txt"><b>${name}</b><small>${desc}</small></span><input type="checkbox" ${attr}="${key}"${on ? " checked" : ""}><span class="track"><span class="thumb"></span></span></label>`;
const volRow = (key, name, v) => {
  const pct = Math.round(v * 100);
  return `<div class="vol-row"><label for="vol-${key}">${name}</label><input type="range" id="vol-${key}" data-v="${key}" min="0" max="100" step="5" value="${pct}" style="--p:${pct}%"><output>${pct}%</output></div>`;
};
const item = (on, ...parts) =>
  `<div class="set-item${on ? "" : " off"}">${parts.join("")}</div>`;
function buildSettings() {
  $("#soundList").innerHTML =
    item(
      S.music,
      switchRow(
        "data-s",
        "music",
        "Background music",
        "Loops while you play.",
        S.music,
      ),
      '<div class="set-status" id="musicStatus" role="status"></div>',
      volRow("musicVol", "Volume", S.musicVol),
    ) +
    item(
      S.sfx,
      switchRow(
        "data-s",
        "sfx",
        "Sound effects",
        "Button and click sounds, plus the win and lose sounds.",
        S.sfx,
      ),
      volRow("sfxVol", "Volume", S.sfxVol),
    );
  $("#noteList").innerHTML = item(
    true,
    switchRow(
      "data-s",
      "autonotes",
      "Auto-clear notes",
      "Placing a number removes it from the pencil notes in its row and column.",
      S.autonotes,
    ),
  );
  $("#hintList").innerHTML = HINT_DEFS.map((d) =>
    item(true, switchRow("data-k", d.k, d.name, d.desc, S.hints[d.k])),
  ).join("");
}

// open, close, apply
function applySettings() {
  saveSettings();
  if (board && !locked) hintsUsed = hintsUsed || anyHint();
  if (board && $("#game").classList.contains("on")) render();
}
function openSettings() {
  setOpener = document.activeElement;
  buildSettings();
  Sound.preloadMusic();
  $("#musicStatus").textContent = S.music ? Sound.musicStatus() : "";
  $("#settings").classList.add("on");
  $("#setX").focus();
}
function closeSettings(quiet) {
  if (!$("#settings").classList.contains("on")) return;
  $("#settings").classList.remove("on");
  if (!quiet && setOpener && setOpener.focus) setOpener.focus();
}
function setAllHints(v) {
  for (const d of HINT_DEFS) S.hints[d.k] = v;
  buildSettings();
  applySettings();
}
function resetSettings() {
  S = defaultSettings();
  Sound.setMusic(S.music);
  Sound.setSfx(S.sfx);
  Sound.setVolumes({ music: S.musicVol, sfx: S.sfxVol });
  buildSettings();
  applySettings();
}

// events
$("#bSettings").onclick = openSettings;
$("#bGear").onclick = openSettings;
$("#setX").onclick = () => closeSettings();
$("#settings").onclick = (e) => {
  if (e.target === $("#settings")) closeSettings();
};
$("#hintsAll").onclick = () => setAllHints(true);
$("#hintsNone").onclick = () => setAllHints(false);
$("#setReset").onclick = resetSettings;
$("#settings").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.k) S.hints[t.dataset.k] = t.checked;
  else if (t.dataset.s) {
    S[t.dataset.s] = t.checked;
    const box = t.closest(".set-item");
    if (box) box.classList.toggle("off", !t.checked);
    if (t.dataset.s === "music") Sound.setMusic(t.checked);
    if (t.dataset.s === "sfx") {
      Sound.setSfx(t.checked);
      if (t.checked) Sound.sfx("button");
    }
  } else if (t.dataset.v) {
    saveSettings();
    if (t.dataset.v === "sfxVol") Sound.sfx("button");
    return;
  } else return;
  applySettings();
});
$("#settings").addEventListener("input", (e) => {
  const t = e.target;
  if (!t.dataset.v) return;
  const v = t.value / 100;
  S[t.dataset.v] = v;
  t.style.setProperty("--p", t.value + "%");
  t.nextElementSibling.textContent = t.value + "%";
  Sound.setVolumes(t.dataset.v === "musicVol" ? { music: v } : { sfx: v });
});

/* ---------- sound startup ---------- */
Sound.onMusicStatus((text) => {
  const box = document.querySelector("#musicStatus");
  if (box) box.textContent = S.music ? text : "";
});
Sound.configure({
  music: S.music,
  sfx: S.sfx,
  musicVol: S.musicVol,
  sfxVol: S.sfxVol,
});
Sound.autoplay();
