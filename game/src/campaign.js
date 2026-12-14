// Campaign layer between battles: difficulty, hero levels, boons chosen
// after each victory, mission star ratings and the running war record.

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', blurb: 'Foes are frailer. Learn the ropes.', enemyHp: 0.85, enemyAtk: -1 },
  { id: 'normal', name: 'Normal', blurb: 'The campaign as the bards tell it.', enemyHp: 1, enemyAtk: 0 },
  { id: 'hard', name: 'Hard', blurb: 'Tougher, harder-hitting foes. Bragging rights.', enemyHp: 1.18, enemyAtk: 1 },
];

// One boon is chosen after every won mission; it applies to the whole party
// for the rest of the campaign, so runs diverge.
export const BOONS = [
  { id: 'banner', name: 'Banner of Dawn', icon: '☀', blurb: 'Every hero: +6 max HP and heal fully.', bonus: { hp: 6 } },
  { id: 'whetstone', name: 'Ember Whetstone', icon: '⚔', blurb: 'Every hero: +1 ATK, +5% crit.', bonus: { atk: 1, crit: 5 } },
  { id: 'boots', name: 'Windrunner Boots', icon: '➤', blurb: 'Every hero: +1 MOVE.', bonus: { move: 1 } },
  { id: 'eye', name: 'Thornwatch Eye', icon: '◎', blurb: 'Every hero: +8% hit chance.', bonus: { hit: 8 } },
  { id: 'aegis', name: 'Shrine Aegis', icon: '⛨', blurb: 'Every hero: +1 DEF.', bonus: { def: 1 } },
  { id: 'heart', name: 'Second Heart', icon: '♥', blurb: 'Every hero: +4 max HP, +4% hit.', bonus: { hp: 4, hit: 4 } },
  { id: 'phoenix', name: 'Phoenix Feather', icon: '🪶', blurb: 'Each hero rises once per mission at half HP instead of falling.', bonus: {} },
  { id: 'wind', name: 'Second Wind', icon: '✚', blurb: 'Potions heal 14 HP instead of 8. Every hero: +2 max HP.', bonus: { hp: 2 } },
];

export function newCampaign() {
  return {
    difficulty: 'normal', level: 1, xp: 0, boons: [], stars: [],
    bonus: { hp: 0, atk: 0, def: 0, move: 0, hit: 0, crit: 0 },
    record: { damageDealt: 0, damageTaken: 0, healing: 0, crits: 0, foesFallen: 0, heroesFallen: 0 },
  };
}

export function difficultyOf(campaign) {
  return DIFFICULTIES.find((d) => d.id === campaign.difficulty) || DIFFICULTIES[1];
}

// Three boons on offer, rotating by mission so the choice is never stale.
export function boonsOnOffer(missionIndex) {
  return [0, 1, 2].map((i) => BOONS[(missionIndex * 2 + i * 2) % BOONS.length]);
}

export function applyBoon(campaign, boon) {
  campaign.boons.push(boon.id);
  for (const [key, value] of Object.entries(boon.bonus)) campaign.bonus[key] += value;
}

// Heroes level up after each mission: +2 max HP, +1 ATK every other level.
export function applyLevel(campaign) {
  campaign.level += 1;
  campaign.xp = 0;
  campaign.bonus.hp += 2;
  if (campaign.level % 2 === 1) campaign.bonus.atk += 1;
}

// 1 star for winning, +1 for keeping every hero standing, +1 for speed.
export function missionRating(state) {
  const heroesStanding = state.units.filter((u) => u.alive && u.side === 'player').length;
  let stars = 1;
  if (heroesStanding === 5) stars += 1;
  if (state.round <= (state.map.parRounds || 6)) stars += 1;
  return { stars, heroesStanding };
}
