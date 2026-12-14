// state.js — one mutable game object G, built fresh by newGame().
// One job: hold the match (units, round, tide, turn order, log, effects).

import { MAP_ROWS, PLAYER_CREW, ENEMY_CREW, TIDES, BOARD } from './config.js';

export const G = {
  phase: 'play',            // 'play' | 'over'
  round: 1,
  tideIdx: 0,
  units: [],
  order: [],                // unit ids in initiative order for this round
  turnIdx: 0,
  activeId: null,
  hover: null,              // {x, y} tile under the mouse / keyboard cursor
  cursor: { x: 1, y: 4 },
  previewId: null,          // enemy (or ally) shown in the preview panel
  abilityArmed: false,      // next click uses the special instead of attacking
  busy: false,              // an animation or the enemy turn is resolving
  help: false,
  holdRounds: 0,            // lighthouse held at round ends, of HOLD_TO_WIN
  kills: 0, losses: 0, shots: 0, hits: 0,
  winner: null, winReason: '',
  banner: '', bannerUntil: 0,
  log: [],
  floaters: [],             // rising text: {x, y, text, color, born}
  projectiles: [],          // {x0,y0,x1,y1,born,dur,kind}
  shake: 0,
  startedAt: 0,
};

function makeUnit(def, side) {
  return {
    ...def, side,
    maxHp: def.hp, alive: true,
    moved: false, acted: false,
    rooted: 0, marked: 0, cd: 0,
    px: def.x, py: def.y,   // pixel-space position for smooth glides (tile units)
  };
}

export function newGame() {
  G.phase = 'play';
  G.round = 1;
  G.tideIdx = 0;
  G.units = [
    ...PLAYER_CREW.map((d) => makeUnit(d, 'player')),
    ...ENEMY_CREW.map((d) => makeUnit(d, 'enemy')),
  ];
  G.turnIdx = 0;
  G.hover = null;
  G.cursor = { x: 1, y: 4 };
  G.previewId = null;
  G.abilityArmed = false;
  G.busy = false;
  G.help = false;
  G.holdRounds = 0;
  G.kills = 0; G.losses = 0; G.shots = 0; G.hits = 0;
  G.winner = null; G.winReason = '';
  G.log = [];
  G.floaters = [];
  G.projectiles = [];
  G.shake = 0;
  G.startedAt = performance.now();
  buildOrder();
  G.activeId = G.order[0];
  log('Dusk on the strait. Light the lighthouse, or drive Jago off the reef.');
  banner('Round 1 — Low tide');
  return G;
}

// Initiative: fastest first; the militia wins ties so the player opens.
export function buildOrder() {
  G.order = G.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
}

export function unitById(id) { return G.units.find((u) => u.id === id) || null; }
export function activeUnit() { return unitById(G.activeId); }
export function unitAt(x, y) {
  return G.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function tide() { return TIDES[G.tideIdx]; }
export function nextTide() { return TIDES[(G.tideIdx + 1) % TIDES.length]; }
export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return MAP_ROWS[y][x];
}
export function living(side) { return G.units.filter((u) => u.alive && u.side === side); }

export function log(text) {
  G.log.push(text);
  if (G.log.length > 40) G.log.splice(0, G.log.length - 40);
}

export function banner(text) {
  G.banner = text;
  G.bannerUntil = performance.now() + 2400;
}

export function floater(tileX, tileY, text, color) {
  G.floaters.push({ x: tileX, y: tileY, text, color, born: performance.now() });
}

export function statusLine() {
  const a = activeUnit();
  return [
    `phase=${G.phase}`, `round=${G.round}`, `tide=${tide().name}`,
    `active=${a ? a.name + '/' + a.side : 'none'}`,
    `players=${living('player').length}`, `enemies=${living('enemy').length}`,
    `hold=${G.holdRounds}`, `kills=${G.kills}`,
    `preview=${G.previewId || 'none'}`, `winner=${G.winner || 'none'}`,
  ].join(' ');
}
