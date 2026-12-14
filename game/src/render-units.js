// render-units.js — the two crews, drawn as distinct silhouettes.
// One job: make every class recognisable at a glance, with HP and status.

import { BOARD, COLORS } from './config.js';
import { G } from './state.js';
import { tileCenter, roundRect } from './render-board.js';

const SKIN = ['#c98a5a', '#a96f42', '#e0aa76', '#8a5a36', '#d29a68'];

function skinFor(unit) {
  let h = 0;
  for (const ch of unit.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SKIN[h % SKIN.length];
}

// Cloak + head shared by everyone; hat and weapon carry the class.
function drawBody(ctx, unit, cx, cy, bob) {
  const main = unit.side === 'player' ? COLORS.player : COLORS.enemy;
  const dark = unit.side === 'player' ? COLORS.playerDark : COLORS.enemyDark;
  // Soft shadow and side ring on the ground.
  ctx.fillStyle = 'rgba(20,12,40,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 17, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#57e6d9' : '#ff7a5c';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 18, 7, 0, 0, 7); ctx.stroke();
  // Cloak.
  const grad = ctx.createLinearGradient(cx, cy - 8, cx, cy + 24);
  grad.addColorStop(0, main);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 24);
  ctx.quadraticCurveTo(cx - 14, cy - 4, cx - 6, cy - 10 + bob);
  ctx.lineTo(cx + 6, cy - 10 + bob);
  ctx.quadraticCurveTo(cx + 14, cy - 4, cx + 13, cy + 24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,40,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Sash in the crew colour's complement.
  ctx.strokeStyle = unit.side === 'player' ? '#ffd98a' : '#2b1d47';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 4 + bob);
  ctx.lineTo(cx + 8, cy + 12 + bob);
  ctx.stroke();
  // Head.
  ctx.fillStyle = skinFor(unit);
  ctx.beginPath(); ctx.arc(cx, cy - 16 + bob, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,40,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHat(ctx, unit, cx, cy, bob) {
  const y = cy - 20 + bob;
  ctx.fillStyle = unit.side === 'player' ? '#e8cf8f' : '#33254d';
  if (unit.glyph === 'captain') {
    // Broad captain's hat with a red plume.
    ctx.beginPath(); ctx.ellipse(cx, y + 2, 13, 4, 0, 0, 7); ctx.fill();
    ctx.fillRect(cx - 7, y - 6, 14, 8);
    ctx.strokeStyle = '#ff5c48';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 6, y - 6);
    ctx.quadraticCurveTo(cx + 15, y - 14, cx + 12, y - 3);
    ctx.stroke();
  } else if (unit.side === 'player') {
    // Woven conical fisher hat.
    ctx.beginPath();
    ctx.moveTo(cx - 13, y + 3); ctx.lineTo(cx, y - 8); ctx.lineTo(cx + 13, y + 3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,40,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    // Smuggler headscarf knot.
    ctx.beginPath(); ctx.arc(cx, y + 1, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9, y, 18, 3);
    ctx.beginPath(); ctx.arc(cx + 9, y - 2, 3, 0, 7); ctx.fill();
  }
}

function drawWeapon(ctx, unit, cx, cy, bob, now) {
  const dir = unit.side === 'player' ? 1 : -1;
  ctx.lineCap = 'round';
  switch (unit.glyph) {
    case 'spear': {
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + dir * 10, cy + 20); ctx.lineTo(cx + dir * 17, cy - 24 + bob); ctx.stroke();
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath();
      ctx.moveTo(cx + dir * 17, cy - 32 + bob);
      ctx.lineTo(cx + dir * 13, cy - 21 + bob);
      ctx.lineTo(cx + dir * 21, cy - 21 + bob);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'net': {
      ctx.strokeStyle = 'rgba(240,230,200,0.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx + dir * 15, cy + 2 + bob, 10, 0, 7); ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 15 + i * 6, cy - 7 + bob);
        ctx.lineTo(cx + dir * 15 + i * 6, cy + 11 + bob);
        ctx.moveTo(cx + dir * 6, cy + 2 + bob + i * 6);
        ctx.lineTo(cx + dir * 24, cy + 2 + bob + i * 6);
        ctx.stroke();
      }
      break;
    }
    case 'tide': {
      // A conch staff with a swirling water orb.
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + dir * 11, cy + 22); ctx.lineTo(cx + dir * 14, cy - 18 + bob); ctx.stroke();
      const orb = ctx.createRadialGradient(cx + dir * 14, cy - 24 + bob, 1, cx + dir * 14, cy - 24 + bob, 9);
      orb.addColorStop(0, 'rgba(190,245,255,1)');
      orb.addColorStop(1, 'rgba(46,160,220,0.15)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(cx + dir * 14, cy - 24 + bob, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx + dir * 14, cy - 24 + bob, 5, now / 300, now / 300 + 4); ctx.stroke();
      break;
    }
    case 'kite': {
      // Bow in hand, fighting kite dancing above on its string.
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx + dir * 13, cy + 2 + bob, 13, -1.2, 1.2, dir < 0); ctx.stroke();
      const kx = cx + Math.sin(now / 500 + cx) * 5, ky = cy - 44 + Math.cos(now / 420 + cy) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx + dir * 10, cy - 4 + bob); ctx.lineTo(kx, ky + 8); ctx.stroke();
      ctx.fillStyle = '#f4c46a';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 10); ctx.lineTo(kx + 8, ky); ctx.lineTo(kx, ky + 11); ctx.lineTo(kx - 8, ky);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8433c';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 10); ctx.lineTo(kx + 8, ky); ctx.lineTo(kx, ky);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'lantern': {
      const lx = cx + dir * 16, ly = cy - 2 + bob;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 22);
      glow.addColorStop(0, 'rgba(255,232,160,0.95)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, ly, 22, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + dir * 8, cy - 8 + bob); ctx.lineTo(lx, ly - 9); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      roundRect(ctx, lx - 5, ly - 8, 10, 15, 3); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    }
    case 'cutlass': case 'captain': {
      ctx.strokeStyle = '#e8edf4'; ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 11, cy + 8 + bob);
      ctx.quadraticCurveTo(cx + dir * 24, cy - 2 + bob, cx + dir * 22, cy - 16 + bob);
      ctx.stroke();
      ctx.strokeStyle = '#f4c46a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx + dir * 8, cy + 12 + bob); ctx.lineTo(cx + dir * 14, cy + 5 + bob); ctx.stroke();
      break;
    }
    case 'harpoon': {
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + dir * 8, cy + 18); ctx.lineTo(cx + dir * 20, cy - 20 + bob); ctx.stroke();
      ctx.fillStyle = '#cfd8e4';
      ctx.beginPath();
      ctx.moveTo(cx + dir * 20, cy - 28 + bob);
      ctx.lineTo(cx + dir * 15, cy - 17 + bob);
      ctx.lineTo(cx + dir * 24, cy - 16 + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(240,230,200,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 18, cy - 16 + bob);
      ctx.quadraticCurveTo(cx + dir * 4, cy + 2, cx - dir * 6, cy + 14);
      ctx.stroke();
      break;
    }
    case 'lookout': {
      ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx + dir * 13, cy + 2 + bob, 13, -1.2, 1.2, dir < 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 13 + Math.cos(-1.2) * 13 * dir, cy + 2 + bob + Math.sin(-1.2) * 13);
      ctx.lineTo(cx + dir * 13 + Math.cos(1.2) * 13 * dir, cy + 2 + bob + Math.sin(1.2) * 13);
      ctx.stroke();
      break;
    }
    case 'powder': {
      // A powder keg at his feet, fuse lit.
      ctx.fillStyle = '#7a5230';
      roundRect(ctx, cx + dir * 9 - 7, cy + 8, 14, 16, 4); ctx.fill();
      ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 9 - 7, cy + 13); ctx.lineTo(cx + dir * 9 + 7, cy + 13);
      ctx.moveTo(cx + dir * 9 - 7, cy + 20); ctx.lineTo(cx + dir * 9 + 7, cy + 20);
      ctx.stroke();
      ctx.fillStyle = Math.sin(now / 90) > 0 ? '#ffd98a' : '#ff8a50';
      ctx.beginPath(); ctx.arc(cx + dir * 9, cy + 5, 2.6, 0, 7); ctx.fill();
      break;
    }
    default: break;
  }
}

function drawStatus(ctx, unit, cx, cy, now) {
  // HP bar with numbers, readable when the screenshot is shrunk.
  const w = 40, x = cx - w / 2, y = cy - 38;
  ctx.fillStyle = 'rgba(16,10,36,0.82)';
  roundRect(ctx, x - 1, y - 1, w + 2, 9, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.28 ? '#f4c46a' : '#ff5c48';
  if (frac > 0) { roundRect(ctx, x, y, Math.max(4, w * frac), 7, 3); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.max(0, unit.hp)}`, cx, y + 7);
  // Name plate under the feet.
  ctx.font = 'bold 11px Georgia, serif';
  const label = unit.name.replace('Capt. ', '');
  const tw = ctx.measureText(label).width + 10;
  ctx.fillStyle = unit.side === 'player' ? 'rgba(10,64,60,0.85)' : 'rgba(90,22,20,0.85)';
  roundRect(ctx, cx - tw / 2, cy + 25, tw, 14, 6); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.fillText(label, cx, cy + 36);
  // Status badges: rooted net, flare mark, spent turn.
  if (unit.rooted > 0) {
    ctx.strokeStyle = 'rgba(240,230,200,0.95)';
    ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 9 - 6, cy + 22);
      ctx.lineTo(cx + i * 9 + 6, cy - 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText('ROOTED', cx, cy - 42);
  }
  if (unit.marked > 0) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('✦', cx + 20, cy - 30 + Math.sin(now / 200) * 2);
  }
  if (unit.acted && G.phase === 'play') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('✓', cx - 21, cy - 28);
  }
}

export function drawUnits(ctx, now) {
  // Back rows first so front units overlap naturally.
  const sorted = [...G.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    const c = tileCenter(unit.px, unit.py);
    const bob = Math.sin(now / 480 + unit.x * 1.7 + unit.y) * 1.4;
    const spent = unit.acted && G.phase === 'play';
    ctx.save();
    if (spent) ctx.globalAlpha = 0.62;
    drawBody(ctx, unit, c.x, c.y, bob);
    drawWeapon(ctx, unit, c.x, c.y, bob, now);
    drawHat(ctx, unit, c.x, c.y, bob);
    ctx.restore();
    drawStatus(ctx, unit, c.x, c.y, now);
  }
  // Fallen markers: a small crossed lantern / broken cutlass on the sand.
  for (const unit of G.units.filter((u) => !u.alive)) {
    const c = tileCenter(unit.x, unit.y);
    ctx.strokeStyle = 'rgba(40,26,50,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x - 8, c.y - 8); ctx.lineTo(c.x + 8, c.y + 8);
    ctx.moveTo(c.x + 8, c.y - 8); ctx.lineTo(c.x - 8, c.y + 8);
    ctx.stroke();
  }
}

// Projectiles and floating combat text — the "why did that miss" layer.
export function drawEffects(ctx, now) {
  G.projectiles = G.projectiles.filter((p) => now - p.born < p.dur);
  for (const p of G.projectiles) {
    const t = (now - p.born) / p.dur;
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * 34;
    ctx.strokeStyle = p.kind === 'net' ? 'rgba(240,230,200,0.95)' : '#ffe9a8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - (p.x1 - p.x0) * 0.06, y - (p.y1 - p.y0) * 0.06 + 4);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
  }
  G.floaters = G.floaters.filter((f) => now - f.born < 1500);
  for (const f of G.floaters) {
    const t = (now - f.born) / 1500;
    const c = tileCenter(f.x, f.y);
    const y = c.y - 44 - t * 34;
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(16,10,36,0.9)';
    ctx.strokeText(f.text, c.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, c.x, y);
    ctx.globalAlpha = 1;
  }
}

export { BOARD };
