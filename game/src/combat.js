// Combat maths: every forecast the player sees is built here, with the
// reasons listed, so a miss or a big hit is never a mystery.
import { clamp, manhattan } from './config.js';
import { terrainAt, isFlanked, canHitFrom } from './pathfinding.js';

export function forecast(state, attacker, defender, opts = {}) {
  const reasons = [];
  let hit = attacker.hit;
  let dmg = attacker.atk;
  const aTerr = state.grid[attacker.y][attacker.x];
  const dTerr = terrainAt(state, defender.x, defender.y);
  const ranged = manhattan(attacker, defender) > 1;

  if (opts.special === 'shield-slam') { dmg += 4; reasons.push('Shield Slam +4 damage'); }
  if (opts.special === 'piercing') reasons.push('Piercing Shot ignores cover');
  if (attacker.enraged) reasons.push('Enraged: the Tyrant hits harder');
  // Support strike: an ally already beside the target joins the blow, so
  // surrounding a foe pays twice — flank bonus and a supporting hit.
  const supporter = state.units.find((u) => u.alive && u.side === attacker.side
    && u !== attacker && manhattan(u, defender) === 1);
  if (supporter && !opts.noSupport) {
    dmg += 2;
    reasons.push(`Support strike +2 (${supporter.name} joins in)`);
  }
  if (aTerr === 'H') { hit += 10; reasons.push('High ground +10% hit'); if (ranged) { dmg += 1; reasons.push('High ground +1 damage'); } }
  if (!opts.pierce && dTerr.cover) { hit -= dTerr.cover; reasons.push(`${dTerr.name} cover -${dTerr.cover}% hit`); }
  const flanked = isFlanked(state, attacker, defender);
  if (flanked) {
    hit += 15; dmg += 2; reasons.push('Flanked +15% hit, +2 damage');
    if (attacker.cls === 'stinger') { dmg += 5; reasons.push('Backstab +5 damage'); }
  }
  if (attacker.cls === 'archer' && !defender.movedThisRound) { hit += 15; reasons.push('Deadeye +15% hit (target has not moved)'); }
  if (attacker.cls === 'lancer' && attacker.tilesMoved > 0) {
    const bonus = Math.min(4, attacker.tilesMoved);
    dmg += bonus; reasons.push(`Momentum +${bonus} damage`);
  }
  const dread = state.units.some((u) => u.alive && u.cls === 'warlord' && u.side !== attacker.side && manhattan(u, attacker) <= 2);
  if (dread) { hit -= 10; reasons.push('Dread Banner -10% hit'); }
  if (defender.guarding) { dmg -= 3; reasons.push('Guarding -3 damage'); }

  let def = defender.def + (opts.pierce ? 0 : dTerr.def);
  const bulwark = state.units.some((u) => u.alive && u.cls === 'knight' && u.side === defender.side && u !== defender && manhattan(u, defender) === 1);
  if (bulwark) { def += 2; reasons.push('Bulwark ally +2 DEF'); }
  if (defender.cls === 'brute') { def += 1; reasons.push('Thick Hide +1 DEF'); }
  dmg = Math.max(1, dmg - def);
  if (opts.scale) dmg = Math.max(1, Math.round(dmg * opts.scale));

  const crit = attacker.crit + (flanked ? 10 : 0);
  const counter = !opts.noCounter && defender.alive && !defender.stunned && canHitFrom(state, defender, defender, attacker)
    ? forecast(state, defender, attacker, { noCounter: true })
    : null;
  return {
    hit: clamp(hit, 5, 100), dmg, crit: clamp(crit, 0, 90),
    critDmg: Math.round(dmg * 1.6), reasons, counter, flanked,
    lethal: dmg >= defender.hp,
  };
}

// Resolve one strike. Returns a report the UI turns into animation + log.
export function resolveStrike(state, attacker, defender, rng, opts = {}) {
  const f = forecast(state, attacker, defender, opts);
  const roll = rng.range(1, 100);
  if (roll > f.hit) {
    return { hit: false, roll, forecast: f, damage: 0, crit: false, killed: false };
  }
  const crit = rng.chance(f.crit);
  const damage = crit ? f.critDmg : f.dmg;
  defender.hp = Math.max(0, defender.hp - damage);
  const killed = defender.hp <= 0;
  if (killed) defender.alive = false;
  if (!killed && attacker.cls === 'mage') defender.burning = Math.max(defender.burning, 2);
  if (!killed && opts.special === 'venom') defender.poisoned = Math.max(defender.poisoned, 2);
  if (!killed && opts.special === 'shield-slam' && rng.chance(65)) defender.stunned = true;
  return { hit: true, roll, forecast: f, damage, crit, killed };
}

export function healAmount(state, healer, target) {
  return Math.min(12, target.maxHp - target.hp);
}
