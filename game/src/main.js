// Ashen Banner — game state, turn flow, input and animation.
// Initiative order: every unit acts once per round, fastest first.
import { VIEW_W, VIEW_H, TILE, BOARD_X, BOARD_Y, CLASSES, PLAYER_ROSTER, tileCenter, inBoard, manhattan, clamp } from './config.js';
import { MAPS } from './maps.js';
import { makeRng, seedFromQuery } from './rng.js';
import { reachableTiles, attackTilesFrom, canHitFrom, unitAt, terrainAt } from './pathfinding.js';
import { forecast, resolveStrike, healAmount } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { Effects } from './effects.js';
import { sfx, startMusic, toggleMute } from './audio.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { attackRangeTiles, enemyThreatTiles } from './threat.js';
import { newCampaign, difficultyOf, boonsOnOffer, applyBoon, applyLevel, missionRating } from './campaign.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const rng = makeRng(seedFromQuery());

const state = {
  screen: 'title', mapIndex: 0, map: MAPS[0], grid: MAPS[0].grid,
  units: [], order: [], turnIndex: 0, round: 1, activeId: null,
  log: [], kills: 0, phaseLabel: '', banner: null, campaignDone: false,
  campaign: newCampaign(), rating: null, boonOffer: [],
};
const ui = {
  moveTiles: [], attackTiles: [], aoeTiles: [], healTiles: [],
  pathPreview: null, hoverTile: null, forecast: null, buttons: [],
  focusUnit: null, showHelp: false, hoverButton: null, effects: new Effects(),
  threatTiles: [], showThreat: true, rangeTiles: [], boonRects: [], difficultyRects: [],
};
let mode = 'idle'; // choose | target-special | anim | enemy
let reach = new Map();
let undoSnapshot = null;
let missionToken = 0;
let nextId = 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const active = () => state.units.find((u) => u.id === state.activeId) || null;
const alive = (side) => state.units.filter((u) => u.alive && u.side === side);

function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  const b = side === 'player' ? state.campaign.bonus : { hp: 0, atk: 0, def: 0, move: 0, hit: 0, crit: 0 };
  const diff = side === 'enemy' ? difficultyOf(state.campaign) : { enemyHp: 1, enemyAtk: 0 };
  const maxHp = Math.round((c.hp + b.hp) * diff.enemyHp);
  return {
    id: nextId++, cls, name, side, x, y,
    hp: maxHp, maxHp, move: c.move + b.move, speed: c.speed,
    atk: Math.max(1, c.atk + b.atk + diff.enemyAtk), def: c.def + b.def,
    minRange: c.minRange, maxRange: c.maxRange, hit: c.hit + b.hit, crit: c.crit + b.crit,
    alive: true, acted: false, moved: false, movedThisRound: false, tilesMoved: 0,
    burning: 0, poisoned: 0, stunned: false, guarding: false, specialCd: 0,
    animPos: null, flash: 0,
  };
}

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
  statusEl.textContent = line;
}

function startMission(index) {
  missionToken++;
  state.mapIndex = index;
  state.map = MAPS[index];
  state.grid = state.map.grid;
  state.round = 1; state.kills = 0; state.campaignDone = false; state.rating = null;
  if (index === 0 && state.screen !== 'battle') {
    // A fresh campaign keeps the chosen difficulty, resets the rest.
    const difficulty = state.campaign.difficulty;
    state.campaign = newCampaign();
    state.campaign.difficulty = difficulty;
  }
  state.log = [];
  nextId = 1;
  state.units = [
    ...PLAYER_ROSTER.map((p, i) => makeUnit(p.cls, p.name, 'player', state.map.playerSpawns[i][0], state.map.playerSpawns[i][1])),
    ...state.map.enemies.map((e) => makeUnit(e.cls, e.name, 'enemy', e.x, e.y)),
  ];
  state.screen = 'battle';
  state.banner = { title: state.map.name, body: state.map.intro, until: performance.now() / 1000 + 4.2 };
  log(state.map.objective);
  beginRound();
}

function beginRound() {
  // Defend objective resolves at the top of a new round.
  if (state.screen === 'battle' && state.map.objectiveType === 'defend' && state.round > 1) {
    let shrine = null;
    state.grid.forEach((row, yy) => { const xx = row.indexOf('S'); if (xx >= 0) shrine = { x: xx, y: yy }; });
    const occupier = shrine && state.units.find((u) => u.alive && u.side === 'enemy' && u.x === shrine.x && u.y === shrine.y);
    if (occupier) {
      state.screen = 'defeat'; state.phaseLabel = 'The shrine has fallen.';
      sfx.defeat(); log('A foe stands upon the shrine — the dawn is lost.');
      refreshOverlays(); return;
    }
    if (state.round > (state.map.defendRounds || 5)) {
      winMission('The sun is up and the shrine still stands!');
      refreshOverlays(); return;
    }
  }
  for (const u of state.units) { u.acted = false; u.movedThisRound = false; }
  // Dawn Aura: allies beside the cleric mend a little each round.
  const cleric = alive('player').find((u) => u.cls === 'cleric');
  if (cleric && state.round > 1) {
    for (const u of alive('player')) {
      if (u !== cleric && manhattan(u, cleric) === 1 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + 2);
        const c = tileCenter(u.x, u.y); ui.effects.text(c.px, c.py, '+2', '#9fe8a8', 17);
      }
    }
  }
  state.order = state.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  state.turnIndex = 0;
  log(`— Round ${state.round} —`);
  advanceTurn();
}

function winMission(reason) {
  state.screen = 'victory';
  state.campaignDone = state.mapIndex === MAPS.length - 1;
  state.rating = missionRating(state);
  state.campaign.stars[state.mapIndex] = state.rating.stars;
  state.campaign.xp += 100;
  state.boonOffer = state.campaignDone ? [] : boonsOnOffer(state.mapIndex);
  state.phaseLabel = 'Victory!';
  sfx.victory();
  log(reason);
  return true;
}

function checkEnd() {
  if (state.screen !== 'battle') return true;
  const type = state.map.objectiveType || 'rout';
  if (type === 'boss' && !state.units.some((u) => u.alive && u.cls === 'warlord')) {
    return winMission('Karg the Ashen falls — his guard breaks and flees!');
  }
  if (alive('enemy').length === 0) {
    return winMission('Victory! The field is yours.');
  }
  if (alive('player').length === 0) {
    state.screen = 'defeat';
    state.phaseLabel = 'Defeat.';
    sfx.defeat();
    log('Defeat. The banner still flies.');
    return true;
  }
  return false;
}

async function advanceTurn() {
  if (checkEnd()) { refreshOverlays(); return; }
  while (state.turnIndex < state.order.length) {
    const unit = state.units.find((u) => u.id === state.order[state.turnIndex]);
    if (unit && unit.alive && !unit.acted) {
      state.activeId = unit.id;
      ui.focusUnit = unit;
      await startUnitTurn(unit);
      return;
    }
    state.turnIndex++;
  }
  state.round++;
  beginRound();
}

async function startUnitTurn(unit) {
  const token = missionToken;
  unit.moved = false; unit.tilesMoved = 0; unit.guarding = false;
  if (unit.specialCd > 0) unit.specialCd--;
  // status ticks
  for (const [key, label, color] of [['burning', 'burning', '#f2994a'], ['poisoned', 'poison', '#9ccc65']]) {
    if (unit[key] > 0 && unit.alive) {
      unit[key]--;
      unit.hp = Math.max(0, unit.hp - 3);
      const c = tileCenter(unit.x, unit.y);
      ui.effects.text(c.px, c.py, '-3', color, 20);
      ui.effects.burst(c.px, c.py - 10, color, 10, 80);
      log(`${unit.name} suffers 3 ${label} damage.`);
      if (unit.hp <= 0) { killUnit(unit, null); }
    }
  }
  if (state.grid[unit.y][unit.x] === 'S' && unit.alive && unit.hp < unit.maxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + 4);
    const c = tileCenter(unit.x, unit.y);
    ui.effects.text(c.px, c.py, '+4 shrine', '#ffe9a8', 16);
    log(`The shrine mends ${unit.name} for 4.`);
  }
  if (!unit.alive) { unit.acted = true; state.turnIndex++; await sleep(420); if (token === missionToken) advanceTurn(); return; }
  if (unit.stunned) {
    unit.stunned = false; unit.acted = true;
    const c = tileCenter(unit.x, unit.y);
    ui.effects.text(c.px, c.py, 'STUNNED', '#b39ddb', 19);
    log(`${unit.name} is stunned and loses the turn!`);
    state.phaseLabel = `${unit.name} is stunned.`;
    refreshOverlays();
    await sleep(750);
    if (token === missionToken) { state.turnIndex++; advanceTurn(); }
    return;
  }
  if (unit.side === 'player') {
    mode = 'choose';
    undoSnapshot = null;
    state.phaseLabel = `${unit.name}'s turn — move, then act.`;
    sfx.turn();
    refreshOverlays();
  } else {
    mode = 'enemy';
    state.phaseLabel = `${unit.name} is acting…`;
    refreshOverlays();
    await sleep(520);
    if (token !== missionToken) return;
    await runEnemyTurn(unit, token);
  }
}

function endActiveTurn() {
  const unit = active();
  if (unit) unit.acted = true;
  mode = 'anim';
  ui.forecast = null; ui.pathPreview = null;
  refreshOverlays();
  state.turnIndex++;
  advanceTurn();
}

// ---------- overlays & buttons ----------
function specialTargets(unit) {
  if (unit.cls === 'cleric') return alive('player').filter((u) => manhattan(unit, u) <= 3 && u.hp < u.maxHp);
  if (unit.cls === 'mage' || unit.cls === 'hexer') return null; // tile-targeted
  if (unit.cls === 'lancer' || unit.cls === 'warlord') return alive('enemy').filter((u) => manhattan(unit, u) === 1);
  return alive('enemy').filter((u) => canHitFrom(state, unit, unit, u));
}

function refreshOverlays() {
  ui.moveTiles = []; ui.attackTiles = []; ui.aoeTiles = []; ui.healTiles = []; ui.buttons = [];
  ui.rangeTiles = [];
  ui.threatTiles = state.screen === 'battle' && ui.showThreat ? enemyThreatTiles(state) : [];
  const unit = active();
  if (state.screen !== 'battle' || !unit || unit.side !== 'player' || mode === 'anim' || mode === 'enemy') return;
  if (mode === 'choose') {
    if (!unit.moved) {
      reach = reachableTiles(state, unit);
      ui.moveTiles = [...reach.values()].filter((t) => !(t.x === unit.x && t.y === unit.y));
    }
    ui.attackTiles = alive('enemy').filter((e) => canHitFrom(state, unit, unit, e)).map((e) => ({ x: e.x, y: e.y }));
    ui.rangeTiles = attackRangeTiles(state, unit);
  } else if (mode === 'target-special') {
    if (unit.cls === 'mage') {
      ui.attackTiles = [];
      if (ui.hoverTile && manhattan(unit, ui.hoverTile) <= 2) {
        ui.aoeTiles = [ui.hoverTile, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: ui.hoverTile.x + dx, y: ui.hoverTile.y + dy })).filter((t) => inBoard(t.x, t.y))];
      }
    } else if (unit.cls === 'cleric') {
      ui.healTiles = (specialTargets(unit) || []).map((u) => ({ x: u.x, y: u.y }));
    } else {
      ui.attackTiles = (specialTargets(unit) || []).map((u) => ({ x: u.x, y: u.y }));
    }
  }
  buildButtons(unit);
}

function buildButtons(unit) {
  const defs = [];
  const foesInRange = alive('enemy').filter((e) => canHitFrom(state, unit, unit, e));
  if (mode === 'choose') {
    defs.push({ id: 'attack', label: `⚔ Attack${foesInRange.length ? '' : ' (no target)'}`, enabled: foesInRange.length > 0, hot: foesInRange.length > 0 });
    const cd = unit.specialCd > 0;
    defs.push({ id: 'special', label: `✦ ${CLASSES[unit.cls].special}${cd ? ` (${unit.specialCd})` : ''}`, enabled: !cd, hot: false });
    defs.push({ id: 'guard', label: '🛡 Guard', enabled: true });
    defs.push({ id: 'wait', label: '⏳ Wait', enabled: true });
    defs.push({ id: 'undo', label: '↩ Undo move', enabled: !!undoSnapshot });
    defs.push({ id: 'threat', label: `◈ Threat ${ui.showThreat ? 'ON' : 'off'} (X)`, enabled: true, hot: ui.showThreat });
    defs.push({ id: 'help', label: '？ Help (H)', enabled: true });
  } else if (mode === 'target-special') {
    defs.push({ id: 'cancel', label: '✕ Cancel special', enabled: true, hot: true });
    defs.push({ id: 'help', label: '？ Help (H)', enabled: true });
  }
  const rows = Math.ceil(defs.length / 2);
  ui.buttons = defs.map((d, i) => ({
    ...d,
    x: 850 + (i % 2) * 202, y: 642 - rows * 40 + Math.floor(i / 2) * 40, w: 192, h: 34,
  }));
}

// ---------- animation helpers ----------
async function animateMove(unit, path, token) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = tileCenter(path[i - 1].x, path[i - 1].y);
    const to = tileCenter(path[i].x, path[i].y);
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (token !== missionToken) return;
      unit.animPos = { px: from.px + (to.px - from.px) * (s / steps), py: from.py + (to.py - from.py) * (s / steps) - Math.sin((s / steps) * Math.PI) * 5 };
      await sleep(20);
    }
    unit.x = path[i].x; unit.y = path[i].y;
  }
  unit.animPos = null;
  unit.tilesMoved = path.length - 1;
  unit.moved = true; unit.movedThisRound = true;
}

function killUnit(unit, by) {
  unit.alive = false; unit.hp = 0;
  const c = tileCenter(unit.x, unit.y);
  ui.effects.burst(c.px, c.py - 12, unit.side === 'player' ? '#6eb4ff' : '#ff8a7a', 30, 170);
  ui.effects.text(c.px, c.py, 'FALLEN', unit.side === 'player' ? '#9fd0ff' : '#ffb0a0', 21);
  sfx.death();
  if (unit.side === 'enemy') { state.kills++; state.campaign.record.foesFallen++; }
  else state.campaign.record.heroesFallen++;
  log(by ? `${by.name} defeats ${unit.name}!` : `${unit.name} falls!`);
}

async function strikeVisual(attacker, defender, opts, token) {
  const a = tileCenter(attacker.x, attacker.y);
  const d = tileCenter(defender.x, defender.y);
  const ranged = manhattan(attacker, defender) > 1;
  if (ranged) {
    if (attacker.cls === 'archer') sfx.bow(); else sfx.magic();
    await new Promise((resolve) => {
      ui.effects.projectile(a, d, attacker.cls === 'archer' ? 'arrow' : 'ember', resolve);
      setTimeout(resolve, 700);
    });
  } else {
    sfx.sword();
    const dx = Math.sign(d.px - a.px) * 20, dy = Math.sign(d.py - a.py) * 12;
    attacker.animPos = { px: a.px + dx, py: a.py + dy };
    await sleep(150);
    attacker.animPos = null;
  }
  if (token !== missionToken) return null;
  const result = resolveStrike(state, attacker, defender, rng, opts);
  if (result.hit) {
    defender.flash = 0.32;
    ui.effects.shake = result.crit ? 9 : 5;
    ui.effects.burst(d.px, d.py - 14, result.crit ? '#ffd166' : '#ff8a7a', result.crit ? 26 : 16, 150);
    ui.effects.text(d.px, d.py, result.crit ? `CRIT ${result.damage}!` : `-${result.damage}`, result.crit ? '#ffd166' : '#fff', result.crit ? 27 : 23);
    if (result.crit) { sfx.crit(); if (attacker.side === 'player') state.campaign.record.crits++; } else sfx.hit();
    if (attacker.side === 'player') state.campaign.record.damageDealt += result.damage;
    else state.campaign.record.damageTaken += result.damage;
    log(`${attacker.name} hits ${defender.name} for ${result.damage}${result.crit ? ' (critical!)' : ''}.`);
    if (defender.burning > 0 && attacker.cls === 'mage') log(`${defender.name} is burning!`);
    if (result.killed) killUnit(defender, attacker);
  } else {
    ui.effects.text(d.px, d.py, 'MISS', '#cfd8dc', 21);
    sfx.miss();
    const why = result.forecast.reasons.find((r) => r.includes('cover')) || 'the blow goes wide';
    log(`${attacker.name} misses ${defender.name} (${result.roll} vs ${result.forecast.hit}% — ${why}).`);
  }
  await sleep(430);
  return result;
}

async function performAttack(attacker, defender, opts = {}) {
  const token = missionToken;
  mode = 'anim'; ui.forecast = null; refreshOverlays();
  const result = await strikeVisual(attacker, defender, opts, token);
  if (token !== missionToken) return;
  // counterattack
  if (result && defender.alive && !defender.stunned && !opts.noCounter
      && canHitFrom(state, defender, defender, attacker)) {
    log(`${defender.name} counterattacks!`);
    await strikeVisual(defender, attacker, { noCounter: true }, token);
    if (token !== missionToken) return;
  }
  if (!checkEnd()) endActiveTurn(); else refreshOverlays();
}

async function performNova(caster, tile) {
  const token = missionToken;
  mode = 'anim'; ui.forecast = null; refreshOverlays();
  caster.specialCd = 2;
  const c = tileCenter(tile.x, tile.y);
  const a = tileCenter(caster.x, caster.y);
  sfx.magic();
  await new Promise((resolve) => { ui.effects.projectile(a, c, 'ember', resolve); setTimeout(resolve, 700); });
  if (token !== missionToken) return;
  ui.effects.ring(c.px, c.py, '#f2994a');
  ui.effects.burst(c.px, c.py - 8, '#f2994a', 36, 210);
  ui.effects.shake = 10;
  sfx.hit();
  const victims = state.units.filter((u) => u.alive && u.side !== caster.side && manhattan(u, tile) <= 1);
  log(`${caster.name} unleashes Ember Nova${victims.length ? ` on ${victims.map((v) => v.name).join(', ')}` : ' — and hits nothing'}!`);
  for (const v of victims) {
    const dmg = Math.max(2, caster.atk - v.def);
    if (caster.side === 'player') state.campaign.record.damageDealt += dmg;
    else state.campaign.record.damageTaken += dmg;
    v.hp = Math.max(0, v.hp - dmg); v.flash = 0.32;
    if (v.hp > 0) v.burning = Math.max(v.burning, 2);
    const vc = tileCenter(v.x, v.y);
    ui.effects.text(vc.px, vc.py, `-${dmg}`, '#ffb26b', 23);
    if (v.hp <= 0) killUnit(v, caster);
  }
  await sleep(560);
  if (token !== missionToken) return;
  if (!checkEnd()) endActiveTurn(); else refreshOverlays();
}

async function performSweep(unit) {
  const token = missionToken;
  mode = 'anim'; ui.forecast = null; refreshOverlays();
  unit.specialCd = 2;
  const foes = alive(unit.side === 'player' ? 'enemy' : 'player').filter((u) => manhattan(unit, u) === 1);
  log(`${unit.name} sweeps the banner through ${foes.length} foe${foes.length === 1 ? '' : 's'}!`);
  for (const foe of foes) {
    if (token !== missionToken) return;
    await strikeVisual(unit, foe, { scale: 0.7, noCounter: true }, token);
  }
  if (!checkEnd()) endActiveTurn(); else refreshOverlays();
}

async function performHeal(healer, target) {
  const token = missionToken;
  mode = 'anim'; ui.forecast = null; refreshOverlays();
  healer.specialCd = 1;
  const amount = healAmount(state, healer, target);
  target.hp += amount; target.burning = 0; target.poisoned = 0;
  if (healer.side === 'player') state.campaign.record.healing += amount;
  const c = tileCenter(target.x, target.y);
  ui.effects.ring(c.px, c.py, '#9fe8a8');
  ui.effects.text(c.px, c.py, `+${amount}`, '#9fe8a8', 24);
  sfx.heal();
  log(`${healer.name} mends ${target.name} for ${amount} HP.`);
  await sleep(520);
  if (token !== missionToken) return;
  endActiveTurn();
}

async function runEnemyTurn(unit, token) {
  const plan = planEnemyTurn(state, unit);
  if (plan.path && plan.path.length > 1) {
    await animateMove(unit, plan.path, token);
    if (token !== missionToken) return;
    if (checkEnd()) return;
  }
  const target = plan.targetId ? state.units.find((u) => u.id === plan.targetId && u.alive) : null;
  if (plan.special === 'nova' && target) { await performNova(unit, { x: target.x, y: target.y }); return; }
  if (plan.special === 'sweep') { await performSweep(unit); return; }
  if (target && canHitFrom(state, unit, unit, target)) {
    const opts = unit.cls === 'stinger' ? { special: 'venom' } : unit.cls === 'brute' ? { special: 'shield-slam' } : {};
    await performAttack(unit, target, opts);
    return;
  }
  log(`${unit.name} advances${terrainAt(state, unit.x, unit.y).cover ? ' into cover' : ''}.`);
  await sleep(300);
  if (token === missionToken && !checkEnd()) endActiveTurn();
}

// ---------- input ----------
function updateForecast() {
  ui.forecast = null;
  const unit = active();
  if (!unit || unit.side !== 'player' || !ui.hoverTile) return;
  const target = unitAt(state, ui.hoverTile.x, ui.hoverTile.y);
  if (!target) return;
  ui.focusUnit = target.side === 'enemy' || mode === 'choose' ? target : unit;
  if (target.side === 'enemy' && (mode === 'choose' || (mode === 'target-special' && unit.cls !== 'mage' && unit.cls !== 'cleric'))
      && canHitFrom(state, unit, unit, target)) {
    const opts = mode === 'target-special' && unit.cls === 'archer' ? { pierce: true, special: 'piercing' }
      : mode === 'target-special' && unit.cls === 'knight' ? { special: 'shield-slam' } : {};
    ui.forecast = { ...forecast(state, unit, target, opts), attacker: unit, defender: target };
    ui.focusUnit = unit;
  }
}

async function handleTileClick(tile) {
  const unit = active();
  if (!unit || unit.side !== 'player' || mode === 'anim' || mode === 'enemy') return;
  const clicked = unitAt(state, tile.x, tile.y);
  if (mode === 'target-special') {
    if (unit.cls === 'mage' && manhattan(unit, tile) >= 1 && manhattan(unit, tile) <= 2) { performNova(unit, tile); return; }
    if (unit.cls === 'cleric' && clicked && clicked.side === 'player' && manhattan(unit, clicked) <= 3 && clicked.hp < clicked.maxHp) { performHeal(unit, clicked); return; }
    if (clicked && clicked.side === 'enemy' && canHitFrom(state, unit, unit, clicked)) {
      unit.specialCd = 2;
      const opts = unit.cls === 'archer' ? { pierce: true, special: 'piercing' } : { special: 'shield-slam' };
      performAttack(unit, clicked, opts);
      return;
    }
    mode = 'choose'; state.phaseLabel = `${unit.name}'s turn — move, then act.`; refreshOverlays(); updateForecast();
    return;
  }
  // choose mode
  if (clicked && clicked.side === 'enemy' && canHitFrom(state, unit, unit, clicked)) {
    performAttack(unit, clicked);
    return;
  }
  if (clicked && clicked.side === 'player') { ui.focusUnit = clicked; sfx.select(); return; }
  if (!unit.moved) {
    const dest = reach.get(tile.y * 11 + tile.x);
    if (dest && !(tile.x === unit.x && tile.y === unit.y)) {
      undoSnapshot = { x: unit.x, y: unit.y };
      mode = 'anim'; refreshOverlays();
      const token = missionToken;
      await animateMove(unit, dest.path, token);
      if (token !== missionToken) return;
      mode = 'choose';
      state.phaseLabel = `${unit.name} moved — attack, special, guard or wait.`;
      log(`${unit.name} moves to ${terrainAt(state, unit.x, unit.y).name}.`);
      refreshOverlays(); updateForecast();
      return;
    }
  }
}

function handleButton(id) {
  const unit = active();
  if (id === 'help') { ui.showHelp = !ui.showHelp; return; }
  if (id === 'threat') {
    ui.showThreat = !ui.showThreat;
    log(ui.showThreat ? 'Danger zone shown: purple tiles are where foes can strike next turn.' : 'Danger zone hidden.');
    refreshOverlays();
    return;
  }
  if (!unit || unit.side !== 'player' || mode === 'anim' || mode === 'enemy') return;
  sfx.select();
  if (id === 'attack') {
    const foes = alive('enemy').filter((e) => canHitFrom(state, unit, unit, e));
    if (foes.length === 1) performAttack(unit, foes[0]);
    else state.phaseLabel = 'Choose a foe in the red tiles to attack.';
  } else if (id === 'special') {
    if (unit.cls === 'lancer') {
      const foes = alive('enemy').filter((e) => manhattan(unit, e) === 1);
      if (foes.length) performSweep(unit);
      else state.phaseLabel = 'Banner Sweep needs an adjacent foe.';
    } else {
      mode = 'target-special';
      state.phaseLabel = unit.cls === 'mage' ? 'Choose a tile for Ember Nova (blast radius shown).'
        : unit.cls === 'cleric' ? 'Choose a wounded ally to Mend.'
          : `Choose a target for ${CLASSES[unit.cls].special}.`;
      refreshOverlays();
    }
  } else if (id === 'guard') {
    unit.guarding = true;
    log(`${unit.name} guards (−3 damage taken until next turn).`);
    endActiveTurn();
  } else if (id === 'wait') {
    log(`${unit.name} waits.`);
    endActiveTurn();
  } else if (id === 'undo' && undoSnapshot) {
    unit.x = undoSnapshot.x; unit.y = undoSnapshot.y;
    unit.moved = false; unit.tilesMoved = 0; undoSnapshot = null;
    state.phaseLabel = `${unit.name}'s turn — move, then act.`;
    refreshOverlays(); updateForecast();
  } else if (id === 'cancel') {
    mode = 'choose';
    state.phaseLabel = `${unit.name}'s turn — move, then act.`;
    refreshOverlays(); updateForecast();
  }
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (VIEW_W / rect.width),
    y: (evt.clientY - rect.top) * (VIEW_H / rect.height),
  };
}
function tileAtPos(pos) {
  const x = Math.floor((pos.x - BOARD_X) / TILE);
  const y = Math.floor((pos.y - BOARD_Y) / TILE);
  return inBoard(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (evt) => {
  const pos = canvasPos(evt);
  ui.hoverTile = tileAtPos(pos);
  ui.hoverButton = (ui.buttons.find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) || {}).id || null;
  canvas.style.cursor = ui.hoverButton ? 'pointer' : 'default';
  if (mode === 'target-special') refreshOverlays();
  updateForecast();
  if (ui.hoverTile && !unitAt(state, ui.hoverTile.x, ui.hoverTile.y)) {
    const unit = active();
    if (unit && unit.side === 'player' && !unit.moved && mode === 'choose') {
      const dest = reach.get(ui.hoverTile.y * 11 + ui.hoverTile.x);
      ui.pathPreview = dest ? dest.path : null;
    } else ui.pathPreview = null;
  } else ui.pathPreview = null;
});

function chooseBoon(index) {
  const boon = state.boonOffer[index];
  if (!boon || state.screen !== 'victory' || state.campaignDone) return;
  applyBoon(state.campaign, boon);
  applyLevel(state.campaign);
  sfx.heal();
  startMission(state.mapIndex + 1);
  log(`Boon chosen: ${boon.name}. Party level ${state.campaign.level}!`);
}

canvas.addEventListener('click', (evt) => {
  startMusic();
  if (ui.showHelp) { ui.showHelp = false; return; }
  const pos0 = canvasPos(evt);
  if (state.screen === 'title') {
    const diff = ui.difficultyRects.find((r) => pos0.x >= r.x && pos0.x <= r.x + r.w && pos0.y >= r.y && pos0.y <= r.y + r.h);
    if (diff) { state.campaign.difficulty = diff.id; sfx.select(); return; }
    startMission(0); return;
  }
  if (state.screen === 'victory') {
    if (state.campaignDone) { startMission(0); return; }
    const idx = ui.boonRects.findIndex((r) => pos0.x >= r.x && pos0.x <= r.x + r.w && pos0.y >= r.y && pos0.y <= r.y + r.h);
    if (idx >= 0) chooseBoon(idx);
    return;
  }
  if (state.screen === 'defeat') { startMission(state.mapIndex); return; }
  const pos = pos0;
  const button = ui.buttons.find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (button && button.enabled) { handleButton(button.id); return; }
  const tile = tileAtPos(pos);
  if (tile) handleTileClick(tile);
});

window.addEventListener('keydown', (evt) => {
  const key = evt.key.toLowerCase();
  if (key === 'h') { ui.showHelp = !ui.showHelp; return; }
  if (key === 'm') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (ui.showHelp && (key === 'escape' || key === 'enter')) { ui.showHelp = false; return; }
  if (state.screen === 'title' && ['1', '2', '3'].includes(key)) {
    state.campaign.difficulty = ['story', 'normal', 'hard'][Number(key) - 1];
    return;
  }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { startMusic(); startMission(0); return; }
  if (state.screen === 'victory' && !state.campaignDone && ['1', '2', '3'].includes(key)) {
    chooseBoon(Number(key) - 1); return;
  }
  if ((state.screen === 'victory' || state.screen === 'defeat') && key === 'enter') {
    if (state.screen === 'victory' && !state.campaignDone) { chooseBoon(0); return; }
    startMission(state.screen === 'defeat' ? state.mapIndex : 0);
    return;
  }
  if (key === 'x' && state.screen === 'battle') { handleButton('threat'); return; }
  if (state.screen !== 'battle') return;
  if (key === 'r') { startMission(state.mapIndex); return; }
  const unit = active();
  if (key === 'tab') {
    evt.preventDefault();
    const heroes = alive('player');
    const idx = heroes.indexOf(ui.focusUnit);
    ui.focusUnit = heroes[(idx + 1) % heroes.length];
    ui.hoverTile = { x: ui.focusUnit.x, y: ui.focusUnit.y };
    updateForecast();
    return;
  }
  if (!unit || unit.side !== 'player') return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[key]) {
    evt.preventDefault();
    const cur = ui.hoverTile || { x: unit.x, y: unit.y };
    ui.hoverTile = { x: clamp(cur.x + dirs[key][0], 0, 10), y: clamp(cur.y + dirs[key][1], 0, 7) };
    if (mode === 'target-special') refreshOverlays();
    updateForecast();
  } else if (key === 'enter' && ui.hoverTile) handleTileClick(ui.hoverTile);
  else if (key === ' ') { evt.preventDefault(); handleButton('wait'); }
  else if (key === 'g') handleButton('guard');
  else if (key === 'u') handleButton('undo');
  else if (key === 'escape' && mode === 'target-special') handleButton('cancel');
});

// ---------- boot & loop ----------
function boot() {
  // Title screen shows the hero roster on mission one's field.
  state.units = PLAYER_ROSTER.map((p, i) => makeUnit(p.cls, p.name, 'player', MAPS[0].playerSpawns[i][0], MAPS[0].playerSpawns[i][1]));
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) {
    stageShot(shot, { state, ui, startMission, refreshOverlays, updateForecast, setMode: (m) => { mode = m; }, log });
    missionToken++; // freeze the staged moment: no pending enemy turn may run
  }
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ui.effects.update(dt);
    for (const u of state.units) if (u.flash > 0) u.flash -= dt;
    draw(ctx, state, ui, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Exposed for automated play-testing (headless checks drive the real game).
window.__ashen = { state, ui, startMission, handleTileClick, handleButton, chooseBoon, get mode() { return mode; } };
boot();
