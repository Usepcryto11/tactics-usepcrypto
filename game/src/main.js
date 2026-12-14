// main.js — boot, the render loop, and turn flow for Pasang Surut.
// One job: wire input, rules, AI, sound and rendering into a match.

import { G, newGame, activeUnit, unitById, unitAt, log, banner, floater,
         statusLine, buildOrder, tide } from './state.js';
import { reachableTiles, canAttack, resolveAttack, resolveAbility,
         abilityTargets, checkMatchEnd, bankLighthouseHold, key,
         hasLineOfSight, inWeaponRange } from './rules.js';
import { planEnemyTurn, enemyIntent } from './ai.js';
import { drawBoard, tileCenter } from './render-board.js';
import { drawUnits, drawEffects } from './render-units.js';
import { drawHeader, drawSidebar, drawBanner, drawHelp, drawEndScreen } from './render-ui.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').style.display = 'none';

let generation = 0; // bumped on restart so stale enemy loops stop
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function restart() {
  generation++;
  newGame();
  sfx.turn();
  maybeRunEnemy();
}

// --- movement animation: glide along the BFS path, tile by tile ---
async function glideAlong(unit, path) {
  unit.glide = path.slice(1).map((p) => ({ x: p.x, y: p.y }));
  const gen = generation;
  while (unit.glide.length && gen === generation) await sleep(60);
  unit.px = unit.x; unit.py = unit.y;
}

function tickGlides(dt) {
  for (const unit of G.units) {
    if (!unit.glide || !unit.glide.length) continue;
    const target = unit.glide[0];
    const dx = target.x - unit.px, dy = target.y - unit.py;
    const dist = Math.hypot(dx, dy);
    const step = dt * 7; // tiles per second
    if (dist <= step) {
      unit.px = target.x; unit.py = target.y;
      unit.glide.shift();
      sfx.step();
    } else {
      unit.px += (dx / dist) * step;
      unit.py += (dy / dist) * step;
    }
  }
}

// --- combat presentation: floaters, log lines, sounds, tallies ---
function presentEvents(events, attacker) {
  for (const ev of events) {
    if (ev.kind === 'hit' || ev.kind === 'counter') {
      floater(ev.to.x, ev.to.y, `-${ev.dmg}`, ev.to.side === 'enemy' ? '#ffd98a' : '#ff8a70');
      log(`${ev.from.name} hits ${ev.to.name} for ${ev.dmg}.`);
      if (ev.from.side === 'player') { G.shots++; G.hits++; }
      G.shake = Math.max(G.shake, 4);
      sfx.hit();
    } else if (ev.kind === 'miss') {
      floater(ev.to.x, ev.to.y, 'MISS', '#cfe8ff');
      floater(ev.to.x, ev.to.y + 0.55, ev.reason, '#9fd8ff');
      log(`${ev.from.name} misses ${ev.to.name} — ${ev.reason}.`);
      if (ev.from.side === 'player') G.shots++;
      sfx.miss();
    } else if (ev.kind === 'counter-miss') {
      floater(ev.to.x, ev.to.y, 'counter misses', '#cfe8ff');
      log(`${ev.from.name}'s counterattack misses ${ev.to.name}.`);
    } else if (ev.kind === 'root') {
      floater(ev.to.x, ev.to.y, 'ROOTED!', '#ffe9a8');
      log(`${ev.from.name}'s net tangles ${ev.to.name} (-${ev.dmg} HP, cannot move).`);
      sfx.ability();
    } else if (ev.kind === 'mark') {
      floater(ev.to.x, ev.to.y, '✦ MARKED', '#ffd98a');
      log(`${ev.from.name}'s flare marks ${ev.to.name}: easier to hit, +2 damage.`);
      sfx.ability();
    } else if (ev.kind === 'heal') {
      floater(ev.to.x, ev.to.y, `+${ev.dmg} HP`, '#57d977');
      log(`${ev.from.name} mends ${ev.to.name} for ${ev.dmg} HP.`);
      sfx.heal();
    } else if (ev.kind === 'shove') {
      floater(ev.to.x, ev.to.y, `SHOVED -${ev.dmg}`, '#9fd8ff');
      log(`${ev.from.name}'s tide shoves ${ev.to.name} ${ev.moved} tile${ev.moved === 1 ? '' : 's'} (-${ev.dmg} HP).`);
      ev.to.px = ev.to.x; ev.to.py = ev.to.y;
      sfx.ability();
    } else if (ev.kind === 'death') {
      floater(ev.unit.x, ev.unit.y, ev.unit.side === 'enemy' ? 'DOWN!' : 'FALLEN', '#ffffff');
      log(ev.unit.side === 'enemy'
        ? `${ev.unit.name} is driven off the reef!`
        : `${ev.unit.name} falls — the lantern dims.`);
      if (ev.unit.side === 'enemy') G.kills++; else G.losses++;
      sfx.death();
    }
  }
  void attacker;
}

async function performAttack(attacker, defender) {
  const gen = generation;
  G.busy = true;
  G.previewId = null;
  G.abilityArmed = false;
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1;
  if (ranged) {
    const a = tileCenter(attacker.x, attacker.y);
    const b = tileCenter(defender.x, defender.y);
    G.projectiles.push({ x0: a.x, y0: a.y - 14, x1: b.x, y1: b.y - 14,
                         born: performance.now(), dur: 340, kind: attacker.glyph });
    sfx.shoot();
    await sleep(360);
  } else {
    sfx.melee();
    await sleep(180);
  }
  if (gen !== generation) return;
  presentEvents(resolveAttack(attacker, defender), attacker);
  attacker.acted = true;
  await sleep(620);
  G.busy = false;
  if (!checkMatchEnd()) advanceTurn();
  else announceEnd();
}

async function performAbility(unit, target) {
  const gen = generation;
  G.busy = true;
  G.previewId = null;
  G.abilityArmed = false;
  const a = tileCenter(unit.x, unit.y);
  const b = tileCenter(target.x, target.y);
  if (unit.id !== target.id) {
    G.projectiles.push({ x0: a.x, y0: a.y - 16, x1: b.x, y1: b.y - 16,
                         born: performance.now(), dur: 340, kind: 'net' });
  }
  sfx.ability();
  await sleep(380);
  if (gen !== generation) return;
  presentEvents(resolveAbility(unit, target), unit);
  unit.acted = true;
  await sleep(620);
  G.busy = false;
  if (!checkMatchEnd()) advanceTurn();
  else announceEnd();
}

function announceEnd() {
  banner(G.winner === 'player' ? '★ VICTORY ★' : 'Defeat');
  if (G.winner === 'player') sfx.win(); else sfx.lose();
}

// --- turn flow ---
function beginActivation(unit) {
  if (unit.cd > 0) unit.cd--;
  if (unit.marked > 0) unit.marked--;
  if (unit.rooted > 0) unit.rooted--;
  G.previewId = null;
  G.abilityArmed = false;
  G.cursor = { x: unit.x, y: unit.y };
  if (unit.side === 'player') sfx.turn();
}

function advanceTurn() {
  let idx = G.turnIdx + 1;
  while (idx < G.order.length) {
    const next = unitById(G.order[idx]);
    if (next && next.alive) break;
    idx++;
  }
  if (idx >= G.order.length) { endRound(); return; }
  G.turnIdx = idx;
  G.activeId = G.order[idx];
  beginActivation(activeUnit());
  maybeRunEnemy();
}

function endRound() {
  const holder = bankLighthouseHold();
  if (holder) {
    log(`${holder.name} holds the lighthouse (${G.holdRounds}/3 rounds banked).`);
    floater(holder.x, holder.y, `★ HOLD ${G.holdRounds}/3`, '#ffd98a');
  }
  if (checkMatchEnd()) { announceEnd(); return; }
  G.round++;
  if (checkMatchEnd()) { announceEnd(); return; }
  G.tideIdx = (G.round - 1) % 4;
  for (const u of G.units) { u.moved = false; u.acted = false; }
  buildOrder();
  G.turnIdx = 0;
  G.activeId = G.order[0];
  banner(`Round ${G.round} — ${tide().name}`);
  log(`The tide turns: ${tide().note}`);
  sfx.tide();
  beginActivation(activeUnit());
  maybeRunEnemy();
}

let enemyLoopRunning = false;

async function maybeRunEnemy() {
  // advanceTurn() calls back into here from inside the loop (via
  // performAttack); without this guard two loops would drive the same
  // smuggler twice. The running loop re-checks the side each pass.
  if (enemyLoopRunning) return;
  enemyLoopRunning = true;
  try {
    await runEnemyLoop();
  } finally {
    enemyLoopRunning = false;
    // A restart mid-loop strands the new match's first enemy turn;
    // pick it up here once the stale loop has unwound.
    if (G.phase === 'play' && activeUnit()?.side === 'enemy') maybeRunEnemy();
  }
}

async function runEnemyLoop() {
  const gen = generation;
  let guard = 0;
  while (G.phase === 'play' && activeUnit()?.side === 'enemy' && gen === generation && guard++ < 12) {
    const unit = activeUnit();
    G.busy = true;
    await sleep(680);
    if (gen !== generation || G.phase !== 'play') return;
    const plan = planEnemyTurn(unit);
    const target = plan.targetId ? unitById(plan.targetId) : null;
    log(enemyIntent(unit, plan, target?.name || ''));
    if (plan.moveTo && !unit.moved && unit.rooted === 0) {
      unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
      unit.moved = true;
      sfx.move();
      await glideAlong(unit, plan.moveTo.path);
    }
    if (gen !== generation) return;
    G.busy = false;
    if (target && target.alive && canAttack(unit, target)) {
      await performAttack(unit, target);
      // performAttack advances the turn itself; loop re-checks the side.
    } else {
      unit.acted = true;
      await sleep(320);
      if (gen !== generation) return;
      advanceTurn();
    }
  }
  if (activeUnit()?.side === 'player') G.busy = false;
}

// --- player intents ---
function deny(reason) {
  log(reason);
  sfx.denied();
}

async function clickTile(tile) {
  if (G.help) { G.help = false; return; }
  if (G.phase !== 'play' || G.busy) return;
  const active = activeUnit();
  if (!active || active.side !== 'player') return;
  const clicked = unitAt(tile.x, tile.y);

  if (clicked && clicked.id !== active.id) {
    if (G.abilityArmed) {
      if (abilityTargets(active).some((u) => u.id === clicked.id)) {
        if (G.previewId === clicked.id) { performAbility(active, clicked); return; }
        G.previewId = clicked.id; sfx.select(); return;
      }
      deny(`${active.ability.name} cannot target ${clicked.name} from here.`);
      return;
    }
    if (clicked.side === 'enemy') {
      if (active.acted) { deny(`${active.name} has already acted this turn.`); return; }
      if (canAttack(active, clicked)) {
        if (G.previewId === clicked.id) { performAttack(active, clicked); return; }
        G.previewId = clicked.id; sfx.select(); return;
      }
      if (!inWeaponRange(active, clicked)) {
        deny(`${clicked.name} is out of ${active.name}'s range (${active.rangeMin}–${active.rangeMax}). Move closer first.`);
      } else if (!hasLineOfSight(active, clicked)) {
        deny(`Mangrove blocks the shot at ${clicked.name}. Reposition for a clear line.`);
      }
      return;
    }
    deny(`${clicked.name} is on your side — the smugglers wear red.`);
    return;
  }

  if (clicked && clicked.id === active.id && G.abilityArmed &&
      active.ability?.kind === 'sweep') {
    if (G.previewId === active.id) { performAbility(active, active); return; }
    G.previewId = active.id; sfx.select(); return;
  }

  // Movement.
  if (active.moved) { deny(`${active.name} has already moved. Attack, use an ability, or Wait.`); return; }
  if (active.rooted > 0) { deny(`${active.name} is rooted in a net and cannot move.`); return; }
  const reach = reachableTiles(active);
  const node = reach.get(key(tile.x, tile.y));
  if (!node) {
    deny('That tile is out of move range, blocked, or deep water at this tide.');
    return;
  }
  G.busy = true;
  G.previewId = null;
  active.x = tile.x; active.y = tile.y;
  active.moved = true;
  sfx.move();
  await glideAlong(active, node.path);
  G.busy = false;
  log(`${active.name} moves across the reef.`);
  // Offer the best shot from the new square, if one exists.
  const foe = G.units.find((u) => u.alive && u.side === 'enemy' && canAttack(active, u));
  if (foe && !active.acted) G.previewId = foe.id;
}

function armAbility() {
  const active = activeUnit();
  if (G.phase !== 'play' || G.busy || !active || active.side !== 'player') return;
  if (!active.ability) return;
  if (active.acted) { deny(`${active.name} has already acted.`); return; }
  if (active.cd > 0) { deny(`${active.ability.name} is ready in ${active.cd} round${active.cd === 1 ? '' : 's'}.`); return; }
  if (G.abilityArmed) { G.abilityArmed = false; G.previewId = null; return; }
  const targets = abilityTargets(active);
  if (!targets.length) {
    deny(active.ability.kind === 'sweep'
      ? 'Spear Sweep needs an adjacent enemy.'
      : `No valid target for ${active.ability.name} from here.`);
    return;
  }
  G.abilityArmed = true;
  G.previewId = targets[0].id;
  sfx.select();
  log(`${active.ability.name} armed — click a target, then confirm.`);
}

function confirmPreview() {
  const active = activeUnit();
  const target = G.previewId ? unitById(G.previewId) : null;
  if (!active || !target || G.busy || G.phase !== 'play') return false;
  if (G.abilityArmed) { performAbility(active, target); return true; }
  if (canAttack(active, target)) { performAttack(active, target); return true; }
  return false;
}

function waitTurn() {
  const active = activeUnit();
  if (G.phase !== 'play' || G.busy || !active || active.side !== 'player') return;
  log(`${active.name} waits, lantern raised, watching the water.`);
  active.acted = true;
  active.moved = true;
  G.previewId = null;
  G.abilityArmed = false;
  advanceTurn();
}

function onButton(id) {
  if (G.help && id !== 'help') { G.help = false; return; }
  if (id === 'ability') armAbility();
  else if (id === 'wait') waitTurn();
  else if (id === 'help') G.help = !G.help;
  else if (id === 'restart') restart();
  else if (id === 'sound') setMuted(!isMuted());
  else if (id === 'confirm') confirmPreview();
  else if (id === 'cancel') { G.previewId = null; G.abilityArmed = false; }
}

function onKey(verb) {
  if (verb === 'cursor') return;
  if (verb === 'confirm-tile') {
    if (G.previewId && confirmPreview()) return;
    clickTile({ ...G.cursor });
  } else if (verb === 'wait') waitTurn();
  else if (verb === 'ability') armAbility();
  else if (verb === 'cancel') { G.previewId = null; G.abilityArmed = false; G.help = false; }
  else if (verb === 'help') G.help = !G.help;
  else if (verb === 'restart') restart();
  else if (verb === 'sound') setMuted(!isMuted());
  else if (verb === 'cycle') {
    // Tab previews each enemy the active unit could strike, in turn.
    const active = activeUnit();
    if (!active || active.side !== 'player' || active.acted) return;
    const foes = G.units.filter((u) => u.alive && u.side === 'enemy' && canAttack(active, u));
    if (!foes.length) { deny('No enemy in weapon range yet — move first.'); return; }
    const idx = foes.findIndex((u) => u.id === G.previewId);
    G.previewId = foes[(idx + 1) % foes.length].id;
    G.abilityArmed = false;
    sfx.select();
  }
}

attachInput(canvas, {
  onTile: clickTile,
  onButton,
  onKey,
  onHover: () => {},
});

// --- boot, optional screenshot staging, render loop ---
newGame();
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) setupShot(shotName);
else maybeRunEnemy();

// Test / screenshot handle: real intents only, no state forgery.
window.__game = {
  status: statusLine,
  clickTile: (x, y) => clickTile({ x, y }),
  confirm: confirmPreview,
  ability: armAbility,
  wait: waitTurn,
  restart,
  active: () => activeUnit()?.id,
  unit: (id) => { const u = unitById(id); return u && { x: u.x, y: u.y, hp: u.hp, alive: u.alive }; },
  preview: () => G.previewId,
  logTail: () => G.log.slice(-3).join(' | '),
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickGlides(dt);
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    G.shake *= 0.82;
  } else G.shake = 0;
  // Dusk sky behind everything.
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#2b2350');
  sky.addColorStop(0.55, '#1d1745');
  sky.addColorStop(1, '#120d30');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 800);
  drawHeader(ctx, now);
  drawBoard(ctx, now);
  drawUnits(ctx, now);
  drawEffects(ctx, now);
  drawSidebar(ctx);
  drawBanner(ctx, now);
  drawHelp(ctx);
  drawEndScreen(ctx, now);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
