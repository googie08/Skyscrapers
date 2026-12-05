"use strict";
/* scores kept in this browser, one board per size */

const LB_KEY = "skyscrapers-leaderboard-v1",
  NAME_KEY = "skyscrapers-player-name",
  LB_MAX = 10,
  SIZES = [4, 5, 6, 7, 8];
let lbMem = null;
let winDone = false;


/* ---------- helpers ---------- */
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const cleanName = (s) =>
  String(s || "")
    .replace(/[\u0000-\u001f<>]/g, "")
    .trim()
    .slice(0, 16) || "Player";


/* ---------- storage ---------- */
function lbLoad() {
  let raw = null,
    blocked = false,
    data = {};
  try {
    raw = localStorage.getItem(LB_KEY);
  } catch (e) {
    blocked = true;
  }
  if (blocked) data = lbMem || {};
  else
    try {
      data = JSON.parse(raw) || {};
    } catch (e) {}
  const clean = {};
  for (const n of SIZES) {
    const list = Array.isArray(data[n]) ? data[n] : [];
    clean[n] = list
      .filter((x) => x && Number.isFinite(x.secs) && x.secs >= 0)
      .map((x) => ({
        id: String(x.id || ""),
        name: cleanName(x.name),
        secs: Math.floor(x.secs),
        date: Number(x.date) || 0,
        hints: x.hints === false ? false : x.hints === true ? true : null,
      }))
      .sort((a, b) => a.secs - b.secs || a.date - b.date)
      .slice(0, LB_MAX);
  }
  return clean;
}
function lbStore(data) {
  lbMem = data;
  try {
    localStorage.setItem(LB_KEY, JSON.stringify(data));
  } catch (e) {}
}
function lbRank(size, s) {
  return lbLoad()[size].filter((x) => x.secs <= s).length + 1;
}
function savedName() {
  try {
    return localStorage.getItem(NAME_KEY) || "";
  } catch (e) {
    return "";
  }
}


/* ---------- leaderboard screen ---------- */
function renderLb(size, hlId) {
  const list = lbLoad()[size];
  $("#lbTabs").innerHTML = SIZES.map(
    (n) =>
      `<button role="tab" aria-selected="${n === size}" class="${n === size ? "on" : ""}" data-n="${n}">${n}×${n}</button>`,
  ).join("");
  let rows = list
    .map(
      (x, i) =>
        `<li class="${x.id && x.id === hlId ? "me" : ""}"><span class="rk rk${i + 1}">${i + 1}</span><span class="nm">${esc(x.name)}${x.hints === false ? '<em class="nohint">no hints</em>' : ""}</span><span class="tm">${fmt(x.secs)}</span><span class="dt">${x.date ? new Date(x.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : ""}</span></li>`,
    )
    .join("");
  for (let i = list.length; i < LB_MAX; i++)
    rows += `<li class="slot"><span class="rk">${i + 1}</span><span class="nm">—</span><span class="tm">--:--</span><span class="dt"></span></li>`;
  $("#lbList").innerHTML = rows;
  $("#lbNote").textContent = list.length
    ? "Top 10 fastest times per size · saved in this browser"
    : `No scores yet for ${size}×${size} · solve a puzzle to take #1`;
}


/* ---------- score dialog ---------- */
function openWin() {
  if (!locked || solution) return;
  const rank = lbRank(N, secs),
    ok = rank <= LB_MAX;
  winDone = false;
  $("#winSize").textContent = N + "×" + N;
  $("#winTime").textContent = fmt(secs);
  $("#winRank").textContent = ok
    ? rank === 1
      ? "That's a new best time!"
      : "That puts you at #" + rank + " on the " + N + "×" + N + " board."
    : "That's outside the top " +
      LB_MAX +
      " for " +
      N +
      "×" +
      N +
      ", so it won't be saved.";
  $("#winForm").hidden = !ok;
  $("#winSave").hidden = !ok;
  $("#winSkip").textContent = ok ? "Skip" : "Close";
  $("#winName").value = savedName();
  $("#win").classList.add("on");
  setTimeout(() => (ok ? $("#winName") : $("#winSkip")).focus(), 30);
}
function closeWin() {
  $("#win").classList.remove("on");
}
function saveWin() {
  if (winDone) return null;
  winDone = true;
  const name = cleanName($("#winName").value);
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch (e) {}
  const data = lbLoad(),
    entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      secs,
      date: Date.now(),
      hints: hintsUsed,
    };
  data[N].push(entry);
  data[N].sort((a, b) => a.secs - b.secs || a.date - b.date);
  data[N] = data[N].slice(0, LB_MAX);
  lbStore(data);
  closeWin();
  return { size: N, id: entry.id };
}
