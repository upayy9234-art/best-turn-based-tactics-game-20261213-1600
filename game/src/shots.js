import { tileCenter } from './config.js';
import { boonsOnOffer } from './campaign.js';

// Screenshot staging (?shot=cover|nova|boss|victory&seed=1): puts the real
// game into a mid-battle moment so screenshots show actual play — grid,
// range overlays, turn order, forecast — never a mock-up.
function place(state, name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  u.movedThisRound = true;
  return u;
}
function setActive(state, unit, actedNames) {
  state.order = state.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  for (const u of state.units) u.acted = actedNames.includes(u.name);
  unit.acted = false; unit.moved = false; unit.tilesMoved = 0;
  state.activeId = unit.id;
  state.turnIndex = state.order.indexOf(unit.id);
  state.banner = null;
}

export function stageShot(shot, api) {
  const { state, ui, startMission, refreshOverlays, updateForecast, setMode } = api;
  if (shot === 'cover') {
    startMission(0);
    state.round = 3;
    place(state, 'Ser Branna', 5, 4, 26);
    place(state, 'Corin Vale', 6, 5, 21);
    const archer = place(state, 'Wren Thorn', 4, 1, 22);
    place(state, 'Ilya Ember', 3, 4, 15);
    place(state, 'Sister Dawn', 4, 5, 17);
    place(state, 'Maulhand', 7, 4, 19).burning = 2;
    place(state, 'Veil', 6, 2, 15);
    place(state, 'Cinder Mae', 8, 5, 21);
    place(state, 'Hollowfang', 6, 6, 11);
    place(state, 'Ogrell', 9, 4, 30);
    place(state, 'Pale Knife', 9, 2, 20);
    state.kills = 0;
    state.log = [
      'Ilya Ember hits Maulhand for 8. Maulhand is burning!',
      'Hollowfang misses Corin Vale (71 vs 64% — Emberwood cover -18% hit).',
      'Sister Dawn mends Ser Branna for 12 HP.',
      'Intent badges: Veil means to strike Wren — shoot first.',
      "Wren Thorn's turn — high ground extends her bow to range 4.",
    ];
    setActive(state, archer, ['Hollowfang', 'Veil', 'Pale Knife']);
    state.phaseLabel = "Wren Thorn's turn — move, then act.";
    setMode('choose');
    ui.hoverTile = { x: 6, y: 2 };
    ui.focusUnit = archer;
    ui.showThreat = true;
    refreshOverlays(); updateForecast();
    ui.pathPreview = [{ x: 4, y: 1 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 5, y: 3 }];
  } else if (shot === 'nova') {
    startMission(1);
    state.round = 2;
    place(state, 'Ser Branna', 4, 5, 29);
    place(state, 'Corin Vale', 6, 5, 24);
    place(state, 'Wren Thorn', 3, 6, 18);
    const mage = place(state, 'Ilya Ember', 5, 4, 20);
    place(state, 'Sister Dawn', 5, 6, 24);
    place(state, 'Maulhand', 5, 3, 24);
    place(state, 'Veil', 4, 3, 13);
    place(state, 'Cinder Mae', 6, 3, 16);
    place(state, 'Thorn Sister', 8, 3, 20);
    place(state, 'Ash Brother', 9, 5, 21);
    place(state, 'Hollowfang', 1, 5, 18);
    place(state, 'Gloam', 9, 1, 12);
    state.log = [
      'The cult closes in through the Emberwood.',
      'Corin Vale hits Veil for 9 (Momentum +3 damage).',
      'Ilya Ember gathers the emberlight — Ember Nova ready.',
    ];
    setActive(state, mage, ['Hollowfang', 'Gloam', 'Veil', 'Thorn Sister', 'Wren Thorn', 'Corin Vale']);
    state.phaseLabel = 'Choose a tile for Ember Nova (blast radius shown).';
    setMode('target-special');
    ui.hoverTile = { x: 5, y: 3 };
    ui.focusUnit = mage;
    ui.showThreat = false;
    refreshOverlays(); updateForecast();
    const blast = tileCenter(5, 3);
    ui.effects.ring(blast.px, blast.py, '#f2994a');
    ui.effects.burst(blast.px, blast.py - 8, '#f2994a', 42, 220);
    ui.effects.burst(blast.px, blast.py - 8, '#ffd166', 24, 150);
    for (const [name, dmg, lift] of [['Maulhand', 9, 26], ['Veil', 11, 0], ['Cinder Mae', 12, 14]]) {
      const v = state.units.find((u) => u.name === name);
      const vc = tileCenter(v.x, v.y);
      v.flash = 0.3;
      ui.effects.text(vc.px, vc.py - lift, `-${dmg}`, '#ffb26b', 24);
    }
    ui.focusUnit = mage;
  } else if (shot === 'boss') {
    startMission(2);
    state.round = 5;
    const knight = place(state, 'Ser Branna', 4, 3, 24);
    place(state, 'Corin Vale', 6, 3, 19);
    place(state, 'Wren Thorn', 1, 3, 16);
    place(state, 'Ilya Ember', 8, 4, 14);
    place(state, 'Sister Dawn', 5, 4, 20);
    const warlord = place(state, 'Karg the Ashen', 5, 3, 19);
    warlord.enraged = true; warlord.atk += 2; // second phase, as checkEnrage leaves him
    place(state, 'Ogrell', 3, 2, 22);
    place(state, 'Maulhand', 7, 2, 27);
    place(state, 'Cinder Mae', 3, 1, 12);
    place(state, 'Ash Brother', 7, 1, 21);
    place(state, 'Pale Knife', 2, 4, 9);
    place(state, 'Veil', 8, 4, 20);
    // Veil shares Ilya's tile in the list above; move the knife aside.
    place(state, 'Veil', 8, 5, 20);
    state.kills = 0;
    state.log = [
      'Wren Thorn hits Cinder Mae for 9 from the high ground.',
      'Karg the Ashen ENRAGES — +2 ATK!',
      'Ser Branna and Corin Vale flank the Tyrant — support strike ready.',
    ];
    setActive(state, knight, ['Pale Knife', 'Veil', 'Wren Thorn', 'Corin Vale']);
    state.phaseLabel = "Ser Branna's turn — the Tyrant is flanked.";
    setMode('choose');
    ui.hoverTile = { x: 5, y: 3 };
    ui.focusUnit = knight;
    ui.showThreat = true;
    refreshOverlays(); updateForecast();
  } else if (shot === 'victory') {
    startMission(2);
    state.round = 6;
    state.kills = 7;
    const hero = place(state, 'Ser Branna', 4, 3, 18);
    place(state, 'Corin Vale', 6, 3, 12);
    place(state, 'Wren Thorn', 3, 3, 16);
    place(state, 'Ilya Ember', 7, 3, 9);
    place(state, 'Sister Dawn', 5, 3, 20);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.log = ['Ilya Ember hits Karg the Ashen for 11.', 'Ilya Ember defeats Karg the Ashen!', 'Victory! The field is yours.'];
    state.screen = 'victory';
    state.campaignDone = false;
    state.rating = { stars: 3, heroesStanding: 5 };
    state.campaign.level = 3;
    state.campaign.stars = [3, 2, 3];
    state.campaign.boons = ['banner', 'eye'];
    state.campaign.record = { damageDealt: 214, damageTaken: 96, healing: 48, crits: 7, foesFallen: 18, heroesFallen: 0 };
    state.boonOffer = boonsOnOffer(2);
    state.banner = null;
    state.phaseLabel = 'Victory!';
    ui.focusUnit = hero;
    setMode('idle');
    refreshOverlays();
  }
}
