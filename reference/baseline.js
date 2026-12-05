"use strict";

/* baseline.js: a JavaScript version of the reference solver by LeeSinLiang (2023)
   https://github.com/LeeSinLiang/C-Skysrcaper-Puzzle  */

let baseNodes = 0; // placements tried (calls to is_valid)
const BASE_LIMIT_HIT = {}; // marker to indicate when maximum node limit is reached

/* ---------------------------------- grid.c ---------------------------------- */

/* void inc_asign(int grid[4][4], int constant, int roworcolumn, int inc_or_dec) */
function inc_asign(grid, constant, roworcolumn, inc_or_dec) {
  let z;
  if (inc_or_dec === 0) {
    z = -1;
    while (++z < N) {
      if (roworcolumn === 0) grid[constant][z] = z + 1;
      else grid[z][constant] = z + 1;
    }
  } else {
    z = N;
    while (--z > -1) {
      if (roworcolumn === 0) grid[constant][z] = N - z;
      else grid[z][constant] = N - z;
    }
  }
}

/* void asign_one(int grid[4][4], int i, int j) */
function asign_one(grid, i, j) {
  if (i === 0) grid[0][j] = N;
  else if (i === 1) grid[N - 1][j] = N;
  else if (i === 2) grid[j][0] = N;
  else grid[j][N - 1] = N;
}

/* void asign(int grid[4][4], int *i, int *j, int arr[4][4]) */
function asign(grid, i, j, arr) {
  if (arr[i][j] === 1) asign_one(grid, i, j);
  else if (i === 0) inc_asign(grid, j, 1, 0);
  else if (i === 1) inc_asign(grid, j, 1, 1);
  else if (i === 2) inc_asign(grid, j, 0, 0);
  else inc_asign(grid, j, 0, 1);
}

/* void init_grid(int arr[4][4], int grid[4][4]) */
function init_grid(arr, grid) {
  let i = -1,
    j;
  while (++i < 4) {
    // 4 edges
    j = -1;
    while (++j < N) {
      // N clues per edge
      if (arr[i][j] === N || arr[i][j] === 1) {
        asign(grid, i, j, arr);
      }
    }
  }
}

/* ---------------------------------- valid.c --------------------------------- */

/* int row_leftright(int check, int *attr, int grid[4][4], int arr[4][4]) */
function row_leftright(check, attr, grid, arr) {
  let i = -1,
    highest = 0,
    count = 0;
  while (++i < N) {
    if (attr[2] === grid[attr[0]][i] && i !== attr[1]) return 1;
    if (grid[attr[0]][i] > highest) {
      highest = grid[attr[0]][i];
      count++;
    }
    if (grid[attr[0]][i] === -1) check = 1;
  }
  if (count > arr[2][attr[0]] && check === 0) return 1;
  if (check === 0 && count !== arr[2][attr[0]]) return 1;
  return 0;
}

/* int col_updown(int check, int *attr, int grid[4][4], int arr[4][4]) */
function col_updown(check, attr, grid, arr) {
  let i = -1,
    highest = 0,
    count = 0;
  while (++i < N) {
    if (attr[2] === grid[i][attr[1]] && i !== attr[0]) return 1;
    if (grid[i][attr[1]] > highest) {
      highest = grid[i][attr[1]];
      count++;
    }
    if (grid[i][attr[1]] === -1) check = 1;
  }
  if (count > arr[0][attr[1]] && check === 0) return 1;
  if (check === 0 && count !== arr[0][attr[1]]) return 1;
  return 0;
}

/* int rightleft(int check, int *attr, int grid[4][4], int arr[4][4]) */
function rightleft(check, attr, grid, arr) {
  let count = 0,
    highest = 0,
    i = N;
  while (--i > -1) {
    if (grid[attr[0]][i] > highest) {
      highest = grid[attr[0]][i];
      count++;
    }
    if (grid[attr[0]][i] === -1) check = 1;
  }
  if (count > arr[3][attr[0]] && check === 0) return 1;
  if (check === 0 && count !== arr[3][attr[0]]) return 1;
  return 0;
}

/* int downup(int check, int *attr, int grid[4][4], int arr[4][4]) */
function downup(check, attr, grid, arr) {
  let count = 0,
    highest = 0,
    i = N;
  while (--i > -1) {
    if (grid[i][attr[1]] > highest) {
      highest = grid[i][attr[1]];
      count++;
    }
    if (grid[i][attr[1]] === -1) check = 1;
  }
  if (count > arr[1][attr[1]] && check === 0) return 1;
  if (check === 0 && count !== arr[1][attr[1]]) return 1;
  return 0;
}

/* ---------------------------------- solve.c --------------------------------- */

/* int is_valid(int grid[4][4], int arr[4][4], int *attr)   attr = {r,c,k} */
// returns 1 if the placement is invalid, 0 if valid
function is_valid(grid, arr, attr) {
  grid[attr[0]][attr[1]] = attr[2];
  if (row_leftright(0, attr, grid, arr) === 1) return 1;
  if (col_updown(0, attr, grid, arr) === 1) return 1;
  if (rightleft(0, attr, grid, arr) === 1) return 1;
  if (downup(0, attr, grid, arr) === 1) return 1;
  return 0;
}

/* int condition(int arr[4][4], int r, int c) */
// 1 if N cannot go here because the clue facing this edge is 2 to N-1 (4: 2 or 3)
function condition(arr, r, c) {
  const mid = (v) => v > 1 && v < N; // C: (v == 2 || v == 3)
  if (r === 0 && mid(arr[0][c])) return 1;
  if (r === N - 1 && mid(arr[1][c])) return 1;
  if (c === 0 && mid(arr[2][r])) return 1;
  if (c === N - 1 && mid(arr[3][r])) return 1;
  return 0;
}

/* int condition_loop(int *i, int *attr, int arr[4][4], int grid[4][4]) */
// returns 0 if a solution was found below this cell, 1 if every value failed
function condition_loop(attr, arr, grid, limit) {
  let i = 0;
  const r = attr[0];
  const c = attr[1];
  while (++i < N + 1) {
    if (
      i === N &&
      (attr[0] === 0 || attr[1] === 0 || attr[0] === N - 1 || attr[1] === N - 1)
    ) {
      if (condition(arr, r, c) === 1) continue;
    }
    attr[2] = i;
    if (++baseNodes > limit) throw BASE_LIMIT_HIT; // added: count / cap each is_valid call
    if (is_valid(grid, arr, attr) === 0) {
      if (recursion(grid, arr, r, c + 1, limit) === 0) return 0;
      grid[r][c] = -1;
    } else grid[r][c] = -1;
  }
  return 1;
}

/* int recursion(int grid[4][4], int arr[4][4], int r, int c) */
// returns 0 on success, 1 on failure
function recursion(grid, arr, r, c, limit) {
  const attr = [r, c, 0];
  if (r === N) return 0;
  else if (c === N) return recursion(grid, arr, r + 1, 0, limit);
  else if (grid[r][c] !== -1) return recursion(grid, arr, r, c + 1, limit);
  else {
    if (condition_loop(attr, arr, grid, limit) === 0) return 0;
    else return 1;
  }
}

/* void solve(int arr[4][4]) */
// Returns the solved grid, null if unsolvable, or "limit" if it gave up after `limit` placements. cl = {T, B, L, R} clue arrays
function baselineSolve(cl, limit = Infinity) {
  const arr = [cl.T, cl.B, cl.L, cl.R];
  const grid = Array.from({ length: N }, () => Array(N).fill(-1));
  baseNodes = 0;
  init_grid(arr, grid);
  try {
    const ans = recursion(grid, arr, 0, 0, limit);
    return ans === 0 ? grid : null;
  } catch (e) {
    if (e === BASE_LIMIT_HIT) return "limit";
    throw e;
  }
}
