// Danger zone: every tile an enemy could strike next turn, computed from
// its real movement range (terrain costs included) plus its weapon range.
// The player toggles it with X to plan a move that does not walk into fire.
import { COLS, ROWS } from './config.js';
import { reachableTiles, canHitFrom } from './pathfinding.js';

// Tiles a unit could attack from where it stands, line of sight included.
export function attackRangeTiles(state, unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (canHitFrom(state, unit, unit, { x, y })) tiles.push({ x, y });
  }
  return tiles;
}

// Union of every living enemy's move-then-strike reach. Each tile records
// how many foes threaten it, so the overlay can shade the worst ground.
export function enemyThreatTiles(state) {
  const threat = new Map();
  for (const foe of state.units) {
    if (!foe.alive || foe.side !== 'enemy') continue;
    const seen = new Set();
    for (const dest of reachableTiles(state, foe).values()) {
      const ghost = { ...foe, x: dest.x, y: dest.y };
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const k = y * COLS + x;
        if (seen.has(k)) continue;
        if (canHitFrom(state, ghost, dest, { x, y })) {
          seen.add(k);
          const prev = threat.get(k);
          threat.set(k, { x, y, count: (prev ? prev.count : 0) + 1 });
        }
      }
    }
  }
  return [...threat.values()];
}

export function threatCountAt(threatTiles, x, y) {
  const t = threatTiles.find((tile) => tile.x === x && tile.y === y);
  return t ? t.count : 0;
}
