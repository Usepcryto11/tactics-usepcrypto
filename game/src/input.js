// input.js — mouse and keyboard, translated into game intents.
// One job: turn raw events into tile clicks, button clicks and key verbs.

import { BOARD, VIEW } from './config.js';
import { G } from './state.js';
import { buttonAt } from './render-ui.js';

export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

// handlers: { onTile(tile), onButton(id), onKey(verb), onHover(tile) }
export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(canvas, event);
    const tile = tileFromPoint(p.x, p.y);
    G.hover = tile;
    if (tile) G.cursor = { ...tile };
    handlers.onHover?.(tile, p);
  });
  canvas.addEventListener('mouseleave', () => { G.hover = null; });
  canvas.addEventListener('click', (event) => {
    const p = canvasPoint(canvas, event);
    const button = buttonAt(p.x, p.y);
    if (button) { handlers.onButton(button.id); return; }
    const tile = tileFromPoint(p.x, p.y);
    if (tile) handlers.onTile(tile);
    else handlers.onButton('canvas');
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    };
    if (moves[k]) {
      event.preventDefault();
      const [dx, dy] = moves[k];
      G.cursor = {
        x: Math.max(0, Math.min(BOARD.cols - 1, G.cursor.x + dx)),
        y: Math.max(0, Math.min(BOARD.rows - 1, G.cursor.y + dy)),
      };
      G.hover = { ...G.cursor };
      handlers.onKey('cursor');
      return;
    }
    const verbs = {
      enter: 'confirm-tile', ' ': 'wait', tab: 'cycle', e: 'ability',
      escape: 'cancel', h: 'help', r: 'restart', m: 'sound',
    };
    if (verbs[k]) {
      event.preventDefault();
      handlers.onKey(verbs[k]);
    }
  });
}
