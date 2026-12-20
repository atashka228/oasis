'use strict';
// Процедурная пиксельная графика: персонажи, машины, порталы, ключи.

const PAL = {
  hero:   { hair: '#2b1a0e', skin: '#e8b48a', body: '#2bd9ff', legs: '#1b2a5c', visor: '#ff2bd6' },
  iskra:  { hair: '#ff5c3b', skin: '#f0c29a', body: '#ffd35c', legs: '#3b2b5c', visor: '#5cffb0' },
  helio:  { hair: '#d0d0e0', skin: '#c0c0d0', body: '#e0e0f0', legs: '#8a8aa0', visor: '#ff2020' },
  old:    { hair: '#e0e0e0', skin: '#d8a880', body: '#5c8a3b', legs: '#4a3a2a', visor: null },
  keeper: { hair: '#7b5cff', skin: '#9fe8ff', body: '#3b2b8a', legs: '#2b1b5c', visor: '#ffd35c' },
};
const KEY_COLORS = { ruby: '#ff3b5c', sapphire: '#3b8bff', diamond: '#e8f6ff' };
const KEY_NAMES = { ruby: 'Рубиновый', sapphire: 'Сапфировый', diamond: 'Алмазный' };

// Персонаж 8x12, (x, y) — точка между ступнями.
function drawChar(x, y, dir, frame, pal, g = ctx) {
  const bx = Math.round(x - 4), by = Math.round(y - 12);
  rect(bx + 1, by + 11, 6, 2, 'rgba(0,0,0,0.35)', g);
  const step = frame % 2;
  rect(bx + 2, by + 8, 2, step ? 3 : 4, pal.legs, g);
  rect(bx + 4, by + 8, 2, step ? 4 : 3, pal.legs, g);
  rect(bx + 1, by + 5, 6, 4, pal.body, g);
  rect(bx + (step ? 0 : 7), by + 6, 1, 2, pal.skin, g);
  rect(bx + 2, by + 1, 4, 4, pal.skin, g);
  if (dir === 'up') { rect(bx + 2, by, 4, 4, pal.hair, g); return; }
  rect(bx + 2, by, 4, 2, pal.hair, g);
  if (dir === 'down') {
    if (pal.visor) rect(bx + 2, by + 2, 4, 1, pal.visor, g);
    else { rect(bx + 2, by + 2, 1, 1, '#111', g); rect(bx + 5, by + 2, 1, 1, '#111', g); }
  } else {
    const ex = dir === 'left' ? bx + 2 : bx + 4;
    rect(ex, by + 2, 2, 1, pal.visor || '#111', g);
    rect(dir === 'left' ? bx + 5 : bx + 2, by + 1, 1, 3, pal.hair, g);
  }
}

// Машина сверху 10x16, (x, y) — центр на экране.
function drawCar(x, y, color, o = {}, g = ctx) {
  const bx = Math.round(x - 5), by = Math.round(y - 8);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  rect(bx + 1, by + 2, 10, 15, 'rgba(0,0,0,0.3)', g);
  rect(bx, by + 1, 10, 14, color, g);
  rect(bx + 1, by, 8, 16, color, g);
  rect(bx + 2, by + 3, 6, 3, '#0d1838', g);   // лобовое стекло
  rect(bx + 2, by + 10, 6, 2, '#0d1838', g);  // заднее
  rect(bx + 1, by, 2, 1, '#fff6a0', g);       // фары
  rect(bx + 7, by, 2, 1, '#fff6a0', g);
  rect(bx + 1, by + 15, 2, 1, o.brake ? '#ff2020' : '#802020', g);
  rect(bx + 7, by + 15, 2, 1, o.brake ? '#ff2020' : '#802020', g);
  rect(bx - 1, by + 2, 1, 3, '#111', g); rect(bx + 10, by + 2, 1, 3, '#111', g);
  rect(bx - 1, by + 11, 1, 3, '#111', g); rect(bx + 10, by + 11, 1, 3, '#111', g);
  if (o.boost) { rect(bx + 3, by + 16, 4, 2 + (Game.t * 30 & 1), '#ffb020', g); }
  g.globalAlpha = 1;
}

// Портал 16x16 с вращающимися огоньками.
function drawPortal(cx, cy, color, locked, t) {
  rect(cx - 8, cy - 3, 16, 7, 'rgba(0,0,0,0.4)');
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = t * (locked ? 0.4 : 2) + i / n * Math.PI * 2;
    const px = cx + Math.cos(a) * 7, py = cy - 6 + Math.sin(a) * 7;
    rect(px - 1, py - 1, 2, 2, locked ? '#4a4460' : color);
  }
  if (locked) {
    rect(cx - 3, cy - 8, 6, 5, '#8a84a0'); rect(cx - 2, cy - 11, 4, 3, '#8a84a0'); rect(cx - 1, cy - 10, 2, 2, '#2a2440');
  } else {
    const p = 2 + Math.sin(t * 4) * 1.5;
    rect(cx - p, cy - 6 - p, p * 2, p * 2, '#ffffff');
  }
}

// Фрагмент в испытаниях: пульсирующий ореол, кристалл и вращающийся блик — видно издалека.
function drawFragGem(x, y, t, g = ctx) {
  const p = (Math.sin(t * 4) + 1) / 2;
  g.fillStyle = 'rgba(201,184,255,' + (0.18 + p * 0.22) + ')';
  g.beginPath(); g.arc(Math.round(x), Math.round(y), 8 + p * 5, 0, Math.PI * 2); g.fill();
  [1, 3, 5, 7, 5, 3, 1].forEach((w, i) => rect(x - (w >> 1), y - 3 + i, w, 1, i === 3 ? '#ffffff' : '#c9b8ff', g));
  const a = t * 3, d = 6 + p * 3;
  rect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1, 1, '#ffffff', g);
  rect(x - Math.cos(a) * d, y - Math.sin(a) * d, 1, 1, '#ffffff', g);
}

function drawKey(x, y, color, g = ctx) {
  rect(x, y, 4, 4, color, g); rect(x + 1, y + 1, 2, 2, '#05030c', g);
  rect(x + 4, y + 1, 5, 2, color, g); rect(x + 7, y + 3, 1, 2, color, g); rect(x + 5, y + 3, 1, 1, color, g);
}
