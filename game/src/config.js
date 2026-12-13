// Ashen Banner — shared constants: board geometry, terrain rules, unit classes.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const COLS = 11;
export const ROWS = 8;
export const TILE = 72;
export const BOARD_X = 24;
export const BOARD_Y = 92;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, def: 0, pass: true, blurb: 'Open ground. No cover.' },
  '=': { name: 'Old Road', cost: 1, cover: 0, def: 0, pass: true, blurb: 'Fast, exposed road.' },
  F: { name: 'Emberwood', cost: 2, cover: 18, def: 1, pass: true, blurb: 'Trees: -18% to be hit, +1 DEF. Costs 2 to enter.' },
  H: { name: 'High Ground', cost: 2, cover: 8, def: 1, pass: true, blurb: 'Hill: +10% hit, +1 ranged damage and range. Costs 2.' },
  '~': { name: 'River', cost: 99, cover: 0, def: 0, pass: false, blurb: 'Deep water. Impassable.' },
  B: { name: 'Stone Bridge', cost: 1, cover: 0, def: 0, pass: true, blurb: 'A narrow bridge over the river.' },
  '#': { name: 'Ruin Wall', cost: 99, cover: 0, def: 0, pass: false, blurb: 'Broken wall. Blocks movement and sight.' },
  S: { name: 'Sun Shrine', cost: 1, cover: 10, def: 1, pass: true, blurb: 'Shrine: heals 4 HP at the start of your turn.' },
};

export const CLASSES = {
  knight: {
    name: 'Knight', title: 'Oathbound Blade', hp: 38, move: 4, speed: 6, atk: 11, def: 4,
    minRange: 1, maxRange: 1, hit: 88, crit: 8, weapon: 'Oathblade',
    special: 'Shield Slam', specialBlurb: 'Heavy blow: +4 damage and a 65% chance to stun.',
    passive: 'Bulwark: adjacent allies take 2 less damage.',
    color: '#4f83cc', trim: '#d9e6f5', skin: '#e8b98d',
  },
  lancer: {
    name: 'Lancer', title: 'Ashen Rider', hp: 32, move: 6, speed: 9, atk: 10, def: 2,
    minRange: 1, maxRange: 1, hit: 86, crit: 14, weapon: 'Banner Lance',
    special: 'Banner Sweep', specialBlurb: 'Strike every adjacent enemy for 70% damage.',
    passive: 'Momentum: +1 damage per tile moved this turn (max +4).',
    color: '#c2543a', trim: '#f2c14e', skin: '#c98a5e',
  },
  archer: {
    name: 'Archer', title: 'Thornwatch Bow', hp: 25, move: 5, speed: 10, atk: 9, def: 1,
    minRange: 2, maxRange: 3, hit: 90, crit: 16, weapon: 'Thornbow',
    special: 'Piercing Shot', specialBlurb: 'A shot that ignores cover and forest defence.',
    passive: 'Deadeye: +15% hit against targets that have not moved.',
    color: '#4e9a51', trim: '#e7d8a8', skin: '#e8b98d',
  },
  mage: {
    name: 'Mage', title: 'Ember Adept', hp: 23, move: 4, speed: 7, atk: 12, def: 0,
    minRange: 1, maxRange: 2, hit: 84, crit: 10, weapon: 'Ember Staff',
    special: 'Ember Nova', specialBlurb: 'Blast a tile and its neighbours; sets survivors burning.',
    passive: 'Kindling: hits set the target burning for 3 damage a turn.',
    color: '#7d4fa3', trim: '#f2994a', skin: '#d9a06b',
  },
  cleric: {
    name: 'Cleric', title: 'Dawn Keeper', hp: 27, move: 4, speed: 8, atk: 8, def: 2,
    minRange: 1, maxRange: 2, hit: 88, crit: 5, weapon: 'Dawn Mace',
    special: 'Mend', specialBlurb: 'Restore 12 HP to an ally within 3 tiles and cleanse burning.',
    passive: 'Dawn Aura: allies beside her heal 2 HP each round.',
    color: '#d9b23c', trim: '#fff3cf', skin: '#8a5a3b',
  },
  brute: {
    name: 'Brute', title: 'Ruin Mauler', hp: 32, move: 4, speed: 5, atk: 10, def: 3,
    minRange: 1, maxRange: 1, hit: 82, crit: 10, weapon: 'Maul',
    special: 'Slam', specialBlurb: 'A crushing overhead blow.',
    passive: 'Thick Hide: shrugs off 1 damage from every hit.',
    color: '#6e5a4e', trim: '#b08968', skin: '#9c7a5c',
  },
  stinger: {
    name: 'Stinger', title: 'Veil Knife', hp: 19, move: 6, speed: 11, atk: 7, def: 1,
    minRange: 1, maxRange: 1, hit: 92, crit: 22, weapon: 'Veil Knives',
    special: 'Venom', specialBlurb: 'Poisons the target for 3 damage a turn.',
    passive: 'Backstab: +5 damage when striking a flanked target.',
    color: '#3c4a5a', trim: '#7fd1c0', skin: '#c9a37e',
  },
  hexer: {
    name: 'Hexer', title: 'Cinder Cultist', hp: 20, move: 4, speed: 8, atk: 9, def: 0,
    minRange: 1, maxRange: 2, hit: 85, crit: 8, weapon: 'Hex Rod',
    special: 'Cinder Hex', specialBlurb: 'Burns a cluster of enemies.',
    passive: 'Ember Pact: burning enemies near her take +2 damage.',
    color: '#93355c', trim: '#f2a65a', skin: '#b98a68',
  },
  skitter: {
    name: 'Skitter', title: 'Hollow Beast', hp: 18, move: 7, speed: 12, atk: 7, def: 0,
    minRange: 1, maxRange: 1, hit: 90, crit: 12, weapon: 'Fangs',
    special: 'Pounce', specialBlurb: 'Leaps in with a savage bite.',
    passive: 'Skittering: ignores forest movement cost.',
    color: '#54683f', trim: '#cfe08a', skin: '#7a8c5a',
  },
  warlord: {
    name: 'Warlord', title: 'The Ashen Tyrant', hp: 48, move: 4, speed: 7, atk: 12, def: 4,
    minRange: 1, maxRange: 1, hit: 88, crit: 14, weapon: 'Tyrant Axe',
    special: 'Tyrant Sweep', specialBlurb: 'Sweeps every adjacent foe.',
    passive: 'Dread Banner: nearby enemies lose 10% hit chance.',
    color: '#8c2f39', trim: '#e8c15a', skin: '#a9744f',
  },
};

export const PLAYER_ROSTER = [
  { cls: 'knight', name: 'Ser Branna' },
  { cls: 'lancer', name: 'Corin Vale' },
  { cls: 'archer', name: 'Wren Thorn' },
  { cls: 'mage', name: 'Ilya Ember' },
  { cls: 'cleric', name: 'Sister Dawn' },
];

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}
export function inBoard(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
