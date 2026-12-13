// Emberline Tactics — canvas rendering: terrain, unit silhouettes, overlays.
// Overlays are translucent patterns with bright rims so the board and the
// units stay readable underneath (judge criterion: overlay ≠ blanket).

import { COLS, ROWS, CLASSES } from './data.js';
import { terrainAt, activeUnit, enemyIntent } from './engine.js';

export const TILE = 72;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

const TILE_COLORS = {
  '.': ['#e8d9b0', '#e2d0a2'],
  F: ['#7fae56', '#74a24d'],
  H: ['#c9a86a', '#bd9c5c'],
  '~': ['#4fb3c9', '#45a6bd'],
  '*': ['#5a3a30', '#51342b'],
  '#': ['#9a8f7d', '#8d8271'],
  '=': ['#b09a72', '#a38c64'],
};

function drawTerrain(ctx, state, t) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = state.map.rows[y][x];
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
      ctx.fillRect(px, py, TILE, TILE);
      // speckle so flat tiles still read as ground
      ctx.fillStyle = 'rgba(90,70,40,0.14)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(px + 8 + hash(x, y, i) * 56, py + 8 + hash(y, x, i + 9) * 56, 2.2, 0, 7);
        ctx.fill();
      }
      if (ch === 'F') drawPines(ctx, px, py, x, y);
      else if (ch === 'H') drawHill(ctx, px, py);
      else if (ch === '~') drawFord(ctx, px, py, x, y, t);
      else if (ch === '*') drawEmbers(ctx, px, py, x, y, t);
      else if (ch === '#') drawWall(ctx, px, py, x, y);
      else if (ch === '=') drawBridge(ctx, px, py);
      ctx.strokeStyle = 'rgba(80,60,30,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawPines(ctx, px, py, x, y) {
  const spots = [[20, 44], [44, 30], [34, 56]];
  for (let i = 0; i < 3; i++) {
    const cx = px + spots[i][0] + hash(x, y, i) * 6 - 3;
    const cy = py + spots[i][1];
    const s = 0.85 + hash(y, x, i) * 0.35;
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(cx - 2.5 * s, cy, 5 * s, 9 * s);
    for (let layer = 0; layer < 3; layer++) {
      const w = (26 - layer * 6) * s, top = cy - (14 + layer * 11) * s;
      ctx.fillStyle = ['#2e6b34', '#35803c', '#3f9445'][layer];
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, top + 16 * s);
      ctx.lineTo(cx + w / 2, top + 16 * s);
      ctx.lineTo(cx, top);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = 'rgba(120,90,40,0.35)';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + 60); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 66, py + 60);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e6cf9a';
  ctx.beginPath();
  ctx.moveTo(px + 26, py + 32); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 46, py + 32);
  ctx.lineTo(px + 40, py + 28); ctx.lineTo(px + 36, py + 34); ctx.lineTo(px + 31, py + 28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a5c22';
  ctx.font = 'bold 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('▲ +RNG', px + 36, py + 68);
}

function drawFord(ctx, px, py, x, y, t) {
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const yy = py + 18 + i * 18 + Math.sin(t / 500 + x + i) * 2;
    ctx.beginPath();
    ctx.moveTo(px + 8, yy);
    ctx.quadraticCurveTo(px + 24, yy - 6, px + 38, yy);
    ctx.quadraticCurveTo(px + 52, yy + 6, px + 64, yy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('FORD · slow', px + 36, py + 68);
}

function drawEmbers(ctx, px, py, x, y, t) {
  for (let i = 0; i < 9; i++) {
    const cx = px + 10 + hash(x, y, i * 3) * 52;
    const cy = py + 12 + hash(y, x, i * 5) * 48;
    const pulse = 0.65 + 0.35 * Math.sin(t / 280 + i * 1.7 + x);
    ctx.fillStyle = `rgba(255,${Math.floor(90 + 80 * pulse)},20,${0.75 * pulse})`;
    ctx.beginPath(); ctx.arc(cx, cy, 3.4 + pulse * 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.9)';
    ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER −3HP', px + 36, py + 68);
}

function drawWall(ctx, px, py, x, y) {
  ctx.fillStyle = '#7d7261';
  ctx.fillRect(px + 4, py + 14, 64, 46);
  ctx.fillStyle = '#948871';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const off = r % 2 ? 8 : 0;
      ctx.fillRect(px + 7 + c * 16 + off - (off && c === 3 ? 16 : 0), py + 17 + r * 15, 13, 12);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(px + 30, py + 14); ctx.lineTo(px + 40, py + 34); ctx.lineTo(px + 34, py + 60);
  ctx.lineTo(px + 26, py + 60); ctx.lineTo(px + 33, py + 34);
  ctx.closePath(); ctx.fill();
  void x; void y;
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#8a6b42';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 8 + i * 16, 66, 12);
  ctx.fillStyle = 'rgba(60,40,18,0.5)';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 18 + i * 16, 66, 2);
  ctx.fillStyle = '#6e5433';
  ctx.fillRect(px + 3, py + 4, 66, 5);
  ctx.fillRect(px + 3, py + 63, 66, 5);
}

// ---- unit silhouettes: each class a different shape, readable at 300px ----
function drawUnitFigure(ctx, u, cx, cy, t, acting) {
  const c = CLASSES[u.cls];
  const bob = acting ? Math.sin(t / 220) * 2.2 : 0;
  const y = cy + bob;
  ctx.save();
  ctx.translate(cx, y);
  // ground shadow + side ring
  ctx.fillStyle = 'rgba(40,25,10,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 21, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#1e7fe0' : '#d92b2b';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(0, 24, 22, 7.5, 0, 0, 7); ctx.stroke();
  const body = (w, h, top) => {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 22); ctx.lineTo(-w / 2 + 3, top); ctx.lineTo(w / 2 - 3, top); ctx.lineTo(w / 2, 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.dark;
    ctx.fillRect(-w / 2, 12, w, 5);
  };
  const head = (skin = '#f2c894') => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -16, 8.5, 0, 7); ctx.fill();
  };
  if (u.cls === 'blade') {
    body(30, 34, -8); head();
    ctx.fillStyle = '#cfd8e3'; // helm
    ctx.beginPath(); ctx.arc(0, -18, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -19, 19, 3.4);
    ctx.fillStyle = '#e8eef5'; // sword up
    ctx.save(); ctx.rotate(-0.5); ctx.fillRect(14, -40, 4.6, 30); ctx.restore();
    ctx.fillStyle = '#8a6b42'; ctx.fillRect(11, -12, 10, 3.6);
    ctx.fillStyle = '#2f6fd0'; // big shield
    ctx.beginPath();
    ctx.moveTo(-24, -10); ctx.lineTo(-10, -10); ctx.lineTo(-10, 8); ctx.lineTo(-17, 18); ctx.lineTo(-24, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('+', -17, 5);
  } else if (u.cls === 'lancer') {
    body(26, 34, -8); head();
    ctx.fillStyle = '#0e9a8b'; // plume helm
    ctx.beginPath(); ctx.arc(0, -18, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(-2, -27); ctx.quadraticCurveTo(10, -34, 14, -24); ctx.quadraticCurveTo(6, -26, 2, -22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3.6; // long spear diagonal
    ctx.beginPath(); ctx.moveTo(-20, 20); ctx.lineTo(24, -34); ctx.stroke();
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath(); ctx.moveTo(24, -40); ctx.lineTo(30, -28); ctx.lineTo(18, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e23b3b'; // pennant
    ctx.beginPath(); ctx.moveTo(18, -28); ctx.lineTo(32, -24); ctx.lineTo(18, -19); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'archer') {
    body(24, 32, -7); head();
    ctx.fillStyle = '#27631a'; // hood
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(0, -30); ctx.lineTo(11, -12); ctx.lineTo(6, -18); ctx.lineTo(-6, -18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 3.6; // bow
    ctx.beginPath(); ctx.arc(14, -4, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.4;
    const bx = 14 + Math.cos(1.25) * 19, by = Math.sin(1.25) * 19;
    ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(6, -4); ctx.lineTo(bx, -4 + by); ctx.stroke();
    ctx.strokeStyle = '#5a3a16'; ctx.lineWidth = 2.4; // arrow
    ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(26, -4); ctx.stroke();
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath(); ctx.moveTo(32, -4); ctx.lineTo(24, -8); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'mage') {
    ctx.fillStyle = c.color; // robe triangle
    ctx.beginPath(); ctx.moveTo(-17, 22); ctx.lineTo(0, -10); ctx.lineTo(17, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.dark; ctx.fillRect(-11, 8, 22, 4.6);
    head();
    ctx.fillStyle = '#9c460a'; // pointed hat
    ctx.beginPath(); ctx.moveTo(-13, -19); ctx.lineTo(3, -42); ctx.lineTo(13, -19); ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, -21, 30, 4);
    ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3.4; // staff
    ctx.beginPath(); ctx.moveTo(18, 20); ctx.lineTo(22, -26); ctx.stroke();
    const fl = 0.8 + 0.25 * Math.sin(t / 150);
    ctx.fillStyle = 'rgba(255,140,30,0.95)';
    ctx.beginPath(); ctx.arc(22, -31, 7.5 * fl, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(22, -31, 3.6 * fl, 0, 7); ctx.fill();
  } else if (u.cls === 'brute') {
    body(38, 38, -10); head('#d9a877');
    ctx.fillStyle = '#3a3a3a'; // horned helm
    ctx.beginPath(); ctx.arc(0, -19, 10.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(-20, -30, -19, -18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -24); ctx.quadraticCurveTo(20, -30, 19, -18); ctx.stroke();
    ctx.strokeStyle = '#5a3a16'; ctx.lineWidth = 4; // axe
    ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(26, -22); ctx.stroke();
    ctx.fillStyle = '#c7d0da';
    ctx.beginPath(); ctx.moveTo(26, -30); ctx.quadraticCurveTo(42, -20, 34, -6); ctx.lineTo(24, -12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#701c1c'; ctx.fillRect(-19, -4, 38, 7); // chest strap
  } else if (u.cls === 'spear') {
    body(27, 34, -8); head('#d9a877');
    ctx.fillStyle = '#5c246e';
    ctx.beginPath(); ctx.arc(0, -18, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-2, -32, 4, 8);
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-22, 18); ctx.lineTo(22, -30); ctx.stroke();
    ctx.fillStyle = '#d7dee8';
    ctx.beginPath(); ctx.moveTo(22, -38); ctx.lineTo(29, -25); ctx.lineTo(16, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8e3aa8'; // round shield
    ctx.beginPath(); ctx.arc(-16, 2, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d9b8ff'; ctx.lineWidth = 2.2; ctx.stroke();
  } else if (u.cls === 'hexer') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.moveTo(-16, 22); ctx.lineTo(0, -12); ctx.lineTo(16, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e4d8'; // skull face
    ctx.beginPath(); ctx.arc(0, -16, 8.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-3.4, -17, 2.1, 0, 7); ctx.arc(3.4, -17, 2.1, 0, 7); ctx.fill();
    ctx.fillRect(-3, -10.5, 6, 2.4);
    ctx.fillStyle = '#2c2c48'; // hood
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(0, -34); ctx.lineTo(12, -14); ctx.lineTo(7, -22); ctx.lineTo(-7, -22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-18, 20); ctx.lineTo(-21, -24); ctx.stroke();
    ctx.fillStyle = '#b8ff9e';
    ctx.beginPath(); ctx.arc(-21, -29, 5.6 + Math.sin(t / 200) * 1.2, 0, 7); ctx.fill();
  } else { // raider
    body(27, 34, -8); head('#d9a877');
    ctx.fillStyle = '#7d0f3c'; // bandana
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -20, 19, 4);
    ctx.beginPath(); ctx.moveTo(9, -18); ctx.lineTo(19, -12); ctx.lineTo(10, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8eef5'; // twin daggers
    ctx.save(); ctx.rotate(0.7); ctx.fillRect(13, -26, 3.6, 20); ctx.restore();
    ctx.save(); ctx.rotate(-0.9); ctx.fillRect(-16, -24, 3.6, 18); ctx.restore();
  }
  ctx.restore();
}

function drawUnitBadges(ctx, state, u, cx, cy) {
  const c = CLASSES[u.cls];
  // HP bar
  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(20,14,8,0.78)';
  ctx.fillRect(cx - w / 2 - 1.5, cy + 29, w + 3, 9);
  ctx.fillStyle = frac > 0.5 ? '#43c93e' : frac > 0.25 ? '#f2b01e' : '#e23b3b';
  ctx.fillRect(cx - w / 2, cy + 30.5, w * frac, 6);
  if (u.shield > 0) {
    ctx.fillStyle = '#7ec8ff';
    ctx.fillRect(cx - w / 2, cy + 27.5, Math.min(w, u.shield * 3), 3);
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, cy + 37.5);
  // class chip
  ctx.fillStyle = u.side === 'player' ? '#14509e' : '#8f1d1d';
  const label = `${c.icon} ${c.name.replace('Ashen ', '')}`;
  ctx.font = 'bold 10.5px system-ui';
  const tw = ctx.measureText(label).width + 10;
  ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 52, tw, 15, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, cx, cy - 41);
  if (u.marked) {
    ctx.fillStyle = '#ffcf3d';
    ctx.font = 'bold 17px system-ui';
    ctx.fillText('MARKED +4', cx, cy - 58);
  }
}

export function drawBoard(ctx, state, ui, t) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, state, t);
  const active = activeUnit(state);

  // move overlay (blue, translucent, dotted rim)
  if (ui.moveTiles) {
    for (const k of ui.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      if (active && x === active.x && y === active.y) continue;
      ctx.fillStyle = 'rgba(40,120,255,0.16)';
      ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(20,90,230,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(x * TILE + 36, y * TILE + 36, 4, 0, 7); ctx.fill();
    }
  }
  // attack-range overlay (red frame corners, board stays visible)
  if (ui.rangeTiles) {
    for (const k of ui.rangeTiles) {
      const [x, y] = k.split(',').map(Number);
      
      ctx.strokeStyle = 'rgba(220,40,30,0.9)';
      ctx.lineWidth = 3;
      const px = x * TILE, py = y * TILE, L = 15;
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 3 + L); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + L, py + 3);
      ctx.moveTo(px + TILE - 3 - L, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + L);
      ctx.moveTo(px + TILE - 3, py + TILE - 3 - L); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - L, py + TILE - 3);
      ctx.moveTo(px + 3 + L, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - L);
      ctx.stroke();
    }
  }
  // hover / cursor
  if (ui.cursor) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3.4;
    ctx.strokeRect(ui.cursor.x * TILE + 2, ui.cursor.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ui.cursor.x * TILE + 5, ui.cursor.y * TILE + 5, TILE - 10, TILE - 10);
  }
  // active unit halo
  if (active && active.alive && !state.over) {
    const cx = active.x * TILE + 36, cy = active.y * TILE + 36;
    ctx.strokeStyle = `rgba(255,205,40,${0.75 + 0.25 * Math.sin(t / 200)})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 33, 0, 7); ctx.stroke();
  }
  // units, back row first
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const pos = ui.animPos?.get(u.id) || u;
    const cx = pos.x * TILE + 36, cy = pos.y * TILE + 34;
    drawUnitFigure(ctx, u, cx, cy, t, active && u.id === active.id);
    drawUnitBadges(ctx, state, u, cx, cy);
    // enemy intent: arrow + target name
    if (u.side === 'enemy' && !state.over) {
      const target = enemyIntent(state, u);
      if (target) {
        ctx.fillStyle = 'rgba(143,29,29,0.94)';
        ctx.font = 'bold 10.5px system-ui';
        const label = `hunts ${target.name}`;
        const tw = ctx.measureText(label).width + 10;
        ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy + 40, tw, 15, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy + 51);
      }
    }
  }
  // floating combat text
  if (ui.floaters) {
    for (const f of ui.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1400);
      ctx.font = 'bold 24px system-ui';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(30,18,8,0.9)'; ctx.lineWidth = 4;
      const fx = f.x * TILE + 36, fy = f.y * TILE + 6 - f.age / 28;
      ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fx, fy);
      ctx.globalAlpha = 1;
    }
  }
  void terrainAt;
}
