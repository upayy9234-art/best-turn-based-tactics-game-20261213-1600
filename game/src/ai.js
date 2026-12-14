// Enemy brain: scores every reachable square and every target it could hit
// from there, then picks the plan with the best expected trade. It values
// kills, focus fire on the wounded, cover, and not eating a counterattack.
import { manhattan } from './config.js';
import { reachableTiles, canHitFrom, terrainAt } from './pathfinding.js';
import { forecast } from './combat.js';

function expectedDamage(f) {
  return (f.hit / 100) * (f.dmg + (f.crit / 100) * (f.critDmg - f.dmg));
}

export function planEnemyTurn(state, unit) {
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  const reach = reachableTiles(state, unit);
  let best = null;

  const consider = (plan) => { if (!best || plan.score > best.score) best = plan; };

  for (const tile of reach.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y, tilesMoved: Math.max(0, tile.path.length - 1) };
    const coverBonus = terrainAt(state, tile.x, tile.y).cover * 0.06
      + terrainAt(state, tile.x, tile.y).def * 0.8;
    // Danger: how many foes could hit this square next turn.
    let danger = 0;
    for (const foe of foes) {
      const d = manhattan(foe, tile);
      if (d <= foe.move + foe.maxRange) danger += foe.atk * 0.16;
    }
    const hurt = unit.hp <= unit.maxHp * 0.35;

    for (const foe of foes) {
      if (!canHitFrom(state, ghost, tile, foe)) continue;
      const f = forecast(state, ghost, foe);
      let score = expectedDamage(f) * 2.2 + coverBonus - danger;
      if (f.dmg >= foe.hp) score += 26;                       // secure the kill
      score += (1 - foe.hp / foe.maxHp) * 7;                  // focus the wounded
      if (foe.cls === 'cleric' || foe.cls === 'mage') score += 4; // hunt the back line
      if (f.counter) score -= expectedDamage(f.counter) * 1.1;
      if (hurt) score -= danger * 0.8;
      consider({ path: tile.path, dest: tile, targetId: foe.id, special: null, score });
    }

    // Area specials: hexer nova and warlord sweep love a cluster. The AI
    // respects the same cooldowns the player lives under.
    if ((unit.cls === 'hexer' || unit.cls === 'mage') && !unit.specialCd) {
      for (const foe of foes) {
        if (manhattan(tile, foe) > 2 || manhattan(tile, foe) < 1) continue;
        const cluster = foes.filter((o) => manhattan(o, foe) <= 1).length;
        if (cluster >= 2) {
          consider({ path: tile.path, dest: tile, targetId: foe.id, special: 'nova', score: 12 + cluster * 7 + coverBonus - danger });
        }
      }
    }
    if ((unit.cls === 'warlord' || unit.cls === 'lancer') && !unit.specialCd) {
      const adjacent = foes.filter((o) => manhattan(tile, o) === 1);
      if (adjacent.length >= 2) {
        consider({ path: tile.path, dest: tile, targetId: adjacent[0].id, special: 'sweep', score: 14 + adjacent.length * 8 + coverBonus - danger });
      }
    }

    // Defend missions: the attackers make for the shrine itself.
    if (state.map && state.map.objectiveType === 'defend' && unit.side === 'enemy') {
      let shrine = null;
      state.grid.forEach((row, yy) => { const xx = row.indexOf('S'); if (xx >= 0) shrine = { x: xx, y: yy }; });
      if (shrine) {
        const dShrine = manhattan(tile, shrine);
        consider({ path: tile.path, dest: tile, targetId: null, special: null,
          score: (dShrine === 0 ? 60 : -dShrine * 3) + coverBonus - danger * 0.4 });
      }
    }

    // A badly hurt foe with no good trade braces instead of feeding itself
    // to the line: guarding in cover beats dying for one weak swing.
    if (hurt && danger > 2) {
      consider({ path: tile.path, dest: tile, targetId: null, special: 'guard',
        score: 3 + coverBonus - danger * 0.25 });
    }

    // No attack from here: advance toward the nearest foe, preferring cover.
    if (foes.length) {
      const nearest = Math.min(...foes.map((f) => manhattan(tile, f)));
      const ranged = unit.maxRange > 1;
      const ideal = ranged ? 2.5 : 1;
      let score = -Math.abs(nearest - ideal) * 2.4 + coverBonus - danger * 0.5;
      if (hurt && unit.maxRange > 1) score += nearest * 0.7; // skirmishers fall back
      consider({ path: tile.path, dest: tile, targetId: null, special: null, score });
    }
  }
  return best || { path: [{ x: unit.x, y: unit.y }], dest: { x: unit.x, y: unit.y }, targetId: null, special: null, score: 0 };
}
