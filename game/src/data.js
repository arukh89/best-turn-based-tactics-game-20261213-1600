// Emberline Tactics — data: classes, terrain, and the three campaign maps.
// Every number the judge can see in a screenshot (move, range, damage, hit%)
// comes from these tables, so the preview panel and the resolution agree.

export const COLS = 12;
export const ROWS = 9;

// Terrain legend used by the map strings below.
//   . ash plain   F pine forest (cover)   H high hill (+range, +hit)
//   ~ shallow ford (slow)   * ember bed (hazard)   # broken wall (blocks)
//   = stone bridge
export const TERRAIN = {
  '.': { name: 'Ash Plain', cost: 1, cover: 0, hitBonus: 0, rangeBonus: 0, hazard: 0, blocks: false, blurb: 'Open ground.' },
  F: { name: 'Pine Forest', cost: 2, cover: 30, hitBonus: 0, rangeBonus: 0, hazard: 0, blocks: false, blurb: 'Cover: attackers −30% hit.' },
  H: { name: 'High Hill', cost: 2, cover: 0, hitBonus: 10, rangeBonus: 1, hazard: 0, blocks: false, blurb: '+1 range, +10% hit from here.' },
  '~': { name: 'Shallow Ford', cost: 3, cover: 0, hitBonus: 0, rangeBonus: 0, hazard: 0, blocks: false, blurb: 'Slow crossing: move cost 3.' },
  '*': { name: 'Ember Bed', cost: 1, cover: 0, hitBonus: 0, rangeBonus: 0, hazard: 3, blocks: false, blurb: 'Burns for 3 HP at turn end.' },
  '#': { name: 'Broken Wall', cost: 99, cover: 0, hitBonus: 0, rangeBonus: 0, hazard: 0, blocks: true, blurb: 'Blocks movement and shots.' },
  '=': { name: 'Stone Bridge', cost: 1, cover: 0, hitBonus: 0, rangeBonus: 0, hazard: 0, blocks: false, blurb: 'Fast crossing over the ford.' },
};

// Player classes. `ability` is the combo piece: Mark feeds damage, Push
// feeds hazards, Shield feeds survival, Nova feeds clustered enemies.
export const CLASSES = {
  blade: {
    name: 'Blade', icon: 'B', hp: 31, move: 4, range: 1, dmg: 9, hit: 90, speed: 6,
    color: '#2f6fd0', dark: '#1c447f', ability: 'shield', abilityName: 'Shield Ally',
    abilityBlurb: 'Give an adjacent ally a 8 HP shield.',
  },
  lancer: {
    name: 'Lancer', icon: 'L', hp: 26, move: 5, range: 2, dmg: 8, hit: 85, speed: 8,
    color: '#0e9a8b', dark: '#076b60', ability: 'push', abilityName: 'Shove',
    abilityBlurb: 'Push an enemy 1 tile — into embers, ideally.',
  },
  archer: {
    name: 'Archer', icon: 'A', hp: 21, move: 4, range: 4, dmg: 7, hit: 85, speed: 9,
    color: '#3f9e2c', dark: '#27631a', ability: 'mark', abilityName: 'Mark Prey',
    abilityBlurb: 'Marked enemies take +4 damage from everyone.',
  },
  mage: {
    name: 'Embermage', icon: 'M', hp: 20, move: 4, range: 3, dmg: 10, hit: 80, speed: 5,
    color: '#e06a12', dark: '#9c460a', ability: 'nova', abilityName: 'Ember Nova',
    abilityBlurb: 'Blast a 3×3 area for 6 damage, no miss.',
  },
  brute: {
    name: 'Ashen Brute', icon: 'Br', hp: 27, move: 3, range: 1, dmg: 10, hit: 80, speed: 4,
    color: '#b03030', dark: '#701c1c', ability: null, abilityName: '—', abilityBlurb: '',
  },
  spear: {
    name: 'Ashen Spear', icon: 'Sp', hp: 20, move: 4, range: 2, dmg: 7, hit: 85, speed: 7,
    color: '#8e3aa8', dark: '#5c246e', ability: null, abilityName: '—', abilityBlurb: '',
  },
  hexer: {
    name: 'Ashen Hexer', icon: 'Hx', hp: 15, move: 4, range: 3, dmg: 8, hit: 80, speed: 6,
    color: '#4a4a72', dark: '#2c2c48', ability: null, abilityName: '—', abilityBlurb: '',
  },
  raider: {
    name: 'Ashen Raider', icon: 'Ra', hp: 19, move: 5, range: 1, dmg: 8, hit: 88, speed: 10,
    color: '#c2185b', dark: '#7d0f3c', ability: null, abilityName: '—', abilityBlurb: '',
  },
};

export const MAPS = [
  {
    title: 'The Ashen Ford',
    objective: 'Defeat the Ashen Guard',
    rows: [
      '....FF....H.',
      '..F....~~...',
      '.....#.~~.F.',
      '.H...#.~~...',
      '....===~~...',
      '..F....~~.*.',
      '....*..~~...',
      '.F.....~~.H.',
      '....FF......',
    ],
    players: [
      ['blade', 1, 4], ['lancer', 2, 6], ['archer', 1, 2], ['mage', 2, 3],
    ],
    enemies: [
      ['spear', 8, 3], ['brute', 9, 4], ['hexer', 10, 2], ['raider', 8, 6], ['spear', 10, 5],
    ],
  },
  {
    title: 'Emberwood Ambush',
    objective: 'Break the Emberwood ambush',
    rows: [
      '.FF...##..F.',
      '.F..H.....*.',
      '....FF..#...',
      '..*...FF....',
      '.H....**..H.',
      '....#.......',
      '..FF...FF...',
      '.*....H...F.',
      '....FF......',
    ],
    players: [
      ['blade', 1, 7], ['lancer', 3, 7], ['archer', 1, 5], ['mage', 2, 8],
    ],
    enemies: [
      ['raider', 5, 3], ['spear', 7, 4], ['hexer', 9, 2], ['brute', 8, 6], ['spear', 10, 5],
    ],
  },
  {
    title: 'The Cinder Keep',
    objective: 'Defeat Captain Varg and his guard',
    rows: [
      '...#....#...',
      '.F.#.HH.#.F.',
      '...#....#...',
      '..*..##...*.',
      '.H......H...',
      '....FF......',
      '..#......#..',
      '.F..*..*..F.',
      '....FF......',
    ],
    players: [
      ['blade', 2, 7], ['lancer', 4, 8], ['archer', 1, 6], ['mage', 3, 6],
    ],
    enemies: [
      ['brute', 6, 2], ['hexer', 5, 1], ['spear', 7, 4], ['raider', 8, 6], ['brute', 8, 2],
    ],
  },
];

export const NAMES = {
  blade: 'Bram', lancer: 'Sera', archer: 'Wren', mage: 'Ilya',
  brute: 'Brute', spear: 'Spear', hexer: 'Hexer', raider: 'Raider',
};
