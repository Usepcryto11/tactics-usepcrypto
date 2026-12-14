// config.js — the strait, its terrain, the tide table and both crews.
// One job: every number and name the rest of the game reads, in one place.

export const VIEW = { w: 1280, h: 800 };
export const BOARD = { x: 22, y: 104, tile: 64, cols: 12, rows: 9 };
export const SIDE = { x: 812, w: 446 };
export const MAX_ROUNDS = 12;
export const HOLD_TO_WIN = 3;

// The reef map. . sand  ~ shallows  M mangrove  R reef rock  L lighthouse
export const MAP_ROWS = [
  '..M...~~..M.',
  '....R.~~....',
  '.M....~~.R..',
  '...~~.M...M.',
  '..R.~~L~~.R.',
  '...~~.M...M.',
  '.M....~~.R..',
  '....R.~~....',
  '..M...~~..M.',
];

export const TERRAIN = {
  '.': { name: 'Wet sand', move: 1, cover: 0, high: false, blocksShot: false,
         note: 'Open ground. No cover, easy footing.' },
  '~': { name: 'Shallows', move: 1, cover: 0, high: false, blocksShot: false,
         note: 'Tidal flat. Costly as the tide rises, deep water at high tide.' },
  'M': { name: 'Mangrove', move: 2, cover: 25, high: false, blocksShot: true,
         note: 'Roots and leaves: -25% to be hit, blocks ranged shots through it.' },
  'R': { name: 'Reef rock', move: 2, cover: 10, high: true, blocksShot: false,
         note: 'High ground: +10% hit, +1 damage, -10% to be hit.' },
  'L': { name: 'Lighthouse', move: 1, cover: 15, high: true, blocksShot: false,
         note: 'Hold it at the end of 3 rounds to light the strait and win.' },
};

// Tide cycle, one step per round. shallowCost Infinity = deep water.
export const TIDES = [
  { name: 'Low tide', shallowCost: 1, icon: '▁',
    note: 'The flats are bare. Shallows cost 1 to cross.' },
  { name: 'Rising tide', shallowCost: 2, icon: '▃',
    note: 'Water creeps in. Shallows cost 2 to cross.' },
  { name: 'High tide', shallowCost: Infinity, icon: '▆',
    note: 'The channel is deep. Shallows cannot be entered.' },
  { name: 'Falling tide', shallowCost: 2, icon: '▃',
    note: 'The water drains. Shallows cost 2 to cross.' },
];

// Player crew: the lantern-boat militia. ability = the E-key special.
export const PLAYER_CREW = [
  { id: 'damar', name: 'Damar', cls: 'Kite Archer', x: 0, y: 3, hp: 14, move: 4,
    rangeMin: 2, rangeMax: 4, dmg: 7, hit: 78, speed: 9, glyph: 'kite',
    ability: { name: 'Flare Mark', kind: 'mark', cd: 2,
               note: 'Mark an enemy: +15% hit and +2 damage taken, 2 rounds.' } },
  { id: 'bimo', name: 'Bimo', cls: 'Net Thrower', x: 1, y: 2, hp: 16, move: 4,
    rangeMin: 2, rangeMax: 3, dmg: 4, hit: 82, speed: 8, glyph: 'net',
    ability: { name: 'Root Net', kind: 'root', cd: 2,
               note: 'Tangle an enemy in range: it cannot move next turn.' } },
  { id: 'sari', name: 'Sari', cls: 'Spear Fisher', x: 1, y: 4, hp: 20, move: 4,
    rangeMin: 1, rangeMax: 1, dmg: 8, hit: 86, speed: 7, glyph: 'spear',
    ability: { name: 'Spear Sweep', kind: 'sweep', cd: 3,
               note: 'Strike every adjacent enemy for 5 damage, 80% hit.' } },
  { id: 'rara', name: 'Rara', cls: 'Tidecaller', x: 1, y: 6, hp: 15, move: 4,
    rangeMin: 1, rangeMax: 3, dmg: 5, hit: 82, speed: 6, glyph: 'tide',
    ability: { name: 'Tidal Shove', kind: 'shove', cd: 2,
               note: 'Push an enemy 2 tiles away. Deep water or rock hurts.' } },
  { id: 'laras', name: 'Laras', cls: 'Lantern Keeper', x: 0, y: 5, hp: 16, move: 4,
    rangeMin: 1, rangeMax: 3, dmg: 4, hit: 84, speed: 5, glyph: 'lantern',
    ability: { name: 'Mend Lantern', kind: 'heal', cd: 2,
               note: 'Heal an ally in range for 7 HP.' } },
];

// Enemy crew: Captain Jago's smugglers, holding the far reef.
export const ENEMY_CREW = [
  { id: 'kris', name: 'Kris', cls: 'Cutlass', x: 9, y: 3, hp: 18, move: 4,
    rangeMin: 1, rangeMax: 1, dmg: 8, hit: 84, speed: 8, glyph: 'cutlass' },
  { id: 'jago', name: 'Capt. Jago', cls: 'Smuggler Captain', x: 10, y: 4, hp: 22, move: 4,
    rangeMin: 1, rangeMax: 1, dmg: 9, hit: 85, speed: 7, glyph: 'captain' },
  { id: 'paku', name: 'Paku', cls: 'Harpooner', x: 10, y: 2, hp: 15, move: 4,
    rangeMin: 2, rangeMax: 3, dmg: 6, hit: 80, speed: 6, glyph: 'harpoon' },
  { id: 'sinta', name: 'Sinta', cls: 'Lookout', x: 11, y: 6, hp: 14, move: 4,
    rangeMin: 2, rangeMax: 4, dmg: 6, hit: 79, speed: 6, glyph: 'lookout' },
  { id: 'bara', name: 'Bara', cls: 'Cutlass', x: 9, y: 5, hp: 18, move: 4,
    rangeMin: 1, rangeMax: 1, dmg: 8, hit: 84, speed: 5, glyph: 'cutlass' },
  { id: 'obor', name: 'Obor', cls: 'Powderhand', x: 10, y: 6, hp: 16, move: 4,
    rangeMin: 1, rangeMax: 2, dmg: 7, hit: 78, speed: 5, glyph: 'powder' },
];

export const COLORS = {
  ink: '#241a3d', paper: '#f4ead2', gold: '#f4c46a', teal: '#2ec4b6',
  player: '#1f8a80', playerDark: '#0f5a54', enemy: '#c8433c', enemyDark: '#7e2723',
  moveFill: 'rgba(46,196,182,0.34)', moveEdge: 'rgba(120,240,225,0.9)',
  rangeEdge: 'rgba(255,92,72,0.95)', rangeFill: 'rgba(255,92,72,0.13)',
  panel: 'rgba(24,17,48,0.88)', panelEdge: 'rgba(244,196,106,0.45)',
};
