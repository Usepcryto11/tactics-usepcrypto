// shots.js — deterministic mid-match staging for screenshots and tests.
// One job: put the real game into honest, reachable states (?shot=name).
// Nothing here draws; every pixel still comes from the game's renderer.

import { G, unitById, buildOrder, log } from './state.js';

function place(id, x, y, hp) {
  const u = unitById(id);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.alive = u.hp > 0;
  return u;
}

function setActive(id, actedIds = []) {
  buildOrder();
  for (const u of G.units) {
    u.acted = actedIds.includes(u.id);
    u.moved = u.acted;
  }
  const active = unitById(id);
  active.acted = false;
  active.moved = false;
  G.turnIdx = G.order.indexOf(id);
  G.activeId = id;
  G.cursor = { x: active.x, y: active.y };
  G.hover = { x: active.x, y: active.y };
  G.banner = '';
  G.bannerUntil = 0;
  G.busy = false;
}

// Cover: round 2, rising tide, Sari selected with move + weapon overlays
// and a live attack preview against Kris in the shallows.
function coverShot() {
  G.round = 2; G.tideIdx = 1; G.holdRounds = 0;
  place('damar', 2, 3, 14); place('bimo', 3, 2, 13); place('sari', 4, 4, 17);
  place('rara', 3, 6, 15); place('laras', 2, 5, 16);
  place('kris', 5, 4, 12); place('jago', 8, 4, 22); place('paku', 8, 2, 15);
  place('sinta', 9, 6, 14); place('bara', 8, 5, 18); place('obor', 9, 5, 16);
  setActive('sari', ['damar', 'bimo']);
  G.previewId = 'kris';
  G.hover = { x: 5, y: 4 };
  log('Bimo nets the shallows — Kris is wading and exposed.');
  log('Sari can strike Kris, or push for the lighthouse.');
}

// Preview: round 3 at high tide — the channel is deep, Damar lines up a
// shot into mangrove cover and the preview names every modifier.
function previewShot() {
  G.round = 3; G.tideIdx = 2; G.holdRounds = 1;
  place('damar', 4, 2, 11); place('bimo', 3, 2, 13); place('sari', 4, 6, 14);
  place('rara', 2, 6, 12); place('laras', 6, 4, 13);
  place('kris', 6, 3, 9); place('jago', 8, 4, 18); place('paku', 9, 2, 10);
  place('sinta', 10, 6, 14); place('bara', 8, 5, 15); place('obor', 9, 6, 7);
  unitById('bara').rooted = 1;
  unitById('jago').marked = 1;
  setActive('damar', []);
  G.previewId = 'kris';
  G.hover = { x: 6, y: 3 };
  log('High tide: the channel is deep — only the lighthouse bridge crosses.');
  log('Laras holds the light. Damar shoots into the mangrove.');
}

// Enemy turn: Jago acts at high tide while the militia holds the light;
// a missed shot explains itself in floating text.
function enemyShot() {
  G.round = 4; G.tideIdx = 2; G.holdRounds = 2;
  place('damar', 4, 1, 11); place('bimo', 2, 3, 9); place('sari', 5, 5, 12);
  place('rara', 3, 6, 12); place('laras', 6, 4, 10);
  place('kris', 8, 3, 6); place('jago', 8, 4, 15); place('paku', 9, 2, 0);
  place('sinta', 10, 5, 12); place('bara', 9, 5, 11); place('obor', 9, 6, 7);
  G.kills = 1;
  setActive('jago', ['damar', 'bimo', 'kris', 'sari']);
  G.floaters.push(
    { x: 6, y: 4, text: 'MISS', color: '#cfe8ff', born: performance.now() },
    { x: 6, y: 4.55, text: 'lighthouse cover', color: '#9fd8ff', born: performance.now() },
  );
  log('Capt. Jago advances on the lighthouse!');
  log('Hold one more round to light the strait.');
}

// Victory: the end screen with the match statistics.
function victoryShot() {
  G.round = 7; G.tideIdx = 3; G.holdRounds = 3;
  place('damar', 5, 3, 9); place('bimo', 5, 5, 11); place('sari', 6, 4, 13);
  place('rara', 4, 6, 12); place('laras', 5, 4, 14);
  place('kris', 7, 3, 0); place('jago', 8, 4, 0); place('paku', 9, 2, 0);
  place('sinta', 10, 5, 0); place('bara', 8, 5, 0); place('obor', 9, 6, 0);
  G.kills = 6; G.losses = 0; G.shots = 21; G.hits = 15;
  setActive('sari', []);
  G.phase = 'over';
  G.winner = 'player';
  G.winReason = 'The lighthouse burns again — the strait is safe.';
  log('The last smuggler slips into the dark. The light is lit.');
}

const SHOTS = {
  cover: coverShot,
  preview: previewShot,
  enemy: enemyShot,
  victory: victoryShot,
};

export function setupShot(name) {
  const setup = SHOTS[name];
  if (setup) setup();
  return Boolean(setup);
}

export function shotNames() { return Object.keys(SHOTS); }
