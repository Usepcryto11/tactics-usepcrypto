// render-ui.js — header, turn-order sidebar, preview card, buttons, overlays.
// One job: everything the player reads around the board.

import { BOARD, SIDE, COLORS, TERRAIN, TIDES, HOLD_TO_WIN, MAX_ROUNDS } from './config.js';
import { G, activeUnit, unitById, tide, nextTide, terrainAt, unitAt, living } from './state.js';
import { previewAttack, canAttack, abilityTargets } from './rules.js';
import { roundRect } from './render-board.js';
import { isMuted } from './audio.js';

export const BUTTONS = [
  { id: 'ability', x: SIDE.x + 14, y: 636, w: 204, h: 46 },
  { id: 'wait', x: SIDE.x + 228, y: 636, w: 204, h: 46 },
  { id: 'help', x: SIDE.x + 14, y: 692, w: 132, h: 38 },
  { id: 'restart', x: SIDE.x + 156, y: 692, w: 132, h: 38 },
  { id: 'sound', x: SIDE.x + 298, y: 692, w: 134, h: 38 },
  { id: 'confirm', x: SIDE.x + 228, y: 566, w: 204, h: 42 },
  { id: 'cancel', x: SIDE.x + 14, y: 566, w: 204, h: 42 },
];

export function buttonAt(px, py) {
  return BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines = 3) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), x, y + lines * lineH);
      line = ''; lines++;
      if (lines >= maxLines) return y + lines * lineH;
    }
    line += word + ' ';
  }
  if (line.trim() && lines < maxLines) ctx.fillText(line.trim(), x, y + lines * lineH);
  return y + (lines + 1) * lineH;
}

export function drawHeader(ctx, now) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('PASANG SURUT', 22, 42);
  ctx.fillStyle = '#e8dcbc';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Lanterns of the Strait — a tidal tactics duel', 24, 66);
  // Round / tide / objective strip.
  const stripY = 76;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#2ec4b6';
  ctx.fillText(`ROUND ${G.round}/${MAX_ROUNDS}`, 24, stripY + 14);
  ctx.fillStyle = '#9fd8ff';
  const tideText = `🌊 ${tide().name}  →  next: ${nextTide().name}`;
  ctx.fillText(tideText, 170, stripY + 14);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`★ Lighthouse held ${G.holdRounds}/${HOLD_TO_WIN}`, 520, stripY + 14);
  // Tide pips.
  for (let i = 0; i < TIDES.length; i++) {
    ctx.fillStyle = i === G.tideIdx ? '#ffd98a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(452 + i * 16, stripY + 9, i === G.tideIdx ? 6 : 4, 0, 7);
    ctx.fill();
  }
  const active = activeUnit();
  if (G.phase === 'play' && active) {
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = active.side === 'player' ? '#57e6d9' : '#ff8a70';
    const label = active.side === 'player'
      ? `${active.name}'s turn — move, then strike`
      : `${active.name} (smuggler) is moving…`;
    ctx.fillText(label, 792, 42);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(232,220,188,0.85)';
    ctx.fillText('Teal = move range · Red rim = weapon range', 792, 64);
    ctx.textAlign = 'left';
  }
  void now;
}

function drawTurnOrder(ctx) {
  const x = SIDE.x, y = 16;
  panel(ctx, x, y, SIDE.w, 396);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚔ TURN ORDER', x + 16, y + 28);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = 'rgba(232,220,188,0.8)';
  ctx.fillText('fastest first · ✓ = already acted', x + 150, y + 28);
  let ry = y + 38;
  for (const id of G.order) {
    const u = unitById(id);
    if (!u) continue;
    const isActive = id === G.activeId && G.phase === 'play';
    if (isActive) {
      ctx.fillStyle = u.side === 'player' ? 'rgba(46,196,182,0.28)' : 'rgba(255,92,72,0.28)';
      roundRect(ctx, x + 8, ry, SIDE.w - 16, 27, 7); ctx.fill();
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // Portrait chip: crew colour, class initial.
    ctx.fillStyle = u.alive
      ? (u.side === 'player' ? COLORS.player : COLORS.enemy)
      : 'rgba(120,110,140,0.5)';
    ctx.beginPath(); ctx.arc(x + 28, ry + 15, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.name.replace('Capt. ', '')[0], x + 28, ry + 19);
    ctx.textAlign = 'left';
    ctx.font = isActive ? 'bold 15px Georgia, serif' : '14px Georgia, serif';
    ctx.fillStyle = u.alive ? '#f4ead2' : 'rgba(200,190,210,0.45)';
    const name = u.alive ? `${u.name} · ${u.cls}` : `${u.name} — down`;
    ctx.fillText(name, x + 48, ry + 20);
    // Mini HP bar + numbers on the right.
    const bw = 62, bx = x + SIDE.w - bw - 74;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, bx, ry + 9, bw, 9, 4); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.28 ? '#f4c46a' : '#ff5c48';
    if (frac > 0) { roundRect(ctx, bx, ry + 9, Math.max(4, bw * frac), 9, 4); ctx.fill(); }
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillStyle = '#f4ead2';
    ctx.fillText(`${Math.max(0, u.hp)}/${u.maxHp}`, bx + bw + 6, ry + 18);
    if (u.acted && u.alive) {
      ctx.fillStyle = '#57e6d9';
      ctx.fillText('✓', x + SIDE.w - 20, ry + 20);
    }
    if (u.rooted > 0 && u.alive) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 10px Georgia, serif';
      ctx.fillText('ROOT', bx - 38, ry + 18);
    }
    ry += 29;
  }
  // Objective line under the order, inside the panel.
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#e8dcbc';
  ctx.fillText(`Objective: defeat Jago's crew (${living('enemy').length} left)`, x + 16, ry + 15);
  ctx.fillText(`or hold the ★ lighthouse ${HOLD_TO_WIN} rounds (${G.holdRounds} banked).`, x + 16, ry + 32);
}

function drawPreviewCard(ctx) {
  const x = SIDE.x, y = 418;
  panel(ctx, x, y, SIDE.w, 202);
  const active = activeUnit();
  const target = G.previewId ? unitById(G.previewId) : null;
  ctx.textAlign = 'left';
  if (target && active && active.side === 'player' && target.alive) {
    const isHeal = G.abilityArmed && active.ability?.kind === 'heal';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 17px Georgia, serif';
    const title = G.abilityArmed
      ? `${active.ability.name}: ${active.name} → ${target.name}`
      : `⚔ ${active.name} → ${target.name} (${target.cls})`;
    ctx.fillText(title, x + 16, y + 28);
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#f4ead2';
    if (isHeal) {
      ctx.fillText(`Heal ${Math.min(7, target.maxHp - target.hp)} HP · ${target.hp}/${target.maxHp} → ${Math.min(target.maxHp, target.hp + 7)}/${target.maxHp}`, x + 16, y + 54);
    } else if (G.abilityArmed) {
      ctx.fillText(active.ability.note, x + 16, y + 54);
      ctx.fillText(`Target HP ${target.hp}/${target.maxHp} · cooldown ${active.ability.cd} rounds`, x + 16, y + 76);
    } else if (canAttack(active, target)) {
      const p = previewAttack(active, target);
      ctx.font = 'bold 20px Georgia, serif';
      ctx.fillStyle = p.hit >= 70 ? '#57d977' : p.hit >= 50 ? '#f4c46a' : '#ff8a70';
      ctx.fillText(`${p.hit}% hit`, x + 16, y + 58);
      ctx.fillStyle = '#f4ead2';
      ctx.fillText(`${p.dmgMin}–${p.dmgMax} damage`, x + 150, y + 58);
      ctx.font = '13px Georgia, serif';
      ctx.fillStyle = 'rgba(232,220,188,0.9)';
      const mods = p.mods.length
        ? p.mods.map(([n, v]) => `${n} ${v > 0 ? '+' : ''}${v}%`).join(' · ')
        : 'no modifiers — a clean shot';
      wrap(ctx, mods, x + 16, y + 82, SIDE.w - 32, 17, 2);
      ctx.font = '14px Georgia, serif';
      ctx.fillStyle = p.lethal ? '#ffd98a' : '#f4ead2';
      ctx.fillText(`Target HP ${target.hp}/${target.maxHp}${p.lethal ? ' — this can finish them!' : ''}`, x + 16, y + 118);
      ctx.fillStyle = p.counter ? '#ff8a70' : '#57e6d9';
      ctx.fillText(p.counter
        ? `Counterattack: ${p.counter.hit}% for ${p.counter.dmg} damage`
        : 'No counterattack — they cannot reach you', x + 16, y + 140);
    }
    drawButton(ctx, BUTTONS.find((b) => b.id === 'cancel'), '✕ Cancel (Esc)', false);
    drawButton(ctx, BUTTONS.find((b) => b.id === 'confirm'),
               G.abilityArmed ? '✓ Use ability (Enter)' : '⚔ Attack! (Enter)', true);
    return;
  }
  // No preview: the active unit's card.
  if (!active) return;
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`${active.name} — ${active.cls}`, x + 16, y + 28);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  const range = active.rangeMin === active.rangeMax
    ? `${active.rangeMax}` : `${active.rangeMin}–${active.rangeMax}`;
  ctx.fillText(`HP ${Math.max(0, active.hp)}/${active.maxHp} · Move ${active.move} · Range ${range} · Damage ${active.dmg} · Hit ${active.hit}%`, x + 16, y + 54);
  if (active.ability) {
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`✦ ${active.ability.name}${active.cd > 0 ? ` (ready in ${active.cd})` : ' — ready (E)'}`, x + 16, y + 78);
    ctx.fillStyle = 'rgba(232,220,188,0.9)';
    ctx.font = '13px Georgia, serif';
    wrap(ctx, active.ability.note, x + 16, y + 98, SIDE.w - 32, 17, 2);
  }
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#e8dcbc';
  const hint = active.side !== 'player'
    ? 'The smugglers are taking their turn…'
    : active.rooted > 0
      ? 'Rooted in a net — cannot move. Attack or Wait.'
      : !active.moved
        ? 'Click a teal tile to move, or a red-rimmed enemy to preview a shot.'
        : 'Now click an enemy in the red rim, use ✦ Ability, or Wait.';
  wrap(ctx, hint, x + 16, y + 140, SIDE.w - 32, 19, 2);
}

function drawButton(ctx, b, label, primary, disabled = false) {
  ctx.fillStyle = disabled ? 'rgba(90,80,120,0.5)'
    : primary ? '#b97e26' : 'rgba(52,38,92,0.95)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
  ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.2)' : COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = disabled ? 'rgba(230,220,240,0.45)' : '#fff7e0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 5);
  ctx.textAlign = 'left';
}

function drawButtons(ctx) {
  const active = activeUnit();
  const mine = G.phase === 'play' && active && active.side === 'player' && !G.busy;
  const abilityReady = mine && active.ability && active.cd === 0 && !active.acted &&
    abilityTargets(active).length > 0;
  const abilityLabel = active?.ability
    ? `✦ ${active.ability.name} (E)${active.cd > 0 ? ` · ${active.cd}` : ''}`
    : '✦ Ability (E)';
  drawButton(ctx, BUTTONS[0], G.abilityArmed ? '✦ Pick a target…' : abilityLabel,
             G.abilityArmed, !abilityReady && !G.abilityArmed);
  drawButton(ctx, BUTTONS[1], '⏭ Wait / End turn (Space)', false, !mine);
  drawButton(ctx, BUTTONS[2], '? Help (H)', false);
  drawButton(ctx, BUTTONS[3], '↻ Restart (R)', false);
  drawButton(ctx, BUTTONS[4], isMuted() ? '🔇 Sound off' : '🔊 Sound on', false);
}

function drawBottomPanel(ctx) {
  const x = 22, y = 692, w = BOARD.cols * BOARD.tile;
  panel(ctx, x, y, w, 92);
  const hover = G.hover || G.cursor;
  const t = terrainAt(hover.x, hover.y);
  const occupant = unitAt(hover.x, hover.y);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  const where = occupant
    ? `${occupant.name} (${occupant.cls}) on ${TERRAIN[t].name}`
    : TERRAIN[t].name;
  ctx.fillText(where, x + 16, y + 26);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(232,220,188,0.92)';
  // One terrain line (the live tide note for shallows), then the log.
  ctx.fillText(t === '~' ? tide().note : TERRAIN[t].note, x + 16, y + 46);
  const lines = G.log.slice(-2);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f4ead2' : 'rgba(232,220,188,0.55)';
    ctx.fillText('› ' + line, x + 16, y + 66 + i * 18);
  });
}

export function drawSidebar(ctx) {
  drawTurnOrder(ctx);
  drawPreviewCard(ctx);
  drawButtons(ctx);
  drawBottomPanel(ctx);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = 'rgba(232,220,188,0.7)';
  ctx.textAlign = 'left';
  ctx.fillText('Keys: arrows/WASD cursor · Enter select · Tab next · E ability · Space wait', SIDE.x + 14, 762);
}

export function drawBanner(ctx, now) {
  if (!G.banner || now > G.bannerUntil) return;
  const t = Math.min(1, (G.bannerUntil - now) / 500);
  ctx.save();
  ctx.globalAlpha = Math.min(1, t + 0.25);
  ctx.fillStyle = 'rgba(18,11,42,0.82)';
  const w = 470, x = 406 - w / 2, y = 330;
  roundRect(ctx, x, y, w, 64, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(G.banner, 406, y + 41);
  ctx.restore();
}

export function drawHelp(ctx) {
  if (!G.help) return;
  ctx.fillStyle = 'rgba(10,6,28,0.78)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 240, 90, 800, 620);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('How to play — Pasang Surut', 290, 145);
  const lines = [
    'Dusk on a tidal strait. Your lantern-boat militia (teal) faces',
    'Captain Jago’s smugglers (red) across a reef that floods and drains.',
    '',
    '• Units act in TURN ORDER (right), fastest first. On your unit’s',
    '  turn: move once (teal tiles), then attack or use its ✦ ability.',
    '• Click an enemy inside the red weapon rim to see a damage',
    '  preview — hit %, damage band, cover, counterattack — then',
    '  confirm. Misses tell you why: cover, range, a ducking foe.',
    '• Terrain matters: mangrove gives -25% cover and blocks shots,',
    '  reef rock is high ground (+10% hit, +1 damage), shallows cost',
    '  more as the tide rises and become deep, impassable water.',
    '• The tide turns every round: low → rising → high → falling.',
    '  Plan crossings before the channel floods!',
    '• Abilities combine: Flare Mark, Root Net, Tidal Shove into',
    '  deep water, Spear Sweep, Mend Lantern. E arms the ability.',
    '',
    'WIN by defeating all smugglers, or by ending 3 rounds with a',
    'unit on the ★ lighthouse. LOSE if your crew falls, or after',
    '12 rounds the smugglers escape on the ebb.',
    '',
    'Keys: arrows/WASD move cursor · Enter select/confirm · Tab',
    'cycle · E ability · Space wait · Esc cancel · H help · R restart.',
  ];
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  lines.forEach((line, i) => ctx.fillText(line, 290, 185 + i * 24));
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('Press H or click anywhere to return to the reef.', 290, 680);
}

export function drawEndScreen(ctx, now) {
  if (G.phase !== 'over') return;
  ctx.fillStyle = 'rgba(10,6,28,0.66)';
  ctx.fillRect(0, 0, 1280, 800);
  const won = G.winner === 'player';
  panel(ctx, 340, 170, 600, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd98a' : '#ff8a70';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? '★ VICTORY ★' : 'THE LIGHT GOES OUT', 640, 255);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(G.winReason, 640, 295);
  const accuracy = G.shots ? Math.round((G.hits / G.shots) * 100) : 0;
  const stats = [
    ['Rounds', `${Math.min(G.round, MAX_ROUNDS)} of ${MAX_ROUNDS}`],
    ['Smugglers defeated', `${G.kills} of 6`],
    ['Crew standing', `${living('player').length} of 5`],
    ['Lighthouse rounds held', `${G.holdRounds} of ${HOLD_TO_WIN}`],
    ['Shots landed', `${G.hits}/${G.shots} (${accuracy}%)`],
  ];
  ctx.font = '18px Georgia, serif';
  stats.forEach(([label, value], i) => {
    const y = 350 + i * 36;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232,220,188,0.85)';
    ctx.fillText(label, 620, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(value, 645, y);
    ctx.font = '18px Georgia, serif';
  });
  const pulse = 0.75 + Math.sin(now / 300) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#57e6d9';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R or click Restart to play again', 640, 565);
  ctx.restore();
  ctx.textAlign = 'left';
}
