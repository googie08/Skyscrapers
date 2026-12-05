"use strict";
/* game state, player actions and board rendering */

/* ---------- state ---------- */
const $ = (s) => document.querySelector(s);
let N = 4,
  sizePick = 4;
let board, grid, clues, solution;
let rowMask, colMask;
let notes;
let marked = new Set();
let doneSet = new Set();
let sel = null;
let winTimer = null;
let hintsUsed = true;
let hiH = 0;
let pencil = false;
let undoStack = [],
  redoStack = [];
let hl = null,
  timerId = null,
  secs = 0,
  locked = false;
let animTimer = null,
  solveCtx = null;

const sfx = (name) => {
  try {
    Sound.sfx(name);
  } catch (e) {}
};
const nb = (h) => 1 << (h - 1);


/* ---------- new game and timer ---------- */
function newGame() {
  stopAnim();
  hintsUsed = anyHint();
  clearTimeout(winTimer);
  closeWin();
  buildTable();
  grid = randomGrid();
  clues = cluesOf(grid);
  board = Array.from({ length: N }, () => Array(N).fill(0));
  notes = Array.from({ length: N }, () => Array(N).fill(0));
  rowMask = Array(N).fill(0);
  colMask = Array(N).fill(0);
  undoStack = [];
  redoStack = [];
  marked = new Set();
  doneSet = new Set();
  hl = null;
  sel = null;
  hiH = 0;
  pencil = false;
  locked = false;
  solution = null;
  secs = 0;
  clearInterval(timerId);
  timerId = setInterval(tick, 1000);
  $("#timer").textContent = fmt(0);
  $("#sizeLbl").textContent = N + "×" + N;
  msg("");
  render();
}
function tick() {
  if (!locked) secs++;
  $("#timer").textContent = fmt(secs);
}
function fmt(s) {
  return (
    String((s / 60) | 0).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
}


/* ---------- messages ---------- */
let msgTimer = null;
function msg(t, cls = "") {
  const m = $("#msg");
  m.textContent = t;
  m.className = cls;
  clearTimeout(msgTimer);
  if (t && cls !== "ok")
    msgTimer = setTimeout(() => {
      m.textContent = "";
      m.className = "";
    }, 3500);
}


/* ---------- cell and mask updates ---------- */
function setCell(r, c, h) {
  const old = board[r][c];
  if (old) {
    rowMask[r] ^= bit(old);
    colMask[c] ^= bit(old);
  }
  if (h) {
    rowMask[r] |= bit(h);
    colMask[c] |= bit(h);
  }
  board[r][c] = h;
}
function rebuildMasks() {
  rowMask = Array(N).fill(0);
  colMask = Array(N).fill(0);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c]) {
        rowMask[r] |= bit(board[r][c]);
        colMask[c] |= bit(board[r][c]);
      }
}


/* ---------- undo and redo ---------- */
function snap() {
  return { b: board.map((r) => [...r]), n: notes.map((r) => [...r]) };
}
function restore(s) {
  board = s.b.map((r) => [...r]);
  notes = s.n.map((r) => [...r]);
  rebuildMasks();
}
function pushUndo() {
  undoStack.push(snap());
  redoStack = [];
}
function undo() {
  if (!undoStack.length || locked) return;
  redoStack.push(snap());
  restore(undoStack.pop());
  msg("");
  render();
}
function redo() {
  if (!redoStack.length || locked) return;
  undoStack.push(snap());
  restore(redoStack.pop());
  msg("");
  render();
}


/* ---------- player actions ---------- */
function place(r, c, h) {
  if (locked) return;
  const prev = board[r][c];
  if (prev === h) return;
  if (h) {
    const rm = rowMask[r] & ~(prev ? bit(prev) : 0),
      cmk = colMask[c] & ~(prev ? bit(prev) : 0);
    if (rm & bit(h) || cmk & bit(h)) {
      const bad = [[r, c]];
      for (let i = 0; i < N; i++) {
        if (i !== c && board[r][i] === h) bad.push([r, i]);
        if (i !== r && board[i][c] === h) bad.push([i, c]);
      }
      flash(bad);
      msg("A height can't repeat in the same row or column.", "err");
      return;
    }
  }
  pushUndo();
  setCell(r, c, h);
  notes[r][c] = 0;
  if (h && S.autonotes) {
    const m = ~nb(h);
    for (let i = 0; i < N; i++) {
      notes[r][i] &= m;
      notes[i][c] &= m;
    }
  }
  msg("");
  render();
  checkFull();
}

function enter(h) {
  if (locked) return;
  if (h > 0) hiH = h;
  if (!sel) {
    if (h > 0) {
      msg("Pick a cell to place it.");
      render();
    } else msg("Select a cell first.");
    return;
  }
  const { r, c } = sel;
  if (h === 0) {
    if (board[r][c]) place(r, c, 0);
    else if (notes[r][c]) {
      pushUndo();
      notes[r][c] = 0;
      render();
    }
    return;
  }
  if (pencil) {
    if (board[r][c]) {
      msg("Erase this cell first to add notes.");
      return;
    }
    pushUndo();
    notes[r][c] ^= nb(h);
    msg("");
    render();
    return;
  }
  place(r, c, h);
}
function moveSel(dr, dc) {
  hiH = 0;
  if (!sel) sel = { r: 0, c: 0 };
  else
    sel = {
      r: Math.max(0, Math.min(N - 1, sel.r + dr)),
      c: Math.max(0, Math.min(N - 1, sel.c + dc)),
    };
  render();
}
function togglePencil() {
  pencil = !pencil;
  render();
}
function flash(cells) {
  cells.forEach(([r, c]) => $("#c" + r + "_" + c).classList.add("conflict"));
  setTimeout(
    () =>
      cells.forEach(([r, c]) => {
        const e = $("#c" + r + "_" + c);
        e && e.classList.remove("conflict");
      }),
    1300,
  );
}


/* ---------- clue marking ---------- */
function lineOf(t, i, from) {
  const l = t === "row" ? [...board[i]] : [...col(board, i)];
  return from === "end" ? l.reverse() : l;
}
function toggleMark(t, i, from) {
  const k = t + i + from;
  marked.has(k) ? marked.delete(k) : marked.add(k);
  render();
}
function seen(line) {
  let tallest = 0,
    count = 0;
  for (const h of line)
    if (h > tallest) {
      tallest = h;
      count++;
    }
  return count;
}


/* ---------- win check ---------- */
function checkFull() {
  if (board.some((r) => r.includes(0))) return;
  const badR = new Set(),
    badC = new Set();
  for (let i = 0; i < N; i++) {
    const row = board[i],
      cc = col(board, i);
    if (
      visible(row) !== clues.L[i] ||
      visible([...row].reverse()) !== clues.R[i]
    )
      badR.add(i);
    if (visible(cc) !== clues.T[i] || visible([...cc].reverse()) !== clues.B[i])
      badC.add(i);
  }
  if (!badR.size && !badC.size) {
    locked = true;
    clearInterval(timerId);
    msg("Solved in " + fmt(secs) + ". Nice work!", "ok");
    sfx("win");
    render();
    winTimer = setTimeout(openWin, 650);
    return;
  }
  msg("Some clues aren't met. Check the red rows and columns.", "err");
  render(badR, badC);
}


/* ---------- rendering: cells and buildings ---------- */
function bldHTML(h) {
  const w = 100 - (h - 1) * (55 / N),
    ht = 22 + (h / N) * 62;
  const t = N > 1 ? (h - 1) / (N - 1) : 0,
    hue = (200 + t * 205) % 360,
    l = 64 - t * 8;
  return `<div class="bld" style="width:${w * 0.6}%;height:${ht}%;background:linear-gradient(180deg,hsl(${hue},75%,${l + 9}%),hsl(${hue},72%,${l - 6}%))"></div>`;
}
function notesHTML(m) {
  let s = "";
  for (let v = 1; v <= N; v++) s += `<i>${m & nb(v) ? v : ""}</i>`;
  return `<span class="notes" style="grid-template-columns:repeat(${Math.ceil(Math.sqrt(N))},1fr)">${s}</span>`;
}
function cellHTML(h, cls, id, extra = "", nt = 0) {
  return `<button class="cell ${cls}" ${id ? `id="${id}"` : ""} ${extra}>${
    h ? `<span class="n">${h}</span>${bldHTML(h)}` : nt ? notesHTML(nt) : ""
  }</button>`;
}
function visibleSet() {
  if (!hl) return null;
  const s = new Set(),
    line = [];
  for (let i = 0; i < N; i++) {
    const [r, c] =
      hl.t === "row"
        ? [hl.i, hl.from === "start" ? i : N - 1 - i]
        : [hl.from === "start" ? i : N - 1 - i, hl.i];
    line.push([r, c]);
  }
  let m = 0;
  for (const [r, c] of line) {
    if (board[r][c] > m) {
      m = board[r][c];
      s.add(r + "_" + c);
    }
  }
  return { s, line: new Set(line.map(([r, c]) => r + "_" + c)) };
}

/* ---------- rendering: board ---------- */
function render(badR = new Set(), badC = new Set()) {
  const vs = visibleSet();
  const selVal = sel ? board[sel.r][sel.c] : 0;
  const focusVal = selVal || hiH;
  const blockR = new Set(),
    blockC = new Set();
  if (focusVal && !vs)
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        if (board[r][c] === focusVal) {
          blockR.add(r);
          blockC.add(c);
        }
  let h = `<span></span>`;
  const nowDone = new Set();
  const clue = (v, t, i, from) => {
    const key = t + i + from;
    const on = hl && hl.t === t && hl.i === i && hl.from === from;
    const bad = (t === "row" ? badR : badC).has(i);
    const ln = lineOf(t, i, from);
    const filled = ln.filter(Boolean).length;
    const full = filled === N;
    const cur = seen(ln);
    const ok = cur === v;
    const showDone = ok && hint("ticks");
    const settled = showDone && !full;
    const over = hint("over") && cur > v;
    const man = marked.has(key);
    if (ok) {
      nowDone.add(key);
    }
    const just = showDone && !doneSet.has(key);
    const cls = [
      "clue",
      on && "on",
      bad && "bad",
      showDone && "done",
      just && "just",
      over && "over",
      man && "marked",
    ]
      .filter(Boolean)
      .join(" ");
    const note = settled
      ? ", satisfied so far"
      : showDone
        ? ", satisfied"
        : over
          ? `, too many: already shows ${cur} buildings`
          : "";
    const tip = over
      ? ` title="Too many: already shows ${cur} buildings, but the clue is ${v}"`
      : settled
        ? ` title="Shows ${cur} buildings right now, matching this clue"`
        : hint("bars")
          ? ` title="Sees ${cur} of ${v} from this side"`
          : "";
    const lit = Math.min(cur, v);
    let pips = "";
    if (hint("bars")) {
      for (let k = 0; k < v; k++)
        pips += `<i${k < lit ? ' class="on"' : ""}></i>`;
      pips = `<span class="pips" aria-hidden="true">${pips}</span>`;
    }
    return `<button class="${cls}"${tip} data-t="${t}" data-i="${i}" data-f="${from}" aria-label="${t} ${i + 1} clue ${v}${note}, ${filled} of ${N} filled${man ? ", marked" : ""}">${v}${pips}</button>`;
  };
  for (let c = 0; c < N; c++) h += clue(clues.T[c], "col", c, "start");
  h += `<span></span>`;
  for (let r = 0; r < N; r++) {
    h += clue(clues.L[r], "row", r, "start");
    for (let c = 0; c < N; c++) {
      let cls = (r + c) % 2 ? "alt" : "";
      if (vs) {
        cls += vs.line.has(r + "_" + c)
          ? vs.s.has(r + "_" + c)
            ? " vis"
            : " dim"
          : " dim";
      }
      if (badR.has(r) || badC.has(c)) cls += " badline";
      const isSel = sel && sel.r === r && sel.c === c;
      if (isSel) cls += " sel";
      if (focusVal && !vs && hint("same") && board[r][c])
        cls += board[r][c] === focusVal ? " same" : " faded";
      if (
        focusVal &&
        !vs &&
        hint("blocked") &&
        !board[r][c] &&
        (blockR.has(r) || blockC.has(c))
      )
        cls += notes[r][c] ? " blocked hasnotes" : " blocked";
      h += cellHTML(
        board[r][c],
        cls,
        "c" + r + "_" + c,
        `data-r="${r}" data-c="${c}"`,
        notes[r][c],
      );
    }
    h += clue(clues.R[r], "row", r, "end");
  }
  h += `<span></span>`;
  for (let c = 0; c < N; c++) h += clue(clues.B[c], "col", c, "end");
  h += `<span></span>`;
  doneSet = nowDone;
  const b = $("#board");
  document.documentElement.style.setProperty("--n", N);
  b.style.gridTemplateColumns = `repeat(${N + 2},auto)`;
  b.innerHTML = h;

  /* palette */
  const cnt = Array(N + 1).fill(0);
  board.flat().forEach((v) => cnt[v]++);
  let p = "";
  for (let v = 1; v <= N; v++) {
    const active = pencil
      ? sel && !board[sel.r][sel.c] && notes[sel.r][sel.c] & nb(v)
      : focusVal === v;
    const maxed = cnt[v] >= N;
    p += `<button data-h="${v}" class="${[active && "sel", maxed && "full"].filter(Boolean).join(" ")}" aria-label="Height ${v}, ${cnt[v]} of ${N} placed${maxed ? ", all placed" : ""}">${bldHTML(
      v,
    )
      .replace('class="bld"', 'class="bld" ')
      .replace(
        /height:[\d.]+%/,
        "height:" + (14 + ((v * 34) / N) * 1.3) + "px",
      )}<span>${cnt[v]}</span></button>`;
  }
  p += `<button data-h="0" style="justify-content:center;align-items:center">Erase</button>`;
  $("#pal").innerHTML = p;
  $("#bUndo").disabled = !undoStack.length || locked;
  $("#bRedo").disabled = !redoStack.length || locked;
  $("#bPen").classList.toggle("on", pencil);
  $("#bPen").setAttribute("aria-pressed", pencil);
  $("#palLbl").textContent = pencil ? "Pencil notes:" : "Number of Buildings:";
}


/* ---------- solve overlay ---------- */
function stopAnim() {
  clearTimeout(animTimer);
  animTimer = null;
}
function doSolve() {
  const userBoard = board.map((r) => [...r]),
    empty = Array.from({ length: N }, () => Array(N).fill(0));
  let sol = solve(userBoard, clues),
    fromUser = true;
  if (!sol) {
    sol = solve(empty, clues);
    fromUser = false;
  }

  const fixed = userBoard.map((row, r) =>
      row.map((u, c) => (u && u === sol[r][c] ? u : 0)),
    ),
    wrong = new Set();
  userBoard.forEach((row, r) =>
    row.forEach((u, c) => u && u !== sol[r][c] && wrong.add(r + "_" + c)),
  );

  /* cell-by-cell search; fall back to a plain fill if it gets too long */
  const res = cellTrace(fixed, clues, 40000);
  let trace = res.trace,
    final = res.grid;
  if (!res.ok) {
    final = sol;
    trace = [];
    fixed.forEach((row, r) =>
      row.forEach((v, c) => !v && trace.push([r, c, sol[r][c]])),
    );
  }

  solution = final;
  locked = true;
  clearInterval(timerId);
  sel = null;
  hiH = 0;
  hl = null;
  solveCtx = { userBoard, sol: final, fromUser, trace, fixed, wrong };

  $("#finalTime").textContent = fmt(secs);
  $("#bL").style.gridTemplateColumns = $("#bR").style.gridTemplateColumns =
    `repeat(${N},auto)`;
  let L = "";
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const u = userBoard[r][c],
        alt = (r + c) % 2 ? "alt" : "";
      L += cellHTML(u, alt + (wrong.has(r + "_" + c) ? " conflict" : ""), "");
    }
  $("#bL").innerHTML = L;
  $("#legend").innerHTML =
    `<span class="lg-bad">Incorrect entry</span><span class="lg-keep">Your correct entry</span><span class="lg-solver">Filled by solver</span>` +
    (wrong.size
      ? "<br><small>Some entries didn't fit the clues, so the solver cleared them and continued from the rest.</small>"
      : "");
  $("#over").classList.add("on");
  sfx("lose");
  render();
  playSolve();
}


/* ---------- solver playback ---------- */
function drawSolveBoard(cells, cur, final, showWrong) {
  const { userBoard, sol, fixed, wrong } = solveCtx;
  let R = "";
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const alt = (r + c) % 2 ? "alt" : "",
        u = userBoard[r][c],
        k = r + "_" + c;
      if (final)
        R += cellHTML(
          sol[r][c],
          u && !wrong.has(k) ? "keep" : u ? "conflict" : alt,
          "",
        );
      else if (showWrong && wrong.has(k)) R += cellHTML(u, "conflict", "");
      else if (fixed[r][c]) R += cellHTML(fixed[r][c], "keep", "");
      else {
        const v = cells[r][c],
          now = cur && cur[0] === r && cur[1] === c;
        R += cellHTML(
          v,
          alt +
            (v ? (now ? " solving trying" : " solving") : now ? " trying" : ""),
          "",
        );
      }
    }
  $("#bR").innerHTML = R;
}
function playSolve() {
  stopAnim();
  const { trace, wrong } = solveCtx,
    cells = Array.from({ length: N }, () => Array(N).fill(0)),
    tail = N * 2;
  let i = 0,
    cur = null;
  const per = Math.max(1, Math.ceil(trace.length / 100)),
    delay = Math.max(
      40,
      Math.min(300, 5000 / Math.max(1, Math.ceil(trace.length / per))),
    );
  $("#over").classList.add("playing");
  $("#bReplay").textContent = "Skip";

  function step() {
    const left = trace.length - i,
      n = left > tail ? Math.min(per, left - tail) : 1;
    for (let k = 0; k < n && i < trace.length; k++, i++) {
      const [r, c, v] = trace[i];
      cells[r][c] = v;
      cur = [r, c];
    }
    drawSolveBoard(cells, cur, false, false);
    if (i >= trace.length) animTimer = setTimeout(endSolve, 500);
    else animTimer = setTimeout(step, trace.length - i <= tail ? 180 : delay);
  }

  drawSolveBoard(cells, null, false, wrong.size > 0);
  animTimer = setTimeout(step, wrong.size ? 1100 : delay);
}
function endSolve() {
  stopAnim();
  $("#over").classList.remove("playing");
  $("#bReplay").textContent = "Replay";
  drawSolveBoard(null, null, true, false);
}
