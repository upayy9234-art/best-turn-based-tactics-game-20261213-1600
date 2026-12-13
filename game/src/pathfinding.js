// Movement ranges (Dijkstra over terrain costs), attack ranges and line of sight.
import { COLS, ROWS, TERRAIN, inBoard, manhattan } from './config.js';

export function terrainAt(state, x, y) {
  return TERRAIN[state.grid[y][x]] || TERRAIN['.'];
}
export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Every tile the unit can reach this turn, with the cheapest path to each.
// Allies can be passed through but not stopped on; enemies block entirely.
export function reachableTiles(state, unit) {
  const key = (x, y) => y * COLS + x;
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terr = terrainAt(state, nx, ny);
      if (!terr.pass) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      let cost = terr.cost;
      if (unit.cls === 'skitter' && state.grid[ny][nx] === 'F') cost = 1;
      const nd = cur.d + cost;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const out = new Map();
  for (const [k, d] of dist) {
    const x = k % COLS, y = Math.floor(k / COLS);
    const occ = unitAt(state, x, y);
    if (occ && occ !== unit) continue;
    const path = [];
    let ck = k;
    while (ck !== undefined) {
      path.unshift({ x: ck % COLS, y: Math.floor(ck / COLS) });
      ck = prev.get(ck);
    }
    out.set(k, { x, y, cost: d, path });
  }
  return out;
}

// Tiles a unit could strike from a given square (its own, by default).
// Standing on high ground extends a ranged weapon by one tile.
export function attackTilesFrom(state, unit, from = unit) {
  const maxR = unit.maxRange + (state.grid[from.y][from.x] === 'H' && unit.maxRange > 1 ? 1 : 0);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.minRange && d <= maxR) tiles.push({ x, y });
  }
  return tiles;
}

export function canHitFrom(state, unit, from, target) {
  const d = manhattan(from, target);
  const maxR = unit.maxRange + (state.grid[from.y][from.x] === 'H' && unit.maxRange > 1 ? 1 : 0);
  if (d < unit.minRange || d > maxR) return false;
  return d <= 1 || hasLineOfSight(state, from, target);
}

// Ruin walls block ranged sight; units and trees do not.
export function hasLineOfSight(state, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while ((x !== b.x || y !== b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== b.x || y !== b.y) && state.grid[y][x] === '#') return false;
  }
  return true;
}

// A target is flanked when two of the attacker's allies stand on opposite
// sides of it, or the attacker strikes from behind an ally's threat.
export function isFlanked(state, attacker, target) {
  const allies = state.units.filter((u) => u.alive && u.side === attacker.side && u !== attacker);
  const adjacent = allies.filter((u) => manhattan(u, target) === 1);
  if (adjacent.length === 0) return false;
  const ax = attacker.x - target.x, ay = attacker.y - target.y;
  return adjacent.some((u) => (u.x - target.x) === -ax && (u.y - target.y) === -ay) || adjacent.length >= 2;
}
