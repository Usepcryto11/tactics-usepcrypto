// render-board.js — the reef at dusk: terrain, tide water, overlays.
// One job: draw the map and everything that lies flat on it.

import { BOARD, COLORS, TERRAIN } from './config.js';
import { G, terrainAt, tide, activeUnit } from './state.js';
import { reachableTiles, attackTiles, key } from './rules.js';

export const tilePx = (x) => BOARD.x + x * BOARD.tile;
export const tilePy = (y) => BOARD.y + y * BOARD.tile;
export const tileCenter = (x, y) => ({
  x: tilePx(x) + BOARD.tile / 2, y: tilePy(y) + BOARD.tile / 2,
});

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic speckle so the sand does not shimmer between frames.
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967295;
}

const SAND = ['#d9b878', '#cfa968', '#e2c184', '#c49f5c'];
const MUD = ['#b08d5a', '#a37f4f', '#bb9866'];

function drawSand(ctx, x, y, px, py, t) {
  ctx.fillStyle = (t === '~' ? MUD : SAND)[Math.floor(hash(x, y, 1) * 3)];
  ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
  ctx.fillStyle = 'rgba(90,64,32,0.35)';
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + hash(x, y, i + 2) * 52;
    const sy = py + 6 + hash(x, y, i + 9) * 52;
    ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, 7); ctx.fill();
  }
  // A shell or two, catching the last light.
  if (hash(x, y, 21) > 0.72) {
    ctx.fillStyle = 'rgba(255,240,214,0.8)';
    ctx.beginPath();
    ctx.arc(px + 14 + hash(x, y, 22) * 36, py + 14 + hash(x, y, 23) * 36, 2.6, 0, 7);
    ctx.fill();
  }
}

function drawShallows(ctx, x, y, px, py, now) {
  const deep = !isFinite(tide().shallowCost);
  const rising = tide().shallowCost === 2;
  const grad = ctx.createLinearGradient(px, py, px, py + BOARD.tile);
  if (deep) { grad.addColorStop(0, '#17557e'); grad.addColorStop(1, '#0d3a63'); }
  else if (rising) { grad.addColorStop(0, '#2b8aa8'); grad.addColorStop(1, '#1c6d92'); }
  else { grad.addColorStop(0, '#57b6bd'); grad.addColorStop(1, '#37919f'); }
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
  // Animated wavelets, offset per tile so the channel breathes.
  ctx.strokeStyle = deep ? 'rgba(190,230,255,0.55)' : 'rgba(235,255,250,0.6)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const wy = py + 14 + row * 18;
    const phase = now / 700 + hash(x, y, row) * 6;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const wx = px + 6 + i * 13;
      const yy = wy + Math.sin(phase + i * 1.4) * 2.4;
      if (i === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }
  if (deep) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEEP', px + 32, py + 58);
  }
}

function drawMangrove(ctx, x, y, px, py) {
  drawSand(ctx, x, y, px, py, 'M');
  ctx.fillStyle = 'rgba(38,84,54,0.35)';
  ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
  // Root knees poking from the mud.
  ctx.strokeStyle = '#4a3626';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const rx = px + 12 + hash(x, y, i + 31) * 40;
    ctx.beginPath();
    ctx.moveTo(rx, py + 56);
    ctx.quadraticCurveTo(rx + 3, py + 44, rx + 7, py + 52);
    ctx.stroke();
  }
  // Trunk and a layered canopy of dusk-green blobs.
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(px + 29, py + 30, 6, 26);
  const blobs = [[32, 22, 21], [18, 30, 14], [46, 30, 15], [32, 12, 13]];
  for (const [bx, by, r] of blobs) {
    const g = ctx.createRadialGradient(px + bx - 5, py + by - 6, 3, px + bx, py + by, r);
    g.addColorStop(0, '#3f8f57');
    g.addColorStop(1, '#1e5c38');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px + bx, py + by, r, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(px + 16 + hash(x, y, i + 41) * 34, py + 8 + hash(x, y, i + 47) * 22, 1.8, 0, 7);
    ctx.fill();
  }
}

function drawReef(ctx, x, y, px, py) {
  drawSand(ctx, x, y, px, py, 'R');
  const rocks = [[20, 44, 17], [42, 40, 20], [32, 24, 15]];
  for (const [rx, ry, r] of rocks) {
    ctx.fillStyle = '#6d6486';
    ctx.beginPath();
    ctx.moveTo(px + rx - r, py + ry + r * 0.55);
    ctx.lineTo(px + rx - r * 0.4, py + ry - r * 0.8);
    ctx.lineTo(px + rx + r * 0.5, py + ry - r * 0.95);
    ctx.lineTo(px + rx + r, py + ry + r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,190,0.35)';
    ctx.beginPath();
    ctx.moveTo(px + rx - r * 0.4, py + ry - r * 0.8);
    ctx.lineTo(px + rx + r * 0.5, py + ry - r * 0.95);
    ctx.lineTo(px + rx + r * 0.2, py + ry - r * 0.1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲ HIGH', px + 32, py + 60);
}

function drawLighthouse(ctx, px, py, now) {
  ctx.fillStyle = '#8a7a63';
  ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(px, py + 50, BOARD.tile, 14);
  // Rotating beam, drawn under the tower so the board stays readable.
  const cx = px + 32, cy = py + 13;
  const ang = now / 2600;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  const beam = ctx.createLinearGradient(0, 0, 190, 0);
  beam.addColorStop(0, 'rgba(255,226,150,0.4)');
  beam.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(190, -26); ctx.lineTo(190, 26);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Striped tower.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f2e7d0' : '#c8433c';
    const w = 22 - i * 2;
    ctx.fillRect(cx - w / 2, py + 16 + i * 11, w, 11);
  }
  ctx.fillStyle = '#33254d';
  ctx.fillRect(cx - 9, py + 6, 18, 11);
  const lamp = ctx.createRadialGradient(cx, cy, 1, cx, cy, 17);
  lamp.addColorStop(0, 'rgba(255,244,190,1)');
  lamp.addColorStop(1, 'rgba(255,210,110,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b1d47';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIGHTHOUSE', cx, py + 63);
}

export function drawBoard(ctx, now) {
  // Board frame with a warm rim, like a chart table at dusk.
  ctx.fillStyle = '#1d1440';
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16,
            BOARD.rows * BOARD.tile + 16, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const px = tilePx(x), py = tilePy(y), t = terrainAt(x, y);
      if (t === '~') drawShallows(ctx, x, y, px, py, now);
      else if (t === 'M') drawMangrove(ctx, x, y, px, py);
      else if (t === 'R') drawReef(ctx, x, y, px, py);
      else if (t === 'L') drawLighthouse(ctx, px, py, now);
      else drawSand(ctx, x, y, px, py, t);
    }
  }

  drawOverlays(ctx, now);

  // Grid lines last, thin and dark, so tiles read at a glance.
  ctx.strokeStyle = 'rgba(36,26,61,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= BOARD.cols; x++) {
    ctx.moveTo(tilePx(x) + 0.5, BOARD.y);
    ctx.lineTo(tilePx(x) + 0.5, BOARD.y + BOARD.rows * BOARD.tile);
  }
  for (let y = 0; y <= BOARD.rows; y++) {
    ctx.moveTo(BOARD.x, tilePy(y) + 0.5);
    ctx.lineTo(BOARD.x + BOARD.cols * BOARD.tile, tilePy(y) + 0.5);
  }
  ctx.stroke();

  // Dusk vignette over the reef.
  const v = ctx.createRadialGradient(406, 392, 260, 406, 392, 620);
  v.addColorStop(0, 'rgba(255,170,90,0.05)');
  v.addColorStop(1, 'rgba(20,10,50,0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.cols * BOARD.tile, BOARD.rows * BOARD.tile);
}

// Move range (teal), weapon range (red rim), path preview, hover frame.
// The overlay is translucent and rim-only where it matters, so the
// terrain and units underneath never disappear.
function drawOverlays(ctx, now) {
  const active = activeUnit();
  if (G.phase !== 'play' || !active || !active.alive) return;
  const isPlayerTurn = active.side === 'player' && !G.busy;

  if (isPlayerTurn && !active.acted) {
    ctx.fillStyle = COLORS.rangeFill;
    ctx.strokeStyle = COLORS.rangeEdge;
    ctx.lineWidth = 2;
    for (const t of attackTiles(active)) {
      ctx.fillRect(tilePx(t.x) + 3, tilePy(t.y) + 3, BOARD.tile - 6, BOARD.tile - 6);
      ctx.strokeRect(tilePx(t.x) + 3.5, tilePy(t.y) + 3.5, BOARD.tile - 7, BOARD.tile - 7);
    }
  }

  if (isPlayerTurn && !active.moved && active.rooted === 0) {
    const reach = reachableTiles(active);
    for (const node of reach.values()) {
      ctx.fillStyle = COLORS.moveFill;
      ctx.fillRect(tilePx(node.x) + 1, tilePy(node.y) + 1, BOARD.tile - 2, BOARD.tile - 2);
      ctx.strokeStyle = COLORS.moveEdge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tilePx(node.x) + 2.5, tilePy(node.y) + 2.5, BOARD.tile - 5, BOARD.tile - 5);
      const c = tileCenter(node.x, node.y);
      ctx.fillStyle = 'rgba(230,255,250,0.9)';
      ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, 7); ctx.fill();
    }
    // Path preview to the hovered reachable tile.
    const hover = G.hover;
    if (hover && reach.has(key(hover.x, hover.y))) {
      const path = reach.get(key(hover.x, hover.y)).path;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 4;
      ctx.setLineDash([2, 7]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      path.forEach((p, i) => {
        const c = tileCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Active unit marker: a pulsing gold ring.
  const c = tileCenter(active.px, active.py);
  const pulse = 24 + Math.sin(now / 260) * 2.5;
  ctx.strokeStyle = active.side === 'player' ? '#ffd98a' : '#ff8a70';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c.x, c.y + 4, pulse, 0, 7); ctx.stroke();

  if (G.hover && G.phase === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(tilePx(G.hover.x) + 1.5, tilePy(G.hover.y) + 1.5,
                   BOARD.tile - 3, BOARD.tile - 3);
  }
  // Keyboard cursor, dashed gold.
  ctx.strokeStyle = 'rgba(244,196,106,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(tilePx(G.cursor.x) + 5.5, tilePy(G.cursor.y) + 5.5,
                 BOARD.tile - 11, BOARD.tile - 11);
  ctx.setLineDash([]);
}

export function terrainLabel(x, y) {
  const t = terrainAt(x, y);
  return t ? TERRAIN[t].name : '';
}
