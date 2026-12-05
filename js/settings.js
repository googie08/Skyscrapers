"use strict";
/* player options, saved in localStorage */

const SETTINGS_KEY = "skyscrapers-settings-v1";


/* ---------- hint definitions ---------- */
const HINT_DEFS = [
  { k: "ticks", name: "Clue check marks", desc: "A clue turns green with a ✓ when its side shows the right number." },
  { k: "bars", name: "Clue progress bars", desc: "Small bars under each clue: how many of the needed buildings you can see now." },
  { k: "over", name: "Too-many warning", desc: "A clue turns red when its side already shows more buildings than it asks for." },
  { k: "same", name: "Highlight the same number", desc: "Picking a number highlights every building of that height and dims the rest." },
  { k: "blocked", name: "Show where a number can't go", desc: "Puts a small × in empty cells of rows and columns that already hold that number." },
];


/* ---------- defaults ---------- */
const DEFAULT_SETTINGS = {
  music: true,
  sfx: true,
  musicVol: 0.3,
  sfxVol: 0.8,
  autonotes: true,
  hints: Object.fromEntries(HINT_DEFS.map((d) => [d.k, true])),
};

const defaultSettings = () => ({ ...DEFAULT_SETTINGS, hints: { ...DEFAULT_SETTINGS.hints } });


/* ---------- load and save ---------- */
function loadSettings() {
  const s = defaultSettings();
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
  } catch (e) {}
  if (saved && typeof saved === "object") {
    for (const k of ["music", "sfx", "autonotes"]) if (typeof saved[k] === "boolean") s[k] = saved[k];
    for (const k of ["musicVol", "sfxVol"])
      if (typeof saved[k] === "number" && saved[k] >= 0 && saved[k] <= 1) s[k] = saved[k];
    if (saved.hints && typeof saved.hints === "object")
      for (const d of HINT_DEFS) if (typeof saved.hints[d.k] === "boolean") s.hints[d.k] = saved.hints[d.k];
  }
  return s;
}

let S = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(S));
  } catch (e) {}
}
const hint = (k) => !!S.hints[k];
const anyHint = () => HINT_DEFS.some((d) => S.hints[d.k]);