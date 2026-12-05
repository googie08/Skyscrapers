"use strict";
/* screen navigation and event wiring (loaded last) */

/* ---------- navigation ---------- */
function show(id) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.toggle("on", s.id === id));
}
function goMenu() {
  stopAnim();
  clearInterval(timerId);
  clearTimeout(winTimer);
  $("#over").classList.remove("on");
  closeWin();
  closeHelp();
  closeSettings(true);
  closeConfirm(true);
  closeCredits(true);
  show("menu");
}


/* ---------- title picture ---------- */
document.querySelectorAll("[data-brand]").forEach((box) => {
  const img = box.querySelector("img");
  const ok = () => box.classList.add("has-img");
  const bad = () => {
    if (img.dataset.alt && !img.dataset.tried) {
      img.dataset.tried = "1";
      img.src = img.dataset.alt;
    } else img.remove();
  };
  img.addEventListener("load", ok);
  img.addEventListener("error", bad);
  if (img.complete) (img.naturalWidth ? ok : bad)();
});


/* ---------- leaderboard screen ---------- */
let lbSize = 4,
  lbHi = "";
function openLeaderboard(size, hlId = "") {
  lbSize = size;
  lbHi = hlId;
  renderLb(lbSize, lbHi);
  show("lb");
}
$("#bBoard").onclick = () => openLeaderboard(sizePick);
$("#lbBack").onclick = goMenu;
$("#lbTabs").onclick = (e) => {
  const b = e.target.closest("[data-n]");
  if (!b) return;
  lbSize = +b.dataset.n;
  lbHi = "";
  renderLb(lbSize, lbHi);
};


/* ---------- setup screen ---------- */
const LEVELS = { 4: "Easy", 5: "Casual", 6: "Medium", 7: "Hard", 8: "Expert" };
function sizeCard(n) {
  let cells = "";
  for (let i = 0; i < n * n; i++) cells += "<i></i>";
  const on = n === sizePick;
  return `<button class="size-card${on ? " sel" : ""}" role="radio" aria-checked="${on}" data-n="${n}"><span class="mini-grid" style="--n:${n}">${cells}</span><b>${n}×${n}</b><small>${LEVELS[n]}</small></button>`;
}
function updateBest() {
  const top = lbLoad()[sizePick][0];
  $("#sizeBest").textContent = top
    ? `Your best on ${sizePick}×${sizePick}: ${fmt(top.secs)}`
    : `No ${sizePick}×${sizePick} time saved yet`;
}
function pickSize(n, focus) {
  sizePick = n;
  $("#sizes")
    .querySelectorAll("[data-n]")
    .forEach((x) => {
      const on = +x.dataset.n === n;
      x.classList.toggle("sel", on);
      x.setAttribute("aria-checked", on);
      if (on && focus) x.focus();
    });
  updateBest();
}
$("#sizes").innerHTML = [4, 5, 6, 7, 8].map(sizeCard).join("");
$("#sizes").onclick = (e) => {
  const b = e.target.closest("[data-n]");
  if (b) pickSize(+b.dataset.n, false);
};
$("#sizes").onkeydown = (e) => {
  const d =
    e.key === "ArrowRight" || e.key === "ArrowDown"
      ? 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? -1
        : 0;
  if (!d) return;
  e.preventDefault();
  pickSize(Math.min(8, Math.max(4, sizePick + d)), true);
};
$("#bStart").onclick = () => {
  updateBest();
  show("setup");
};
$("#sBack").onclick = goMenu;
$("#sGo").onclick = () => {
  N = sizePick;
  show("game");
  newGame();
};
updateBest();


/* ---------- game buttons ---------- */
$("#bHome").onclick = () => {
  if (locked) return goMenu();
  askConfirm(
    "Leave this game?",
    "Your current puzzle and time will be lost.",
    "Leave",
    "Keep playing",
    goMenu,
  );
};
$("#bBack").onclick = goMenu;
$("#bUndo").onclick = undo;
$("#bRedo").onclick = redo;
$("#bPen").onclick = togglePencil;
$("#bNew").onclick = () => {
  if (locked) return newGame();
  askConfirm(
    "Start a new game?",
    "Your current puzzle and time will be lost.",
    "New game",
    "Keep playing",
    newGame,
  );
};
$("#bReplay").onclick = () => (animTimer ? endSolve() : playSolve());
$("#bSolve").onclick = () => {
  if (locked) return;
  askConfirm(
    "Solve the puzzle?",
    "The solver will fill in the board and end this game. It won't be added to the leaderboard.",
    "Solve it",
    "Keep playing",
    doSolve,
    true,
  );
};


/* ---------- board and palette clicks ---------- */
$("#board").onclick = (e) => {
  const cl = e.target.closest(".clue"),
    ce = e.target.closest(".cell");
  if (cl) {
    const t = cl.dataset.t,
      i = +cl.dataset.i,
      f = cl.dataset.f;
    hl =
      hl && hl.t === t && hl.i === i && hl.from === f
        ? null
        : { t, i, from: f };
    render();
    return;
  }
  if (ce) {
    sel = { r: +ce.dataset.r, c: +ce.dataset.c };
    hiH = 0;
    render();
  }
};
$("#pal").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  enter(+b.dataset.h);
};

document.addEventListener(
  "click",
  (e) => {
    if (!$("#game").classList.contains("on") || locked) return;
    if (e.target.closest(".cell, .clue, .side, #over, .overlay")) return;
    if (sel || hiH || hl) {
      sel = null;
      hiH = 0;
      hl = null;
      render();
    }
  },
  true,
);


/* ---------- clue marking  ---------- */
const markClue = (e) => {
  const el = e.target.closest(".clue");
  if (!el) return;
  e.preventDefault();
  toggleMark(el.dataset.t, +el.dataset.i, el.dataset.f);
};
$("#board").addEventListener("contextmenu", markClue);
$("#board").addEventListener("dblclick", markClue);


/* ---------- button sounds ---------- */
const INGAME = "#board, #pal, #bUndo, #bRedo, #bPen";
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest && e.target.closest("button");
    if (!b) return;
    if (b.id === "cfYes" && cfQuiet) return;
    sfx(b.matches(INGAME) || b.closest("#board, #pal") ? "click" : "button");
  },
  true,
);


/* ---------- keyboard ---------- */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if ($("#confirm").classList.contains("on")) return closeConfirm();
    if ($("#settings").classList.contains("on")) return closeSettings();
    if ($("#help").classList.contains("on")) return closeHelp();
    if ($("#credits").classList.contains("on")) return closeCredits();
    if ($("#win").classList.contains("on")) return skipWin();
  }
  if (e.target.closest && e.target.closest("input, textarea")) return;
  if (document.querySelector(".overlay.on")) return;
  if (!$("#game").classList.contains("on")) return;
  if ($("#over").classList.contains("on")) return;

  if (e.ctrlKey || e.metaKey) {
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      if (!locked) sfx("click");
      undo();
    } else if (k === "y" || (k === "z" && e.shiftKey)) {
      e.preventDefault();
      if (!locked) sfx("click");
      redo();
    }
    return;
  }
  if (e.altKey) return;

  const k = e.key;
  if (/^[0-9]$/.test(k)) {
    if (+k <= N) {
      if (!locked) sfx("click");
      enter(+k);
    }
    return;
  }
  switch (k) {
    case "Backspace":
    case "Delete":
      e.preventDefault();
      if (!locked) sfx("click");
      enter(0);
      break;
    case "p":
    case "P":
      togglePencil();
      break;
    case "ArrowUp":
      e.preventDefault();
      moveSel(-1, 0);
      break;
    case "ArrowDown":
      e.preventDefault();
      moveSel(1, 0);
      break;
    case "ArrowLeft":
      e.preventDefault();
      moveSel(0, -1);
      break;
    case "ArrowRight":
      e.preventDefault();
      moveSel(0, 1);
      break;
    case "Escape":
      sel = null;
      hiH = 0;
      hl = null;
      render();
      break;
  }
});
