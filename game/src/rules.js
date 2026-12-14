// rules.js — movement, range, line of sight, hit maths and abilities.
// One job: decide what is legal and what an attack does. No drawing here.

import { BOARD, TERRAIN, HOLD_TO_WIN, MAX_ROUNDS } from './config.js';
import { G, terrainAt, unitAt, tide, living } from './state.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function tileMoveCost(x, y) {
  const t = terrainAt(x, y);
  if (!t) return Infinity;
  if (t === '~') return tide().shallowCost;
  return TERRAIN[t].move;
}

// Dijkstra over the reef: terrain costs, allies may be passed, nobody
// may end on an occupied tile, enemies block the way entirely.
export function reachableTiles(unit) {
  const best = new Map();
  if (unit.moved || unit.rooted > 0) return best;
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [best.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= BOARD.cols || ny >= BOARD.rows) continue;
      const step = tileMoveCost(nx, ny);
      if (!isFinite(step)) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(k, node);
      queue.push(node);
    }
  }
  for (const [k, node] of [...best]) {
    const occ = unitAt(node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  best.delete(start);
  return best;
}

// Tiles a unit could strike from a given square (its own, by default).
export function attackTiles(unit, from = unit) {
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= unit.rangeMin && d <= unit.rangeMax) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function inWeaponRange(unit, target, from = unit) {
  const d = manhattan(from, target);
  return d >= unit.rangeMin && d <= unit.rangeMax;
}

// Mangrove between shooter and target swallows the shot. Adjacent
// attacks are never blocked; standing in mangrove still gives cover.
export function hasLineOfSight(from, to) {
  if (manhattan(from, to) <= 1) return true;
  let x = from.x, y = from.y;
  const dx = Math.abs(to.x - x), dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1, sy = y < to.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while ((x !== to.x || y !== to.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === to.x && y === to.y) break;
    const t = terrainAt(x, y);
    if (t && TERRAIN[t].blocksShot) return false;
  }
  return true;
}

export function canAttack(unit, target, from = unit) {
  return target && target.alive && target.side !== unit.side &&
    inWeaponRange(unit, target, from) && hasLineOfSight(from, target);
}

// The full preview the player confirms: hit chance with every modifier
// named, damage band, and whether the defender will strike back.
export function previewAttack(attacker, defender) {
  const mods = [];
  let hit = attacker.hit;
  const dTerr = TERRAIN[terrainAt(defender.x, defender.y)];
  const aTerr = TERRAIN[terrainAt(attacker.x, attacker.y)];
  if (dTerr.cover) { hit -= dTerr.cover; mods.push([`${dTerr.name} cover`, -dTerr.cover]); }
  if (aTerr.high && !dTerr.high) { hit += 10; mods.push(['High ground', 10]); }
  if (defender.marked > 0) { hit += 15; mods.push(['Flare mark', 15]); }
  const dist = manhattan(attacker, defender);
  if (dist >= 4) { hit -= 8; mods.push(['Long shot', -8]); }
  if (terrainAt(defender.x, defender.y) === '~') { hit += 5; mods.push(['Wading target', 5]); }
  hit = Math.max(30, Math.min(96, hit));
  let dmg = attacker.dmg + (aTerr.high ? 1 : 0) + (defender.marked > 0 ? 2 : 0);
  const counter = canAttack(defender, attacker)
    ? { hit: Math.max(25, previewHitOnly(defender, attacker) - 20),
        dmg: Math.max(1, Math.round(defender.dmg / 2)) }
    : null;
  return {
    hit, mods, dmgMin: Math.max(1, dmg - 1), dmgMax: dmg + 1, dmg,
    lethal: dmg + 1 >= defender.hp, counter,
  };
}

function previewHitOnly(attacker, defender) {
  let hit = attacker.hit - TERRAIN[terrainAt(defender.x, defender.y)].cover;
  if (defender.marked > 0) hit += 15;
  return Math.max(30, Math.min(96, hit));
}

function missReason(attacker, defender, preview) {
  const worst = preview.mods.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1])[0];
  if (worst) return worst[0].toLowerCase();
  if (terrainAt(defender.x, defender.y) === '~') return 'a wave took the shot';
  return defender.side === 'enemy' ? 'Jago’s crew ducked' : 'the lantern light wavered';
}

// Resolve one attack (and a counterattack). Applies HP, returns events
// for the caller to animate, log and sound. rng is injectable for tests.
export function resolveAttack(attacker, defender, rng = Math.random) {
  const preview = previewAttack(attacker, defender);
  const events = [];
  const roll = Math.floor(rng() * 100) + 1;
  if (roll <= preview.hit) {
    const dmg = Math.max(1, preview.dmg + Math.floor(rng() * 3) - 1);
    defender.hp -= dmg;
    events.push({ kind: 'hit', from: attacker, to: defender, dmg, killed: defender.hp <= 0 });
  } else {
    events.push({ kind: 'miss', from: attacker, to: defender,
                  reason: missReason(attacker, defender, preview), roll, needed: preview.hit });
  }
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    events.push({ kind: 'death', unit: defender });
    return events;
  }
  if (preview.counter && defender.alive) {
    const cRoll = Math.floor(rng() * 100) + 1;
    if (cRoll <= preview.counter.hit) {
      attacker.hp -= preview.counter.dmg;
      events.push({ kind: 'counter', from: defender, to: attacker,
                    dmg: preview.counter.dmg, killed: attacker.hp <= 0 });
      if (attacker.hp <= 0 && attacker.alive) {
        attacker.alive = false;
        events.push({ kind: 'death', unit: attacker });
      }
    } else {
      events.push({ kind: 'counter-miss', from: defender, to: attacker });
    }
  }
  return events;
}

// Special abilities. Returns events like resolveAttack, or null if the
// target is not legal for this ability.
export function abilityTargets(unit) {
  if (!unit.ability || unit.cd > 0 || unit.acted) return [];
  const kind = unit.ability.kind;
  if (kind === 'sweep') return [unit];
  return G.units.filter((u) => {
    if (!u.alive || u.id === unit.id) return false;
    if (kind === 'heal') return u.side === unit.side && u.hp < u.maxHp &&
      manhattan(unit, u) <= 3 && hasLineOfSight(unit, u);
    return u.side !== unit.side && inWeaponRange(unit, u) && hasLineOfSight(unit, u);
  });
}

export function resolveAbility(unit, target, rng = Math.random) {
  const kind = unit.ability.kind;
  const events = [];
  if (kind === 'root') {
    target.rooted = 2; target.hp -= 2;
    events.push({ kind: 'root', from: unit, to: target, dmg: 2, killed: target.hp <= 0 });
  } else if (kind === 'mark') {
    target.marked = 2;
    events.push({ kind: 'mark', from: unit, to: target });
  } else if (kind === 'heal') {
    const healed = Math.min(7, target.maxHp - target.hp);
    target.hp += healed;
    events.push({ kind: 'heal', from: unit, to: target, dmg: healed });
  } else if (kind === 'sweep') {
    for (const foe of G.units.filter((u) => u.alive && u.side !== unit.side &&
        manhattan(unit, u) === 1)) {
      if (rng() * 100 < 80) {
        foe.hp -= 5;
        events.push({ kind: 'hit', from: unit, to: foe, dmg: 5, killed: foe.hp <= 0 });
      } else {
        events.push({ kind: 'miss', from: unit, to: foe, reason: 'the sweep fell short' });
      }
    }
  } else if (kind === 'shove') {
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    const axis = Math.abs(target.x - unit.x) >= Math.abs(target.y - unit.y)
      ? [dx, 0] : [0, dy];
    let moved = 0, hurt = 0;
    for (let step = 0; step < 2; step++) {
      const nx = target.x + axis[0], ny = target.y + axis[1];
      const t = terrainAt(nx, ny);
      if (!t || unitAt(nx, ny)) { hurt += 3; break; }
      if (t === '~' && !isFinite(tide().shallowCost)) { hurt += 4; break; }
      target.x = nx; target.y = ny; moved++;
      if (t === '~') hurt += 2;
    }
    target.hp -= 2 + hurt;
    events.push({ kind: 'shove', from: unit, to: target, dmg: 2 + hurt,
                  moved, killed: target.hp <= 0 });
  }
  for (const u of G.units) {
    if (u.alive && u.hp <= 0) { u.alive = false; events.push({ kind: 'death', unit: u }); }
  }
  unit.cd = unit.ability.cd;
  return events;
}

// Win / lose checks. Returns true when the match has ended.
export function checkMatchEnd() {
  if (G.phase === 'over') return true;
  if (living('enemy').length === 0) return endMatch('player', 'Jago’s crew is driven off the reef.');
  if (living('player').length === 0) return endMatch('enemy', 'The lantern boats go dark.');
  if (G.holdRounds >= HOLD_TO_WIN) {
    return endMatch('player', 'The lighthouse burns again — the strait is safe.');
  }
  if (G.round > MAX_ROUNDS) {
    return endMatch('enemy', 'Twelve rounds gone: the smugglers slip away on the ebb.');
  }
  return false;
}

function endMatch(winner, reason) {
  G.phase = 'over';
  G.winner = winner;
  G.winReason = reason;
  return true;
}

// At each round end, a militia unit on the lighthouse banks a hold round.
export function bankLighthouseHold() {
  const holder = living('player').find((u) => terrainAt(u.x, u.y) === 'L');
  if (holder) { G.holdRounds++; return holder; }
  return null;
}
