// All drawing: terrain, unit silhouettes, range overlays, turn-order strip,
// forecast panel and screens. Reads state, never mutates it.
import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, TERRAIN, tileCenter } from './config.js';
import { MAPS } from './maps.js';
import { DIFFICULTIES } from './campaign.js';

const CLASS_GLYPH = { knight: 'K', lancer: 'L', archer: 'A', mage: 'M', cleric: 'C', brute: 'B', stinger: 'S', hexer: 'H', skitter: 'W', warlord: '★' };

const INK = '#f3e9d2';
const DIM = '#b8a888';
const PANEL = 'rgba(24,20,32,0.92)';
const GOLD = '#e8c15a';

function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(232,193,90,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size = 15, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size = 14, color = DIM, lineH = 19) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' '); let line = ''; let yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { text(ctx, line, x, yy, size, color); yy += lineH; line = ''; }
    line += w + ' ';
  }
  if (line) text(ctx, line.trim(), x, yy, size, color);
  return yy + lineH;
}

// ---------- terrain ----------
function drawTile(ctx, state, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = state.grid[y][x];
  const checker = (x + y) % 2 === 0;
  // Each mission has its own light (maps.js theme): dawn fields, burning
  // wood, stone court, first sunrise — same terrain rules, new mood.
  const themeTiles = state.map && state.map.theme && state.map.theme.tiles;
  const themed = themeTiles && themeTiles[ch];
  const base = themed ? themed[checker ? 0 : 1]
    : { '.': checker ? '#64824a' : '#587440', '=': '#a8895e', F: checker ? '#4c6e3e' : '#436335', H: checker ? '#87934f' : '#7a8646', '~': '#2b6584', B: '#96754f', '#': '#62626c', S: '#9a8f66' }[ch];
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, base); grad.addColorStop(1, 'rgba(0,0,0,0.07)');
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = grad; ctx.fillRect(px, py, TILE, TILE);
  if ('.FH'.includes(ch)) {
    ctx.strokeStyle = 'rgba(30,52,26,0.55)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x * 11 + i, y * 5) * (TILE - 16);
      const gy = py + 14 + hash(x * 5, y * 11 + i) * (TILE - 20);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
    if (hash(x, y * 3) > 0.72) {
      ctx.fillStyle = hash(y, x) > 0.5 ? '#e8d06a' : '#e8e3f0';
      const fx = px + 12 + hash(x * 3, y) * 48, fy = py + 12 + hash(x, y * 7) * 48;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(fx + Math.cos(i * 1.57) * 3, fy + Math.sin(i * 1.57) * 3, 2.2, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // speckles
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let i = 0; i < 5; i++) {
    const hx = px + 6 + hash(x * 7 + i, y * 3) * (TILE - 12);
    const hy = py + 6 + hash(x * 3, y * 7 + i) * (TILE - 12);
    ctx.fillRect(hx, hy, 3, 2);
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(180,225,245,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 22 + Math.sin(t * 1.6 + x + i) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) ctx.lineTo(px + 6 + s * 15, wy + Math.sin(t * 2 + s * 1.4 + x) * 2.5);
      ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#a3805c';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 18, TILE - 6, 13);
    ctx.fillStyle = 'rgba(60,40,20,0.6)';
    ctx.fillRect(px, py, 5, TILE); ctx.fillRect(px + TILE - 5, py, 5, TILE);
  } else if (ch === 'F') {
    for (const [ox, oy, s] of [[20, 44, 1], [48, 38, 1.15], [34, 56, 0.9]]) {
      ctx.fillStyle = '#5d4630'; ctx.fillRect(px + ox - 2, py + oy - 6, 4, 9);
      ctx.fillStyle = state.map && state.map.id === 'wood' ? '#7c3f1e' : '#2e5230';
      for (let i = 0; i < 3; i++) {
        const w = (22 - i * 5) * s, top = py + oy - 34 + i * 9;
        ctx.beginPath(); ctx.moveTo(px + ox - w / 2, top + 16); ctx.lineTo(px + ox, top); ctx.lineTo(px + ox + w / 2, top + 16); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(242,153,74,0.5)';
      ctx.beginPath(); ctx.arc(px + ox + 5, py + oy - 18, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(60,55,25,0.45)'; ctx.lineWidth = 2.5;
    for (const r of [26, 17, 9]) { ctx.beginPath(); ctx.ellipse(px + 36, py + 40, r, r * 0.55, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#98a55e';
    ctx.beginPath(); ctx.ellipse(px + 36, py + 38, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#6b6b75'; ctx.fillRect(px + 4, py + 12, TILE - 8, TILE - 20);
    ctx.fillStyle = '#7d7d88'; ctx.fillRect(px + 4, py + 12, TILE - 8, 10);
    ctx.strokeStyle = 'rgba(30,30,38,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 34); ctx.lineTo(px + TILE - 4, py + 34);
    ctx.moveTo(px + 26, py + 12); ctx.lineTo(px + 26, py + 34);
    ctx.moveTo(px + 48, py + 34); ctx.lineTo(px + 48, py + TILE - 8);
    ctx.stroke();
    ctx.fillStyle = '#4c4c55';
    ctx.fillRect(px + 10, py + 4, 14, 10); ctx.fillRect(px + 46, py + 6, 16, 8);
  } else if (ch === 'S') {
    const glow = 0.25 + Math.sin(t * 2.2) * 0.08;
    const g = ctx.createRadialGradient(px + 36, py + 36, 4, px + 36, py + 36, 38);
    g.addColorStop(0, `rgba(255,230,160,${glow + 0.25})`); g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#cfc4a0';
    ctx.fillRect(px + 10, py + 16, 8, 42); ctx.fillRect(px + 54, py + 16, 8, 42);
    ctx.fillRect(px + 6, py + 10, 60, 8);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(px + 36, py + 30, 6, 0, Math.PI * 2); ctx.fill();
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(70,52,30,0.35)';
    ctx.fillRect(px, py + 12, TILE, 4); ctx.fillRect(px, py + TILE - 16, TILE, 4);
  }
  ctx.strokeStyle = 'rgba(16,22,12,0.5)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- units ----------
export function drawUnitFigure(ctx, unit, px, py, t, scale = 1) {
  const c = CLASSES[unit.cls];
  const dir = unit.side === 'player' ? 1 : -1;
  const bob = Math.sin(t * 2.4 + unit.id * 1.7) * 1.6;
  const big = unit.cls === 'warlord' ? 1.22 : unit.cls === 'brute' ? 1.1 : 1;
  ctx.save();
  ctx.translate(px, py + 24 * scale);
  ctx.scale(dir * scale * big, scale * big);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 2, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bob - 24);
  const cloak = c.color; // class colour on both sides: silhouettes stay distinct

  if (unit.cls === 'skitter') {
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.ellipse(0, 8, 19, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cloak; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-12, 0], [-4, 2], [6, 1], [13, 3]]) {
      ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + Math.sin(t * 6 + ph) * 4 - 3, 26); ctx.stroke();
    }
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.ellipse(17, 2, 9, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8e3d0';
    for (const fx of [21, 25]) { ctx.beginPath(); ctx.moveTo(fx, 7); ctx.lineTo(fx + 2, 13); ctx.lineTo(fx + 4, 7); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(19, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-17, 4); ctx.quadraticCurveTo(-28, -6, -24, -16); ctx.stroke();
    ctx.restore(); return;
  }

  // legs / robe
  if (['mage', 'cleric', 'hexer'].includes(unit.cls)) {
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.moveTo(-9, 26); ctx.lineTo(-6, -4); ctx.lineTo(7, -4); ctx.lineTo(11, 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(18,12,10,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = c.trim; ctx.fillRect(-9, 21, 20, 3.5);
  } else {
    ctx.strokeStyle = '#33302e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const step = Math.sin(t * 2.4 + unit.id) * 2;
    ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-6 + step, 25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 8); ctx.lineTo(8 - step, 25); ctx.stroke();
    ctx.fillStyle = cloak;
    rr(ctx, -10, -14, 20, 24, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(18,12,10,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
    if (unit.side === 'enemy') { ctx.fillStyle = 'rgba(120,20,30,0.35)'; rr(ctx, -10, -14, 20, 9, 5); ctx.fill(); }
    ctx.fillStyle = c.trim; ctx.fillRect(-10, 3, 20, 4);
  }
  // head
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(1, -21, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241d18';
  ctx.beginPath(); ctx.arc(5, -22, 1.6, 0, Math.PI * 2); ctx.fill();

  const armSwing = Math.sin(t * 2.4 + unit.id * 1.7) * 0.12;
  ctx.strokeStyle = cloak; ctx.lineWidth = 5.5; ctx.lineCap = 'round';

  if (unit.cls === 'knight') {
    ctx.fillStyle = '#aebfd2'; // helm
    ctx.beginPath(); ctx.arc(1, -23, 8.5, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(-7.5, -24, 17, 5);
    ctx.fillStyle = '#c2543a'; // plume
    ctx.beginPath(); ctx.moveTo(-2, -31); ctx.quadraticCurveTo(-14, -30, -15, -20); ctx.quadraticCurveTo(-8, -24, -3, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7f9cbd'; // shield
    ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(21, -11); ctx.lineTo(20, 6); ctx.lineTo(14, 14); ctx.lineTo(9, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(14.5, -2, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 3.5; // sword
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-19, -18); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-6, -12); ctx.stroke();
  } else if (unit.cls === 'lancer') {
    ctx.fillStyle = '#5a4632'; ctx.beginPath(); ctx.arc(0, -25, 8, Math.PI, Math.PI * 2); ctx.fill(); // hair cap
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3.5; // lance
    ctx.beginPath(); ctx.moveTo(-8, 16); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = '#dfe7ee';
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.lineTo(31, -33); ctx.lineTo(27, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c2543a'; // banner pennant
    ctx.beginPath(); ctx.moveTo(19, -20); ctx.lineTo(4, -15 + Math.sin(t * 5) * 2); ctx.lineTo(17, -11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(15, 2 + armSwing * 8); ctx.strokeStyle = cloak; ctx.lineWidth = 5.5; ctx.stroke();
  } else if (unit.cls === 'archer') {
    ctx.fillStyle = '#3d6b3f'; // hood
    ctx.beginPath(); ctx.moveTo(-7, -16); ctx.quadraticCurveTo(-9, -32, 2, -32); ctx.quadraticCurveTo(11, -30, 9, -18); ctx.quadraticCurveTo(2, -24, -7, -16); ctx.fill();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3.2; // bow
    ctx.beginPath(); ctx.arc(14, -8, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.4;
    const bx = 14 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
    ctx.beginPath(); ctx.moveTo(bx, -8 - by); ctx.lineTo(6, -8); ctx.lineTo(bx, -8 + by); ctx.stroke();
    ctx.strokeStyle = cloak; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(14, -8); ctx.stroke();
    ctx.fillStyle = '#6e5136'; ctx.fillRect(-13, -16, 5, 15); // quiver
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = unit.cls === 'mage' ? '#5d3a7d' : '#5e2440'; // pointed hat / horned hood
    ctx.beginPath(); ctx.moveTo(-10, -25); ctx.lineTo(3, -46); ctx.lineTo(11, -25); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -25, 12, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    if (unit.cls === 'hexer') {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(-14, -38, -12, -46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -30); ctx.quadraticCurveTo(16, -38, 14, -46); ctx.stroke();
    }
    ctx.strokeStyle = '#6e5136'; ctx.lineWidth = 3.4; // staff
    ctx.beginPath(); ctx.moveTo(13, 22); ctx.lineTo(16, -30); ctx.stroke();
    const pulse = 5 + Math.sin(t * 4 + unit.id) * 1.3;
    const g = ctx.createRadialGradient(16, -34, 1, 16, -34, pulse + 7);
    g.addColorStop(0, '#fff3cf'); g.addColorStop(0.5, '#f2994a'); g.addColorStop(1, 'rgba(242,153,74,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(16, -34, pulse + 7, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; // halo circlet
    ctx.beginPath(); ctx.ellipse(1, -32, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2c2118'; ctx.beginPath(); ctx.arc(-2, -24, 7.5, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3.4; // mace
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(18, -16); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(19, -19, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(19, -19, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.fillRect(-2, -12, 4, 12); ctx.fillRect(-6, -8, 12, 4); // sun cross
  } else if (unit.cls === 'brute' || unit.cls === 'warlord') {
    ctx.fillStyle = '#4a3b30'; // spiked pauldrons
    ctx.beginPath(); ctx.arc(-10, -13, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -13, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3;
    for (const sx of [-13, 14]) { ctx.beginPath(); ctx.moveTo(sx, -18); ctx.lineTo(sx + (sx < 0 ? -3 : 3), -26); ctx.stroke(); }
    if (unit.cls === 'warlord') {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.6; // horned crown
      ctx.beginPath(); ctx.moveTo(-5, -28); ctx.quadraticCurveTo(-15, -34, -14, -44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -28); ctx.quadraticCurveTo(17, -34, 16, -44); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.fillRect(-6, -30, 14, 4);
      ctx.fillStyle = '#8c2f39'; // tattered cape
      ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-19, 22); ctx.lineTo(-11, 18); ctx.lineTo(-7, 24); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#6e5136'; ctx.lineWidth = 4; // axe / maul haft
    ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(22, -22); ctx.stroke();
    ctx.fillStyle = '#9fb2c1';
    ctx.beginPath(); ctx.moveTo(22, -26); ctx.quadraticCurveTo(36, -20, 33, -6); ctx.quadraticCurveTo(26, -12, 21, -12); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'stinger') {
    ctx.fillStyle = '#2e3a47'; // deep hood + mask
    ctx.beginPath(); ctx.moveTo(-8, -15); ctx.quadraticCurveTo(-10, -33, 2, -33); ctx.quadraticCurveTo(12, -31, 10, -16); ctx.quadraticCurveTo(2, -22, -8, -15); ctx.fill();
    ctx.fillStyle = '#7fd1c0'; ctx.fillRect(-1, -19, 9, 3.4);
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 3; // twin knives
    ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(21, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-19, -7); ctx.stroke();
    ctx.fillStyle = '#7fd1c0'; ctx.beginPath(); ctx.arc(21, -10, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, t, ui) {
  const pos = unit.animPos || tileCenter(unit.x, unit.y);
  const px = pos.px, py = pos.py;
  const isActive = state.activeId === unit.id && state.screen === 'battle';
  // side ring
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(110,180,255,0.9)' : 'rgba(255,105,90,0.9)';
  ctx.lineWidth = isActive ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(px, py + 25, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (isActive) {
    const pulse = 25 + Math.sin(t * 5) * 2.5;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 25, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    const ay = py - 58 + Math.sin(t * 5) * 3;
    ctx.beginPath(); ctx.moveTo(px - 7, ay); ctx.lineTo(px + 7, ay); ctx.lineTo(px, ay + 10); ctx.closePath(); ctx.fill();
  }
  if (unit.enraged) {
    // The enraged Tyrant burns: a pulsing red aura no one can miss.
    const aura = ctx.createRadialGradient(px, py - 8, 6, px, py - 8, 44 + Math.sin(t * 6) * 5);
    aura.addColorStop(0, 'rgba(255,90,70,0.42)');
    aura.addColorStop(1, 'rgba(255,90,70,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(px, py - 8, 50, 0, Math.PI * 2); ctx.fill();
  }
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash * 2.4);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px, py - 6, 27, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  drawUnitFigure(ctx, unit, px, py, t, 1.16);
  // class badge: one letter, readable even when the board is shrunk
  ctx.fillStyle = CLASSES[unit.cls].color;
  ctx.beginPath(); ctx.arc(px - 32, py + 34, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#bfe0ff' : '#ffb3a6'; ctx.lineWidth = 1.8; ctx.stroke();
  text(ctx, CLASS_GLYPH[unit.cls], px - 32, py + 34.5, 10.5, '#fff', 'center', 900);
  const isTarget = ui.forecast && ui.forecast.defender === unit;
  if (isActive || isTarget) {
    ctx.font = '800 12px Georgia, serif';
    const label = `${unit.name} · ${CLASSES[unit.cls].name}`;
    const lw = ctx.measureText(label).width + 14;
    ctx.fillStyle = isTarget ? 'rgba(90,22,18,0.92)' : 'rgba(20,34,52,0.92)';
    const tagY = isTarget && !isActive ? py - 100 : py - 78;
    rr(ctx, px - lw / 2, tagY, lw, 19, 6); ctx.fill();
    ctx.strokeStyle = isTarget ? '#ff8a7a' : GOLD; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, label, px, tagY + 10, 12, '#fff', 'center', 800);
  }
  // hp bar
  const w = 50, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(12,10,14,0.78)'; rr(ctx, px - w / 2 - 1, py + 30, w + 2, 8, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7bc96f' : frac > 0.25 ? '#e8c15a' : '#e05a4e';
  if (frac > 0) { rr(ctx, px - w / 2, py + 31, w * frac, 6, 3); ctx.fill(); }
  text(ctx, `${unit.hp}`, px, py + 34.5, 9.5, '#fff', 'center', 800);
  // status pips
  let pipX = px - 20;
  const pip = (label, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(pipX, py - 40, 7.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, pipX, py - 39.5, 9, '#1c1410', 'center', 900); pipX += 17;
  };
  if (unit.enraged) pip('!', '#ff6b5e');
  if (unit.burning > 0) pip('B', '#f2994a');
  if (unit.poisoned > 0) pip('P', '#9ccc65');
  if (unit.stunned) pip('Z', '#b39ddb');
  if (unit.guarding) pip('G', '#90caf9');
  if (unit.acted && state.screen === 'battle') {
    ctx.fillStyle = 'rgba(18,16,24,0.34)';
    ctx.beginPath(); ctx.arc(px, py - 4, 26, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- HUD ----------
function drawTopBar(ctx, state, t) {
  panel(ctx, 12, 10, VIEW_W - 24, 70);
  text(ctx, 'ASHEN BANNER', 30, 32, 25, GOLD, 'left', 900);
  text(ctx, state.map.name, 30, 60, 14, DIM);
  text(ctx, `ROUND ${state.round}`, 330, 32, 17, INK, 'left', 800);
  const foes = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  const heroes = state.units.filter((u) => u.alive && u.side === 'player').length;
  text(ctx, `Heroes ${heroes}  ·  Foes ${foes}  ·  Party Lv ${state.campaign.level}`, 330, 60, 14, DIM);
  // turn order strip
  text(ctx, 'TURN ORDER', 560, 24, 11, DIM, 'left', 800);
  const order = state.order.map((id) => state.units.find((u) => u.id === id)).filter((u) => u && u.alive);
  order.slice(0, 12).forEach((u, i) => {
    const cx = 585 + i * 56, cy = 52;
    const active = state.activeId === u.id;
    ctx.beginPath(); ctx.arc(cx, cy, active ? 23 : 19, 0, Math.PI * 2);
    ctx.fillStyle = u.side === 'player' ? '#274058' : '#55262b'; ctx.fill();
    ctx.strokeStyle = active ? GOLD : u.side === 'player' ? '#6eb4ff' : '#ff695a';
    ctx.lineWidth = active ? 3.5 : 2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, active ? 22 : 18, 0, Math.PI * 2); ctx.clip();
    drawUnitFigure(ctx, u, cx, cy + 14, t, 0.74);
    ctx.restore();
    if (u.acted) {
      ctx.fillStyle = 'rgba(10,8,14,0.42)'; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
      text(ctx, '✓', cx + 12, cy - 13, 13, '#9fe8a8', 'center', 900);
    }
    text(ctx, CLASS_GLYPH[u.cls], cx + 15, cy + 16, 10, u.side === 'player' ? '#bfe0ff' : '#ffb3a6', 'center', 900);
    if (active) text(ctx, 'NOW', cx, cy - 31, 10, GOLD, 'center', 900);
    const frac = u.hp / u.maxHp;
    ctx.strokeStyle = frac > 0.5 ? '#7bc96f' : '#e8c15a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, active ? 26 : 22, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5); ctx.stroke();
    if (i < order.length - 1) text(ctx, '›', cx + 28, cy, 18, DIM, 'center', 800);
  });
}

function statLine(ctx, label, value, x, y, w) {
  text(ctx, label, x, y, 13, DIM);
  text(ctx, String(value), x + w, y, 14, INK, 'right', 800);
}

function drawSidebar(ctx, state, ui, t) {
  const x = 836, w = 420;
  panel(ctx, x, 92, w, 576);
  const focus = ui.focusUnit || state.units.find((u) => u.id === state.activeId);
  let y = 92;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.save(); rr(ctx, x + 14, y + 12, 66, 66, 10); ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + 90);
    g.addColorStop(0, focus.side === 'player' ? '#2c4a6b' : '#5e2a30'); g.addColorStop(1, '#1a1626');
    ctx.fillStyle = g; ctx.fillRect(x + 14, y + 12, 66, 66);
    drawUnitFigure(ctx, focus, x + 47, y + 58, t, 0.95);
    ctx.restore();
    ctx.strokeStyle = focus.side === 'player' ? '#6eb4ff' : '#ff695a'; ctx.lineWidth = 2;
    rr(ctx, x + 14, y + 12, 66, 66, 10); ctx.stroke();
    text(ctx, focus.name, x + 94, y + 26, 22, INK, 'left', 900);
    text(ctx, `${c.name} · ${c.title}`, x + 94, y + 50, 14, GOLD);
    text(ctx, focus.side === 'player' ? `YOUR HERO · PARTY LV ${state.campaign.level}` : 'ENEMY', x + 94, y + 70, 11.5, focus.side === 'player' ? '#6eb4ff' : '#ff8a7a', 'left', 900);
    // Intent chip (enemies) or potion chip (heroes), top-right of the card.
    let chip = null;
    if (focus.side === 'enemy' && ui.intents && ui.intents[focus.id]) {
      const intent = ui.intents[focus.id];
      const target = intent.targetId ? state.units.find((u) => u.id === intent.targetId) : null;
      chip = intent.special === 'nova' ? `✦ Nova → ${target ? target.name : '?'}`
        : intent.special === 'sweep' ? '✦ Sweep adjacent'
          : intent.special === 'guard' ? '🛡 Intent: guard'
            : target ? `Intent → ${target.name}`
              : (intent.dest && (intent.dest.x !== focus.x || intent.dest.y !== focus.y) ? '➤ Intent: advance' : '➤ Intent: hold');
    } else if (focus.side === 'player') {
      chip = focus.potion ? '🧪 Potion ready (Q)' : '🧪 Potion used';
    }
    if (chip) {
      ctx.font = '800 12px Georgia, serif';
      const chipW = Math.min(196, ctx.measureText(chip).width + 18);
      rr(ctx, x + w - chipW - 12, y + 14, chipW, 24, 8);
      ctx.fillStyle = focus.side === 'enemy' ? 'rgba(110,28,24,0.92)' : 'rgba(28,66,44,0.92)';
      ctx.fill();
      ctx.strokeStyle = focus.side === 'enemy' ? '#ff8a7a' : '#7bc96f'; ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, chip, x + w - chipW / 2 - 12, y + 27, 12, '#fff', 'center', 800);
    }
    // hp
    const frac = focus.hp / focus.maxHp;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, x + 14, y + 86, w - 28, 15, 6); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#7bc96f' : frac > 0.25 ? '#e8c15a' : '#e05a4e';
    if (frac > 0) { rr(ctx, x + 14, y + 86, (w - 28) * frac, 15, 6); ctx.fill(); }
    text(ctx, `HP ${focus.hp} / ${focus.maxHp}`, x + w / 2, y + 94, 12.5, '#fff', 'center', 900);
    const stats = [
      ['ATK', focus.atk], ['DEF', focus.def], ['MOVE', focus.move],
      ['RANGE', focus.minRange === focus.maxRange ? focus.maxRange : `${focus.minRange}-${focus.maxRange}`],
      ['HIT', `${focus.hit}%`], ['CRIT', `${focus.crit}%`], ['SPEED', focus.speed],
      ['WEAPON', c.weapon],
    ];
    stats.forEach(([label, value], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      statLine(ctx, label, value, x + 18 + col * 200, y + 120 + row * 21, 178);
    });
    y += 208;
    y = wrap(ctx, `${c.special}: ${c.specialBlurb}`, x + 16, y, w - 32, 13.5, '#e8d9ae', 18);
    y = wrap(ctx, c.passive, x + 16, y + 2, w - 32, 13, DIM, 17);
  }

  // forecast or terrain card
  if (ui.forecast) {
    const f = ui.forecast;
    panel(ctx, x + 12, y + 6, w - 24, f.counter ? 172 : 148);
    text(ctx, '⚔  DAMAGE FORECAST', x + 26, y + 26, 14, GOLD, 'left', 900);
    text(ctx, `${f.attacker.name}  →  ${f.defender.name}`, x + 26, y + 50, 15.5, INK, 'left', 800);
    text(ctx, `Hit ${f.hit}%`, x + 26, y + 76, 17, f.hit >= 75 ? '#7bc96f' : f.hit >= 50 ? '#e8c15a' : '#e05a4e', 'left', 900);
    text(ctx, `Damage ${f.dmg}${f.lethal ? '  ☠ LETHAL' : ''}`, x + 150, y + 76, 17, INK, 'left', 900);
    text(ctx, `Crit ${f.crit}% (${f.critDmg})`, x + 300, y + 76, 14, DIM, 'left', 800);
    const hpFrac = f.defender.hp / f.defender.maxHp;
    const afterFrac = Math.max(0, (f.defender.hp - f.dmg) / f.defender.maxHp);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x + 26, y + 90, w - 52, 9, 4); ctx.fill();
    ctx.fillStyle = '#e05a4e'; if (hpFrac > 0) { rr(ctx, x + 26, y + 90, (w - 52) * hpFrac, 9, 4); ctx.fill(); }
    ctx.fillStyle = '#7bc96f'; if (afterFrac > 0) { rr(ctx, x + 26, y + 90, (w - 52) * afterFrac, 9, 4); ctx.fill(); }
    text(ctx, `HP ${f.defender.hp} → ${Math.max(0, f.defender.hp - f.dmg)}`, x + w - 26, y + 94.5, 11.5, '#fff', 'right', 900);
    let ry = y + 110;
    for (const r of f.reasons.slice(0, 3)) { text(ctx, '• ' + r, x + 26, ry, 12.5, DIM); ry += 15; }
    if (f.counter) {
      text(ctx, `Counter: ${f.counter.hit}% for ${f.counter.dmg}`, x + 26, y + 162, 13.5, '#ff8a7a', 'left', 800);
    }
    y += (f.counter ? 192 : 166);
  } else if (ui.hoverTile) {
    const ch = state.grid[ui.hoverTile.y][ui.hoverTile.x];
    const terr = TERRAIN[ch];
    panel(ctx, x + 12, y + 6, w - 24, 74);
    text(ctx, `⛰  ${terr.name}`, x + 26, y + 28, 15, GOLD, 'left', 900);
    wrap(ctx, terr.blurb, x + 26, y + 52, w - 52, 13, DIM, 17);
    y += 90;
  }

  // action buttons (laid out by main)
  for (const b of ui.buttons) {
    const hover = ui.hoverButton === b.id;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = !b.enabled ? 'rgba(70,66,80,0.5)' : b.hot ? (hover ? '#a87c2a' : '#8a6420') : hover ? '#3d4a63' : '#2c3648';
    ctx.fill();
    ctx.strokeStyle = b.hot ? GOLD : 'rgba(180,200,230,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 14.5, b.enabled ? '#fff' : '#8d8d99', 'center', 800);
  }
  if (ui.coach) {
    ctx.font = '700 12.5px Georgia, serif';
    const coach = ui.coach.length > 64 ? ui.coach.slice(0, 63) + '…' : ui.coach;
    text(ctx, '✦ ' + coach, x + w / 2, 92 + 576 - 14, 12.5, GOLD, 'center', 700);
  } else {
    text(ctx, 'Click: move / attack · Tab: next hero · Esc: cancel · H: help', x + w / 2, 92 + 576 - 14, 12, DIM, 'center');
  }
}

function drawBottomBar(ctx, state, ui) {
  panel(ctx, 12, 676, 812, 112);
  text(ctx, 'BATTLE LOG', 28, 694, 11.5, DIM, 'left', 900);
  const legend = [['#50aaff', 'Move'], ['#eb503c', 'Range'], ['#c050c8', ui.showThreat ? 'Threat (X)' : 'Threat off'], ['#ff6b5e', '➤ Intent'], ['#f2994a', 'Blast'], ['#5adc8c', 'Heal']];
  let lx = 250;
  for (const [color, label] of legend) {
    ctx.fillStyle = color; rr(ctx, lx, 687, 14, 14, 3); ctx.fill();
    text(ctx, label, lx + 19, 694, 12, INK, 'left', 700);
    lx += 24 + label.length * 6.8;
  }
  state.log.slice(-4).forEach((line, i) => {
    text(ctx, line, 28, 716 + i * 19, 14.5, i === Math.min(3, state.log.length - 1) ? INK : DIM);
  });
  panel(ctx, 836, 676, 420, 112);
  text(ctx, 'OBJECTIVE', 852, 694, 11.5, DIM, 'left', 900);
  wrap(ctx, state.map.objective, 852, 716, 388, 15, INK, 20);
  text(ctx, state.phaseLabel || '', 852, 764, 14, GOLD, 'left', 800);
}

// ---------- screens ----------
function drawTitle(ctx, state, ui, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#241a33'); g.addColorStop(0.55, '#3d2436'); g.addColorStop(1, '#191423');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // ember particles
  for (let i = 0; i < 60; i++) {
    const ex = hash(i, 3) * VIEW_W;
    const ey = VIEW_H - ((hash(i, 7) * VIEW_H + t * (18 + hash(i, 5) * 30)) % VIEW_H);
    ctx.fillStyle = `rgba(242,153,74,${0.25 + hash(i, 9) * 0.55})`;
    ctx.beginPath(); ctx.arc(ex + Math.sin(t + i) * 8, ey, 1.6 + hash(i, 11) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // banner
  ctx.fillStyle = '#8c2f39';
  ctx.beginPath(); ctx.moveTo(565, 96); ctx.lineTo(715, 96); ctx.lineTo(715, 252); ctx.lineTo(640, 218); ctx.lineTo(565, 252); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(640, 152, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8c2f39';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.15;
    ctx.beginPath(); ctx.arc(640 + Math.cos(a) * 34, 152 + Math.sin(a) * 34, 5, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'ASHEN BANNER', 640, 318, 74, INK, 'center', 900);
  text(ctx, 'A turn-based tactics campaign in four battles', 640, 362, 21, GOLD, 'center', 700);
  wrap(ctx, 'Command five heroes against the Ashen Tyrant. Terrain cover, flanking, support strikes, enemy intent badges, a danger zone, and a forecast that explains every shot.', 320, 402, 640, 16, DIM, 23);
  MAPS.forEach((m, i) => {
    const mx = 196 + i * 228;
    panel(ctx, mx, 452, 212, 62);
    text(ctx, m.name.split(' — ')[0].toUpperCase(), mx + 106, 470, 12, GOLD, 'center', 900);
    text(ctx, m.name.split(' — ')[1], mx + 106, 492, 14.5, INK, 'center', 800);
  });
  // hero lineup
  const heroes = state.units.filter((u) => u.side === 'player');
  heroes.forEach((u, i) => {
    const cx = 400 + i * 120;
    drawUnitFigure(ctx, u, cx, 556, t, 1.45);
    text(ctx, CLASSES[u.cls].name, cx, 610, 15, INK, 'center', 800);
    text(ctx, CLASSES[u.cls].special, cx, 630, 11.5, GOLD, 'center', 700);
  });
  // difficulty selector (click or keys 1-3); rects are read by main's input
  ui.difficultyRects = DIFFICULTIES.map((d, i) => {
    const rx = 385 + i * 180, ry = 650;
    const chosen = state.campaign.difficulty === d.id;
    rr(ctx, rx, ry, 164, 40, 9);
    ctx.fillStyle = chosen ? '#8a6420' : 'rgba(44,54,72,0.9)'; ctx.fill();
    ctx.strokeStyle = chosen ? GOLD : 'rgba(180,200,230,0.45)'; ctx.lineWidth = chosen ? 2.5 : 1.5; ctx.stroke();
    text(ctx, `${i + 1} · ${d.name}`, rx + 82, ry + 20, 15.5, '#fff', 'center', 900);
    return { id: d.id, x: rx, y: ry, w: 164, h: 40 };
  });
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '▶  CLICK OR PRESS ENTER TO BEGIN', 640, 724, 23, GOLD, 'center', 900);
  ctx.globalAlpha = 1;
  text(ctx, 'Mouse + keyboard · X danger zone · H help · M sound', 640, 758, 14, DIM, 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,8,16,0.82)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 60, 700, 680);
  text(ctx, 'HOW TO PLAY', 640, 102, 32, GOLD, 'center', 900);
  const lines = [
    ['Turn order', 'Heroes and foes act one at a time, fastest first. The strip at the top shows who is next.'],
    ['Move, then act', 'Blue tiles are where the active hero can move (terrain costs movement). Then attack, use a special, guard, or wait. Undo takes the move back.'],
    ['Forecast', 'Hover a foe in range: the panel shows hit chance, damage, crit, counterattack — and every modifier, so you know why a shot may miss.'],
    ['Terrain', 'Forests give cover, hills extend ranged weapons, shrines heal, rivers and ruin walls block the way. Bridges are chokepoints.'],
    ['Flanking & support', 'Strike a foe with an ally on its far side for +15% hit and +2 damage; any ally beside the target adds a +2 support strike. Stingers backstab for far more.'],
    ['Specials & potions', 'Each class has a special: Shield Slam stuns, Ember Nova burns a cluster, Mend heals, Piercing Shot ignores cover, Banner Sweep hits everyone adjacent. Every hero also carries one potion (Q).'],
    ['Danger zone & intent', 'Purple tiles (toggle X) are where any foe can move and strike next turn. The red badge over each foe telegraphs its plan — ➤ strike whom, ✦ special, 🛡 guard, … advance — and rewrites itself as you move.'],
    ['Campaign', 'Four missions: rout, ambush (reinforcements!), slay the Tyrant (he enrages at half health), hold the shrine. Win to level up and choose one of three boons; earn up to three stars a mission.'],
    ['Keys', 'Arrows/WASD move the cursor · Enter select · Tab next hero · Space wait · G guard · Q potion · U undo · Esc cancel · M mute.'],
  ];
  let y = 150;
  for (const [head, body] of lines) {
    text(ctx, head, 330, y, 16.5, INK, 'left', 900);
    y = wrap(ctx, body, 330, y + 24, 620, 14.5, DIM, 20) + 12;
  }
  text(ctx, 'Press H or Esc to return', 640, 712, 15, GOLD, 'center', 800);
}

function drawEnd(ctx, state, ui, t) {
  ctx.fillStyle = 'rgba(10,8,16,0.74)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = state.screen === 'victory';
  panel(ctx, 250, 96, 780, 608);
  text(ctx, won ? '★ VICTORY ★' : 'DEFEAT', 640, 152, 54, won ? GOLD : '#e05a4e', 'center', 900);
  const msg = state.campaignDone && won
    ? 'The shrine stands, the banner is ash, and dawn comes back to the valley. The campaign is complete!'
    : won ? `${state.map.name} is won. The party levels up — choose a boon for the road ahead.`
      : 'Your heroes fall, and the banner still flies. Study the forecast, use the terrain and the danger zone, and try again.';
  wrap(ctx, msg, 400, 196, 480, 16, DIM, 23);
  if (won && state.rating) {
    for (let i = 0; i < 3; i++) {
      text(ctx, '★', 580 + i * 60, 252, 44, i < state.rating.stars ? GOLD : 'rgba(255,255,255,0.18)', 'center', 900);
    }
    text(ctx, state.rating.stars === 3 ? 'Flawless and fast!' : 'Win · all heroes standing · at par speed', 640, 288, 13.5, DIM, 'center', 700);
  }
  const rec = state.campaign.record;
  const stats = [
    ['Rounds', state.round], ['Foes defeated', state.kills],
    ['Damage dealt', rec.damageDealt], ['Critical hits', rec.crits],
    ['Healing done', rec.healing], ['Party level', state.campaign.level],
  ];
  stats.forEach(([label, value], i) => {
    const sx = 400 + (i % 3) * 170, sy = 330 + Math.floor(i / 3) * 52;
    text(ctx, String(value), sx, sy, 24, INK, 'center', 900);
    text(ctx, label.toUpperCase(), sx, sy + 22, 10.5, DIM, 'center', 800);
  });
  // hero lineup with remaining HP
  state.units.filter((u) => u.side === 'player').forEach((u, i) => {
    const cx = 420 + i * 110;
    ctx.globalAlpha = u.alive ? 1 : 0.35;
    drawUnitFigure(ctx, u, cx, 478, t, 1.25);
    ctx.globalAlpha = 1;
    text(ctx, CLASSES[u.cls].name, cx, 524, 13.5, INK, 'center', 800);
    text(ctx, u.alive ? `HP ${u.hp}/${u.maxHp}` : 'FALLEN', cx, 543, 11.5, u.alive ? '#9fe8a8' : '#e05a4e', 'center', 800);
  });
  ui.boonRects = [];
  if (won && !state.campaignDone && state.boonOffer.length) {
    text(ctx, 'CHOOSE A BOON  (click or press 1–3)', 640, 578, 15, GOLD, 'center', 900);
    state.boonOffer.forEach((boon, i) => {
      const bx = 300 + i * 238, by = 596;
      ui.boonRects.push({ x: bx, y: by, w: 222, h: 88 });
      rr(ctx, bx, by, 222, 88, 10);
      ctx.fillStyle = 'rgba(44,54,72,0.95)'; ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
      text(ctx, `${i + 1}  ${boon.icon}  ${boon.name}`, bx + 111, by + 24, 15, '#fff', 'center', 900);
      wrap(ctx, boon.blurb, bx + 16, by + 50, 190, 12.5, DIM, 16);
    });
  } else {
    const totalStars = state.campaign.stars.reduce((a, b) => a + (b || 0), 0);
    if (won) text(ctx, `Campaign stars: ${totalStars} / ${MAPS.length * 3}   ·   Boons: ${state.campaign.boons.length}`, 640, 592, 15.5, INK, 'center', 800);
    const label = state.campaignDone && won ? '▶  PLAY THE CAMPAIGN AGAIN' : won ? '▶  NEXT MISSION' : '▶  RETRY MISSION';
    const pulse = 0.78 + Math.sin(t * 3.4) * 0.22;
    ctx.globalAlpha = pulse;
    text(ctx, label, 640, 648, 23, GOLD, 'center', 900);
    ctx.globalAlpha = 1;
  }
}

export function draw(ctx, state, ui, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') { drawTitle(ctx, state, ui, t); if (ui.showHelp) drawHelp(ctx); return; }
  const theme = state.map && state.map.theme;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, theme ? theme.bg[0] : '#201a2e');
  g.addColorStop(1, theme ? theme.bg[1] : '#14101e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  if (ui.effects.shake > 0) ctx.translate((Math.random() - 0.5) * ui.effects.shake, (Math.random() - 0.5) * ui.effects.shake);
  // board frame
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fillStyle = '#2a2118'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,193,90,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y, t);

  // overlays
  const overlay = (tiles, fill, stroke) => {
    for (const tile of tiles) {
      const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  };
  // danger zone first, so move/attack overlays stay readable on top of it
  for (const tile of ui.threatTiles || []) {
    const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
    ctx.fillStyle = tile.count >= 3 ? 'rgba(190,40,90,0.16)' : tile.count === 2 ? 'rgba(170,50,140,0.10)' : 'rgba(150,60,180,0.05)';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = tile.count >= 2 ? 'rgba(235,140,235,0.55)' : 'rgba(220,120,220,0.32)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 8); ctx.lineTo(px + TILE - 8, py + 8);
    ctx.stroke();
  }
  overlay(ui.moveTiles, 'rgba(80,170,255,0.18)', 'rgba(170,220,255,0.95)');
  for (const tile of ui.moveTiles) {
    const c = tileCenter(tile.x, tile.y);
    ctx.fillStyle = 'rgba(220,242,255,0.9)';
    ctx.beginPath(); ctx.arc(c.px, c.py + 26, 3, 0, Math.PI * 2); ctx.fill();
  }
  // full weapon range ring, then the foes actually in it
  overlay(ui.rangeTiles || [], 'rgba(235,80,60,0.04)', 'rgba(255,140,110,0.5)');
  overlay(ui.attackTiles, 'rgba(235,80,60,0.34)', 'rgba(255,110,90,0.98)');
  for (const tile of ui.attackTiles) {
    const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const L = 13;
    for (const [cx, cy, dx, dy] of [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1], [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
    }
  }
  overlay(ui.aoeTiles, 'rgba(242,140,40,0.38)', 'rgba(255,180,90,0.95)');
  overlay(ui.healTiles, 'rgba(90,220,140,0.22)', 'rgba(150,255,190,0.9)');
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,190,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const c = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const last = ui.pathPreview[ui.pathPreview.length - 1];
    const lc = tileCenter(last.x, last.y);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(lc.px, lc.py, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${ui.pathPreview.length - 1}`, lc.px, lc.py + 0.5, 10, '#3a2a10', 'center', 900);
  }
  if (ui.hoverTile) {
    const px = BOARD_X + ui.hoverTile.x * TILE, py = BOARD_Y + ui.hoverTile.y * TILE;
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  // Enemy intent telegraphs: a dashed line from each foe to the hero it
  // means to strike, so the whole enemy plan is readable at a glance.
  if (state.screen === 'battle' && ui.intents) {
    for (const foe of state.units) {
      if (!foe.alive || foe.side !== 'enemy') continue;
      const intent = ui.intents[foe.id];
      if (!intent || !intent.targetId) continue;
      const target = state.units.find((u) => u.id === intent.targetId && u.alive);
      if (!target) continue;
      const a = tileCenter(foe.x, foe.y);
      const b = tileCenter(target.x, target.y);
      ctx.strokeStyle = intent.special ? 'rgba(255,150,80,0.75)' : 'rgba(255,90,80,0.55)';
      ctx.lineWidth = 2.2; ctx.setLineDash([5, 6]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.px, a.py - 18); ctx.lineTo(b.px, b.py - 18); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,90,80,0.9)';
      ctx.beginPath(); ctx.arc(b.px, b.py - 18, 3.4 + Math.sin(t * 5) * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => (a.animPos?.py ?? a.y) - (b.animPos?.py ?? b.y));
  for (const u of sorted) drawUnit(ctx, state, u, t, ui);
  // Intent badges over each foe: ⚔ strike, ✦ special, 🛡 guard, ➤ advance.
  if (state.screen === 'battle' && ui.intents) {
    for (const foe of state.units) {
      if (!foe.alive || foe.side !== 'enemy') continue;
      const intent = ui.intents[foe.id];
      if (!intent) continue;
      const pos = foe.animPos || tileCenter(foe.x, foe.y);
      const glyph = intent.special === 'guard' ? '🛡'
        : intent.special ? '✦'
          : intent.targetId ? '➤' : '…';
      ctx.fillStyle = 'rgba(90,22,18,0.94)';
      ctx.beginPath(); ctx.arc(pos.px + 27, pos.py - 42, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, glyph, pos.px + 27, pos.py - 41.5, 11, '#fff', 'center', 900);
    }
  }
  // Ambient motes drifting over the board, tinted by the mission's light.
  if (theme && theme.particle) {
    for (let i = 0; i < 34; i++) {
      const mx = BOARD_X + ((hash(i, 21) * COLS * TILE + t * (6 + hash(i, 23) * 12)) % (COLS * TILE));
      const my = BOARD_Y + ((hash(i, 27) * ROWS * TILE + Math.sin(t * 0.7 + i) * 10 + ROWS * TILE) % (ROWS * TILE));
      ctx.fillStyle = `${theme.particle}${0.10 + hash(i, 29) * 0.22})`;
      ctx.beginPath(); ctx.arc(mx, my, 1.4 + hash(i, 31) * 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Soft vignette so the board reads as a lit stage.
  const vg = ctx.createRadialGradient(420, 380, 260, 420, 380, 620);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,6,14,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  ui.effects.draw(ctx);
  ctx.restore();

  drawTopBar(ctx, state, t);
  drawSidebar(ctx, state, ui, t);
  drawBottomBar(ctx, state, ui);
  if (state.banner && state.banner.until > t) {
    ctx.globalAlpha = Math.min(1, (state.banner.until - t) * 1.6);
    panel(ctx, 190, 330, 640, 118);
    text(ctx, state.banner.title, 510, 368, 30, GOLD, 'center', 900);
    wrap(ctx, state.banner.body, 230, 402, 560, 15, DIM, 21);
    ctx.globalAlpha = 1;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') drawEnd(ctx, state, ui, t);
  if (ui.showHelp) drawHelp(ctx);
}
