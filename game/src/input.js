// Mouse and keyboard input. Converts pointer positions to board tiles and
// forwards semantic events; main.js decides what they mean in each mode.

import { BOARD_COLS, BOARD_ROWS, BOARD_X, BOARD_Y, CANVAS_H, CANVAS_W, TILE_PX } from './config.js';

export function pointerToTile(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (CANVAS_W / rect.width);
  const py = (event.clientY - rect.top) * (CANVAS_H / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE_PX);
  const y = Math.floor((py - BOARD_Y) / TILE_PX);
  if (x < 0 || y < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) return null;
  return { x, y };
}

export function attachBoardInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    handlers.onHoverTile(pointerToTile(canvas, event));
  });
  canvas.addEventListener('mouseleave', () => handlers.onHoverTile(null));
  canvas.addEventListener('click', (event) => {
    const tile = pointerToTile(canvas, event);
    if (tile) handlers.onClickTile(tile);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(key)) event.preventDefault();
    handlers.onKey(key);
  });
}
