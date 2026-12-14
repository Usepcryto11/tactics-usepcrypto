// ai.js — how Captain Jago's smugglers take their turns.
// One job: pick a destination and a target for one enemy activation.

import { TERRAIN } from './config.js';
import { G, terrainAt, living } from './state.js';
import { reachableTiles, canAttack, previewAttack, manhattan } from './rules.js';

const LIGHTHOUSE = { x: 6, y: 4 };

// Score a square to stand on: cover and high ground are worth walking
// for, open shallows are not, and the lighthouse is worth contesting.
function squareScore(unit, x, y) {
  const t = TERRAIN[terrainAt(x, y)];
  let score = t.cover * 0.06 + (t.high ? 1.2 : 0);
  if (terrainAt(x, y) === '~') score -= 1.5;
  if (x === LIGHTHOUSE.x && y === LIGHTHOUSE.y) score += 3;
  const nearestFoe = Math.min(...living('player').map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
  score -= nearestFoe * 0.55;
  // Ranged smugglers keep their distance; cutlasses close in.
  if (unit.rangeMin >= 2 && nearestFoe < 2) score -= 2.5;
  return score;
}

// Expected value of attacking `foe` from `from`, counterattack included.
function attackScore(unit, foe, from) {
  const saved = { x: unit.x, y: unit.y };
  unit.x = from.x; unit.y = from.y;
  const p = previewAttack(unit, foe);
  unit.x = saved.x; unit.y = saved.y;
  let score = (p.hit / 100) * p.dmg * 2;
  if (p.dmg >= foe.hp) score += 14;                    // finish them
  if (foe.cls === 'Lantern Keeper') score += 2;        // kill the healer
  if (foe.cls === 'Tidecaller') score += 1;
  if (p.counter) score -= (p.counter.hit / 100) * p.counter.dmg * 1.4;
  if (unit.hp <= 6 && p.counter) score -= 3;           // hurt smugglers play safe
  return score;
}

// Returns { moveTo: {x,y,path} | null, targetId: string | null }.
export function planEnemyTurn(unit) {
  const foes = living('player');
  if (!foes.length) return { moveTo: null, targetId: null };
  const spots = [{ x: unit.x, y: unit.y, path: [{ x: unit.x, y: unit.y }] },
                 ...reachableTiles(unit).values()];
  let best = null;
  for (const spot of spots) {
    for (const foe of foes) {
      if (!canAttack(unit, foe, spot)) continue;
      const score = attackScore(unit, foe, spot) + squareScore(unit, spot.x, spot.y);
      if (!best || score > best.score) best = { score, spot, targetId: foe.id };
    }
  }
  if (best) {
    return { moveTo: best.spot.x === unit.x && best.spot.y === unit.y ? null : best.spot,
             targetId: best.targetId };
  }
  // No shot this turn: advance to the best square, contesting the light.
  let bestSpot = null;
  for (const spot of spots) {
    let score = squareScore(unit, spot.x, spot.y);
    score -= manhattan(spot, LIGHTHOUSE) * 0.18;
    if (!bestSpot || score > bestSpot.score) bestSpot = { score, spot };
  }
  const moveTo = bestSpot && (bestSpot.spot.x !== unit.x || bestSpot.spot.y !== unit.y)
    ? bestSpot.spot : null;
  return { moveTo, targetId: null };
}

// A one-line intent for the battle log, so enemy turns read clearly.
export function enemyIntent(unit, plan, targetName) {
  if (plan.targetId) return `${unit.name} ${plan.moveTo ? 'advances and ' : ''}strikes ${targetName}!`;
  if (plan.moveTo) return `${unit.name} repositions across the reef.`;
  return `${unit.name} holds position, watching the tide.`;
}

export function anyEnemyCanSeePlayer() {
  return living('enemy').some((e) => living('player').some((p) => manhattan(e, p) <= 6));
}

export { G as _stateForTests };
