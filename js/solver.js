"use strict";

/* solver.js: pure puzzle logic */

/* ---------- helpers ---------- */
const bit = (h) => 1 << h;
const key = (l, r) => l + "," + r;
const col = (g, c) => g.map((r) => r[c]);
let validRows = new Map();
let nodes = 0;

function visible(a) {
  let m = 0,
    c = 0;
  for (const h of a)
    if (h > m) {
      m = h;
      c++;
    }
  return c;
}

/* ---------- valid-rows table ---------- */
function buildTable() {
  validRows = new Map();
  const p = [],
    used = Array(N + 1).fill(false);
  (function gen() {
    if (p.length === N) {
      const k = key(visible(p), visible([...p].reverse()));
      if (!validRows.has(k)) validRows.set(k, []);
      validRows.get(k).push([...p]);
      return;
    }
    for (let h = 1; h <= N; h++)
      if (!used[h]) {
        used[h] = true;
        p.push(h);
        gen();
        p.pop();
        used[h] = false;
      }
  })();
}

/* ---------- puzzle generation ---------- */
function randomGrid() {
  const all = [].concat(...validRows.values());
  for (let i = all.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [all[i], all[j]] = [all[j], all[i]];
  }
  const g = [],
    cm = Array(N).fill(0);
  (function rec(r) {
    if (r === N) return true;
    for (const row of all) {
      if (row.some((h, c) => cm[c] & bit(h))) continue;
      row.forEach((h, c) => (cm[c] ^= bit(h)));
      g[r] = row;
      if (rec(r + 1)) return true;
      row.forEach((h, c) => (cm[c] ^= bit(h)));
    }
    return false;
  })(0);
  return g;
}

function cluesOf(g) {
  const T = [],
    B = [],
    L = [],
    R = [];
  for (let i = 0; i < N; i++) {
    const c = col(g, i);
    T.push(visible(c));
    B.push(visible([...c].reverse()));
    L.push(visible(g[i]));
    R.push(visible([...g[i]].reverse()));
  }
  return { T, B, L, R };
}

/* ============ solver ============ */

/* init_grid: forced cells from clues 1 and N */
function initGrid(g, cl) {
  const edges = [cl.T, cl.B, cl.L, cl.R];
  const put = (r, c, v) => {
    if (g[r][c] && g[r][c] !== v) return false;
    g[r][c] = v;
    return true;
  };
  for (let e = 0; e < 4; e++)
    for (let j = 0; j < N; j++) {
      const v = edges[e][j];
      if (v === 1) {
        const ok =
          e === 0
            ? put(0, j, N)
            : e === 1
              ? put(N - 1, j, N)
              : e === 2
                ? put(j, 0, N)
                : put(j, N - 1, N);
        if (!ok) return false;
      } else if (v === N) {
        for (let z = 0; z < N; z++) {
          const ok =
            e === 0
              ? put(z, j, z + 1)
              : e === 1
                ? put(z, j, N - z)
                : e === 2
                  ? put(j, z, z + 1)
                  : put(j, z, N - z);
          if (!ok) return false;
        }
      }
    }
  return true;
}

/* is_valid: prune row and column candidate lists */
const masks = (lists) =>
  lists.map((l) => {
    const m = Array(N).fill(0);
    for (const p of l) for (let i = 0; i < N; i++) m[i] |= bit(p[i]);
    return m;
  });
function isValid(rows, cols) {
  let changed = true;
  while (changed) {
    changed = false;
    const cm = masks(cols);
    for (let r = 0; r < N; r++) {
      const n = rows[r].filter((p) => {
        for (let c = 0; c < N; c++) if (!(cm[c][r] & bit(p[c]))) return false;
        return true;
      });
      if (!n.length) return false;
      if (n.length < rows[r].length) {
        rows[r] = n;
        changed = true;
      }
    }
    const rm = masks(rows);
    for (let c = 0; c < N; c++) {
      const n = cols[c].filter((p) => {
        for (let r = 0; r < N; r++) if (!(rm[r][c] & bit(p[r]))) return false;
        return true;
      });
      if (!n.length) return false;
      if (n.length < cols[c].length) {
        cols[c] = n;
        changed = true;
      }
    }
  }
  return true;
}

/* recursion: tries each candidate row, row by row */
function recursion(rows, cols, r) {
  if (!isValid(rows, cols)) return null;
  if (r === N) return rows.map((l) => [...l[0]]);
  for (const row of rows[r]) {
    nodes++;
    const nr = rows.slice();
    nr[r] = [row];
    const out = recursion(nr, cols.slice(), r + 1);
    if (out) return out;
  }
  return null;
}

/* solve: returns a new grid or null */
function solve(start, cl) {
  nodes = 0;
  const g = start.map((r) => [...r]);
  if (!initGrid(g, cl)) return null;
  const rows = [],
    cols = [];
  for (let r = 0; r < N; r++) {
    const all = validRows.get(key(cl.L[r], cl.R[r]));
    const l =
      all && all.filter((p) => p.every((h, c) => !g[r][c] || g[r][c] === h));
    if (!l || !l.length) return null;
    rows.push(l);
  }
  for (let c = 0; c < N; c++) {
    const all = validRows.get(key(cl.T[c], cl.B[c]));
    const l =
      all && all.filter((p) => p.every((h, r) => !g[r][c] || g[r][c] === h));
    if (!l || !l.length) return null;
    cols.push(l);
  }
  return recursion(rows, cols, 0);
}

/* ============ CELL-BY-CELL SEARCH (forda animation) ============ */

// trace steps are [row, col, height] (0 = backtrack)
function cellTrace(fixed, cl, cap) {
  const rows = [],
    cols = [],
    trace = [],
    cells = [];
  for (let r = 0; r < N; r++) {
    const all = validRows.get(key(cl.L[r], cl.R[r]));
    rows.push(
      all
        ? all.filter((p) =>
            p.every((h, c) => !fixed[r][c] || fixed[r][c] === h),
          )
        : [],
    );
    const allC = validRows.get(key(cl.T[r], cl.B[r]));
    cols.push(
      allC
        ? allC.filter((p) =>
            p.every((h, i) => !fixed[i][r] || fixed[i][r] === h),
          )
        : [],
    );
    for (let c = 0; c < N; c++) if (!fixed[r][c]) cells.push([r, c]);
  }
  if (
    rows.some((l) => !l.length) ||
    cols.some((l) => !l.length) ||
    !isValid(rows, cols)
  )
    return { ok: false, trace, grid: fixed };

  let over = false,
    result = null;
  function rec(rs, cs, k) {
    if (k === cells.length) {
      result = rs.map((l) => [...l[0]]);
      return true;
    }
    const [r, c] = cells[k];
    let opts = 0;
    for (const p of rs[r]) opts |= bit(p[c]);
    for (let v = 1; v <= N; v++) {
      if (!(opts & bit(v))) continue;
      if (trace.length >= cap) {
        over = true;
        return false;
      }
      trace.push([r, c, v]);
      const nr = rs.slice(),
        nc = cs.slice();
      nr[r] = rs[r].filter((p) => p[c] === v);
      nc[c] = cs[c].filter((p) => p[r] === v);
      if (isValid(nr, nc) && rec(nr, nc, k + 1)) return true;
      if (over) return false;
    }
    trace.push([r, c, 0]);
    return false;
  }
  const ok = rec(rows, cols, 0) && !over;
  return { ok, trace, grid: result };
}
