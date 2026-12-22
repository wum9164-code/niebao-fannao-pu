import { playSfx } from './audio-sfx.js';

export const DESIGN_W = 720;
export const DESIGN_H = 1560;
export const ROUND_SECONDS = 30;
const GRID = 4;
const CELL_COUNT = GRID * GRID;
const MAX_PARTICLES = 64;
const MAX_RINGS = 20;
const MAX_FLOATS = 18;

const WORRY_TAGS = [
  '早八', '加班', '堵车', '水逆',
  '内耗', '掉发', '周一', '焦虑',
  '失眠', '社恐', '账单', '拖延',
  '改稿', '开会', '冷场', '纠结',
];

const DEFAULT_THEMES = [
  { id: 'bubble', name: '气泡膜', sfx: 'pop', desc: '清脆快递气泡，一捏就爽', trayBg: '#FFFFFF', trayBorder: '#F1DCCB', accent: '#FE5F55', palette: ['#7AD7C3', '#88C9FA', '#FFA7B8', '#C8AEFA'] },
  { id: 'mochi', name: '糯汤圆', sfx: 'mochi', desc: '软弹麻薯手感，越揉越甜', trayBg: '#FFFBF6', trayBorder: '#EAD5C8', accent: '#E87A90', palette: ['#F9C5D1', '#FFE1A8', '#CBE8BA', '#D8C9F2'] },
  { id: 'goldbean', name: '好运豆', sfx: 'gold', desc: '清亮金豆脆响，旺气翻倍', trayBg: '#FFFDF4', trayBorder: '#EED8A1', accent: '#E09128', palette: ['#FFD166', '#FFAE6D', '#F4D35E', '#F7B2BD'] },
];

const TIERS = [
  { min: 110, title: '人间无忧天花板', quote: '方圆十里的水逆已连夜逃离', color: '#E85D04', badgeBg: '#FFF0D6', mood: 'star', stampTop: '超解压', stampBottom: '宜躺赢' },
  { min: 85, title: '多巴胺永动机', quote: '这手感建议直接去捏快递气泡膜', color: '#E63963', badgeBg: '#FFE8EF', mood: 'shades', stampTop: '已满电', stampBottom: '宜放空' },
  { min: 65, title: '单手碎愁宗师', quote: '烦恼刚冒头就被你顺手秒了', color: '#7B5CE6', badgeBg: '#F1EBFF', mood: 'shades', stampTop: '已清零', stampBottom: '宜加薪' },
  { min: 45, title: '情绪稳定大师', quote: '捏完这一盘，今天谁也气不到你', color: '#1F9D8B', badgeBg: '#E4FBF5', mood: 'zen', stampTop: '已解压', stampBottom: '宜摸鱼' },
  { min: 25, title: '带薪解压实习生', quote: '手速克制，烦恼已蒸发大半', color: '#3A86D6', badgeBg: '#E7F3FF', mood: 'zen', stampTop: '已舒缓', stampBottom: '宜奶茶' },
  { min: 0, title: '佛系摸鱼仙人', quote: '慢悠悠捏泡，主打一个随缘解压', color: '#B06A4A', badgeBg: '#FFF1E6', mood: 'sleepy', stampTop: '已放松', stampBottom: '宜发呆' },
];

export const game = {
  state: 'ready', score: 0, poppedCount: 0, boardClears: 0, goldCount: 0, thunderCount: 0,
  left: ROUND_SECONDS, elapsed: 0, lastTickSec: 6, newBest: false, serialNo: '0822',
  refillTimer: 0.7, boardFlash: 0, shake: 0, topWorryTag: '早八', topWorryHits: 0,
  tagCounts: {}, themeIndex: 0, themes: DEFAULT_THEMES.slice(), bubbles: [],
  pendingChain: [], particles: [], rings: [], floats: [], hintPulse: 0, overAnim: 0, roundId: 1,
};

function randomSerial() { return String(1000 + Math.floor(Math.random() * 9000)); }

function createBubble(index, kind, colorIdx, tag, delayInflate) {
  return {
    index: index, row: Math.floor(index / GRID), col: index % GRID,
    kind: kind || 'normal', colorIdx: colorIdx % 4, tag: tag || WORRY_TAGS[index % WORRY_TAGS.length],
    popped: false, pressAmt: 0, popAnim: 0, inflateAnim: delayInflate ? 0 : 1, phase: (index * 0.55) % (Math.PI * 2),
  };
}

function pickRandomTag(avoidTag) {
  let t = WORRY_TAGS[Math.floor(Math.random() * WORRY_TAGS.length)];
  if (t === avoidTag) t = WORRY_TAGS[(WORRY_TAGS.indexOf(t) + 3) % WORRY_TAGS.length];
  return t;
}

function pickSpecialKind(pace) {
  const r = Math.random();
  const thunderChance = 0.08 + pace * 0.06;
  const goldChance = 0.14 + pace * 0.05;
  if (r < thunderChance) return 'thunder';
  if (r < thunderChance + goldChance) return 'gold';
  return 'normal';
}

export function initReadyBoard() {
  game.state = 'ready'; game.score = 0; game.poppedCount = 0; game.boardClears = 0;
  game.goldCount = 0; game.thunderCount = 0; game.left = ROUND_SECONDS; game.elapsed = 0;
  game.lastTickSec = 6; game.newBest = false; game.serialNo = randomSerial();
  game.refillTimer = 0.75; game.boardFlash = 0; game.shake = 0;
  game.tagCounts = {}; game.topWorryTag = '早八'; game.topWorryHits = 0;
  game.pendingChain = []; game.particles = []; game.rings = []; game.floats = []; game.overAnim = 0;
  const list = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    let kind = 'normal';
    if (i === 5) kind = 'gold';
    else if (i === 10) kind = 'thunder';
    list.push(createBubble(i, kind, (Math.floor(i / GRID) + (i % GRID)) % 4, WORRY_TAGS[i], false));
  }
  game.bubbles = list;
}

initReadyBoard();

export function setThemesFromDetail(themeList) {
  if (!Array.isArray(themeList) || themeList.length === 0) return;
  game.themes = themeList;
  if (game.themeIndex >= game.themes.length) game.themeIndex = 0;
  clearSpriteCache();
}
export function getActiveTheme() { return game.themes[game.themeIndex] || DEFAULT_THEMES[0]; }
export function selectTheme(idx) {
  if (idx < 0 || idx >= game.themes.length || idx === game.themeIndex) return false;
  game.themeIndex = idx;
  clearSpriteCache();
  playSfx(getActiveTheme().sfx || 'pop', 0.75);
  return true;
}
export function startRound() { game.roundId += 1; initReadyBoard(); game.state = 'play'; }
export function restartRound() { startRound(); playSfx('clear', 0.55); }

const SPRITE_PX = 200;
const spriteCache = {};
function clearSpriteCache() { Object.keys(spriteCache).forEach(function (k) { delete spriteCache[k]; }); }
function hexToRgb(hex) { const n = parseInt(hex.replace('#', ''), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
function mixRgb(a, b, t) {
  return 'rgb(' + Math.round(a.r + (b.r - a.r) * t) + ',' + Math.round(a.g + (b.g - a.g) * t) + ',' + Math.round(a.b + (b.b - a.b) * t) + ')';
}

function createBubbleSprite(baseHex, variant) {
  const c = document.createElement('canvas');
  c.width = SPRITE_PX; c.height = SPRITE_PX;
  const g = c.getContext('2d');
  if (!g) return null;
  const cx = SPRITE_PX / 2, cy = SPRITE_PX / 2, r = 78;
  const rgb = hexToRgb(baseHex);
  const white = { r: 255, g: 255, b: 255 };
  const deep = { r: Math.max(0, rgb.r - 52), g: Math.max(0, rgb.g - 48), b: Math.max(0, rgb.b - 42) };

  if (variant === 'popped') {
    g.fillStyle = mixRgb(rgb, white, 0.72);
    g.beginPath(); g.arc(cx, cy, r * 0.88, 0, Math.PI * 2); g.fill();
    g.strokeStyle = mixRgb(rgb, deep, 0.25); g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, r * 0.86, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = mixRgb(rgb, deep, 0.28); g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r * 0.62, Math.PI * 1.18, Math.PI * 1.52); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.62, Math.PI * 0.16, Math.PI * 0.46); g.stroke();
    return c;
  }

  const grad = g.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.1, cx, cy, r);
  grad.addColorStop(0, mixRgb(rgb, white, 0.62));
  grad.addColorStop(0.55, baseHex);
  grad.addColorStop(1, mixRgb(rgb, deep, 0.55));
  g.fillStyle = grad;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();

  g.strokeStyle = variant === 'gold' ? '#D98218' : (variant === 'thunder' ? '#C93A3A' : mixRgb(rgb, deep, 0.48));
  g.lineWidth = variant === 'normal' ? 4 : 5.5;
  g.beginPath(); g.arc(cx, cy, r - 2, 0, Math.PI * 2); g.stroke();

  g.fillStyle = 'rgba(255, 255, 255, 0.65)';
  g.beginPath(); g.ellipse(cx - r * 0.32, cy - r * 0.38, r * 0.26, r * 0.14, -0.58, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.82)';
  g.beginPath(); g.arc(cx - r * 0.50, cy - r * 0.15, r * 0.075, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.36)'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r * 0.78, 0.35, Math.PI - 0.35); g.stroke();

  if (variant === 'gold') {
    g.fillStyle = '#FFFDF0';
    drawStarPath(g, cx + r * 0.48, cy - r * 0.44, 13, 5.5, 4);
    g.fill();
  } else if (variant === 'thunder') {
    g.fillStyle = '#FFE66D';
    g.beginPath();
    g.moveTo(cx + 32, cy - 58); g.lineTo(cx + 16, cy - 34); g.lineTo(cx + 28, cy - 34);
    g.lineTo(cx + 20, cy - 14); g.lineTo(cx + 46, cy - 40); g.lineTo(cx + 33, cy - 40);
    g.closePath(); g.fill();
  }
  return c;
}

function getBubbleSprite(bubble) {
  const theme = getActiveTheme();
  let baseHex = theme.palette[bubble.colorIdx % theme.palette.length];
  let variant = 'normal';
  if (bubble.popped) {
    variant = 'popped';
    if (bubble.kind === 'gold') baseHex = '#FFD166';
    else if (bubble.kind === 'thunder') baseHex = '#FF7575';
  } else if (bubble.kind === 'gold') { baseHex = '#FFC947'; variant = 'gold'; }
  else if (bubble.kind === 'thunder') { baseHex = '#FF6B6B'; variant = 'thunder'; }
  const key = theme.id + ':' + baseHex + ':' + variant;
  if (!spriteCache[key]) spriteCache[key] = createBubbleSprite(baseHex, variant);
  return spriteCache[key];
}

function spawnBurst(x, y, color, count, boost) {
  const n = Math.min(count, 16);
  for (let i = 0; i < n; i++) {
    if (game.particles.length >= MAX_PARTICLES) game.particles.shift();
    const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
    const spd = (150 + Math.random() * 210) * (boost || 1);
    game.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 45, r: 6 + Math.random() * 7, color: i % 3 === 0 ? '#FFFFFF' : color, life: 0, maxLife: 0.34 + Math.random() * 0.22 });
  }
  if (game.rings.length >= MAX_RINGS) game.rings.shift();
  game.rings.push({ x, y, r: 22, maxR: boost && boost > 1 ? 130 : 88, color, life: 0, maxLife: 0.32 });
}

function spawnFloat(x, y, label, color, size) {
  if (game.floats.length >= MAX_FLOATS) game.floats.shift();
  game.floats.push({ x, y, label, color: color || '#3A2622', size: size || 30, life: 0, maxLife: 0.72 });
}

function refillAllBubbles(pace) {
  for (let i = 0; i < CELL_COUNT; i++) {
    const b = game.bubbles[i];
    b.popped = false; b.pressAmt = 0; b.popAnim = 0; b.inflateAnim = 0.01;
    b.kind = pickSpecialKind(pace); b.tag = pickRandomTag(b.tag);
    b.colorIdx = (Math.floor(i / GRID) + (i % GRID) + game.boardClears) % 4;
  }
}

export function popBubbleAt(index, layout, isChain) {
  const b = game.bubbles[index];
  if (!b || b.popped || b.inflateAnim < 0.35) return false;
  if (game.state === 'ready') {
    game.state = 'play'; game.left = ROUND_SECONDS; game.elapsed = 0; game.lastTickSec = 6;
  }
  if (game.state !== 'play') return false;

  b.popped = true; b.pressAmt = 0; b.popAnim = 0.01; game.poppedCount += 1;
  const prevHits = (game.tagCounts[b.tag] || 0) + 1;
  game.tagCounts[b.tag] = prevHits;
  if (prevHits >= game.topWorryHits) { game.topWorryHits = prevHits; game.topWorryTag = b.tag; }

  const theme = getActiveTheme();
  const c = layout && layout.centers[index] ? layout.centers[index] : { x: DESIGN_W / 2, y: DESIGN_H / 2 };
  let pts = 1, burstColor = theme.palette[b.colorIdx % theme.palette.length], floatText = b.tag + ' -1', floatColor = '#4A312C';

  if (b.kind === 'gold') {
    pts = 3; game.goldCount += 1; burstColor = '#FFC947'; floatText = '好运 +3!'; floatColor = '#D97706';
    playSfx('gold', 0.88); spawnBurst(c.x, c.y, burstColor, 14, 1.25);
  } else if (b.kind === 'thunder') {
    pts = 5; game.thunderCount += 1; burstColor = '#FF6B6B'; floatText = '烦恼清屏 +5!'; floatColor = '#E03131';
    game.shake = 0.16; playSfx('boom', 0.9); spawnBurst(c.x, c.y, burstColor, 16, 1.45);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let delay = 0.055;
    for (let d = 0; d < dirs.length; d++) {
      const nr = b.row + dirs[d][0], nc = b.col + dirs[d][1];
      if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
        const ni = nr * GRID + nc;
        if (!game.bubbles[ni].popped) { game.pendingChain.push({ index: ni, delay }); delay += 0.05; }
      }
    }
  } else {
    playSfx(isChain ? 'pop' : (theme.sfx || 'pop'), isChain ? 0.65 : 0.85);
    spawnBurst(c.x, c.y, burstColor, 10, 1.0);
  }

  game.score += pts;
  spawnFloat(c.x, c.y - 16, floatText, floatColor, b.kind === 'normal' ? 30 : 34);

  let remaining = 0;
  for (let i = 0; i < CELL_COUNT; i++) if (!game.bubbles[i].popped) remaining += 1;
  if (remaining === 0) {
    game.boardClears += 1; game.score += 8; game.boardFlash = 0.55; game.pendingChain = [];
    playSfx('clear', 0.9);
    if (layout) spawnFloat(layout.cx, layout.trayY + layout.traySize * 0.45, '整盘爽翻 +8!', '#FE5F55', 42);
    refillAllBubbles(1 - game.left / ROUND_SECONDS);
  }
  return true;
}

export function setBubblePress(index, amt) {
  for (let i = 0; i < CELL_COUNT; i++) game.bubbles[i].pressAmt = i === index ? amt : 0;
}

export function finishRound(store) {
  game.state = 'over'; game.left = 0; game.pendingChain = []; game.overAnim = 0.01;
  game.serialNo = randomSerial();
  game.newBest = store ? store.recordRound(game.score, game.poppedCount) : false;
  playSfx('finish', 0.9);
}

export function tickWorkshop(dt, store, layout) {
  game.hintPulse += dt * 3.0;
  if (game.boardFlash > 0) game.boardFlash = Math.max(0, game.boardFlash - dt);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
  if (game.state === 'over' && game.overAnim < 1) game.overAnim = Math.min(1, game.overAnim + dt * 3.8);

  for (let i = 0; i < CELL_COUNT; i++) {
    const b = game.bubbles[i];
    if (b.inflateAnim < 1) b.inflateAnim = Math.min(1, b.inflateAnim + dt * 4.5);
    if (b.popped && b.popAnim < 1) b.popAnim = Math.min(1, b.popAnim + dt * 5.0);
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i]; p.life += dt;
    if (p.life >= p.maxLife) game.particles.splice(i, 1);
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; }
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    game.rings[i].life += dt;
    if (game.rings[i].life >= game.rings[i].maxLife) game.rings.splice(i, 1);
  }
  for (let i = game.floats.length - 1; i >= 0; i--) {
    game.floats[i].life += dt; game.floats[i].y -= 78 * dt;
    if (game.floats[i].life >= game.floats[i].maxLife) game.floats.splice(i, 1);
  }

  if (game.state !== 'play') return;
  for (let i = game.pendingChain.length - 1; i >= 0; i--) {
    game.pendingChain[i].delay -= dt;
    if (game.pendingChain[i].delay <= 0) {
      const idx = game.pendingChain[i].index;
      game.pendingChain.splice(i, 1);
      popBubbleAt(idx, layout, true);
    }
  }

  game.elapsed += dt; game.left -= dt;
  const ceilSec = Math.ceil(game.left);
  if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < game.lastTickSec) { game.lastTickSec = ceilSec; playSfx('tick', 0.72); }
  if (game.left <= 0) { finishRound(store); return; }

  const pace = 1 - game.left / ROUND_SECONDS;
  game.refillTimer -= dt;
  if (game.refillTimer <= 0) {
    const poppedIndices = [];
    for (let i = 0; i < CELL_COUNT; i++) if (game.bubbles[i].popped && game.bubbles[i].popAnim >= 0.85) poppedIndices.push(i);
    if (poppedIndices.length > 0 && poppedIndices.length <= 12) {
      const b = game.bubbles[poppedIndices[Math.floor(Math.random() * poppedIndices.length)]];
      b.popped = false; b.popAnim = 0; b.pressAmt = 0; b.inflateAnim = 0.01;
      b.kind = pickSpecialKind(pace); b.tag = pickRandomTag(b.tag);
    }
    game.refillTimer = 0.82 - pace * 0.36;
  }
}

export function computeLayout(box, isDetail) {
  const w = Math.max(280, box.right - box.left), h = Math.max(460, box.bottom - box.top), cx = (box.left + box.right) / 2;
  const headerH = 176, bottomH = isDetail ? 162 : 76;
  const traySize = Math.max(368, Math.min(w - 12, h - headerH - bottomH - 24, 520));
  const cell = traySize / GRID;
  const topY = box.top + Math.max(4, (h - (headerH + 14 + traySize + 20 + bottomH)) / 2);
  const trayX = cx - traySize / 2, trayY = topY + headerH + 14;
  const centers = [];
  for (let i = 0; i < CELL_COUNT; i++) centers.push({ x: trayX + ((i % GRID) + 0.5) * cell, y: trayY + (Math.floor(i / GRID) + 0.5) * cell });

  const themeButtons = [];
  if (isDetail) {
    const count = Math.min(3, game.themes.length), gap = 12;
    const pillW = Math.max(110, (Math.min(w - 8, 520) - gap * (count - 1)) / count), pillH = 88;
    const startX = cx - (pillW * count + gap * (count - 1)) / 2;
    const pillY = Math.min(box.bottom - pillH - 4, trayY + traySize + 66);
    for (let i = 0; i < count; i++) themeButtons.push({ index: i, x: startX + i * (pillW + gap), y: pillY, w: pillW, h: pillH });
  }

  const cardW = Math.min(w - 8, 528), btnH = 94, btnGap = 18;
  const cardH = Math.min(h - btnH - btnGap - 8, 824);
  const cardY = box.top + Math.max(4, (h - (cardH + btnGap + btnH)) / 2), cardX = cx - cardW / 2;
  const btnW = Math.min(cardW, 388);
  return {
    box, cx, topY, hudY: topY + 66, hudW: Math.min(w - 8, 524), trayX, trayY, traySize, cell, centers,
    hintY: trayY + traySize + 40, themeButtons, card: { x: cardX, y: cardY, w: cardW, h: cardH },
    restartButton: { x: cx - btnW / 2, y: cardY + cardH + btnGap, w: btnW, h: btnH },
  };
}

export function bubbleAt(layout, p) {
  if (!layout || !p || p.x < layout.trayX || p.x > layout.trayX + layout.traySize || p.y < layout.trayY || p.y > layout.trayY + layout.traySize) return -1;
  const col = Math.floor((p.x - layout.trayX) / layout.cell), row = Math.floor((p.y - layout.trayY) / layout.cell);
  return (col < 0 || col >= GRID || row < 0 || row >= GRID) ? -1 : row * GRID + col;
}
export function insideRect(p, r) { return Boolean(p && r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h); }

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}

function drawStarPath(ctx, cx, cy, outerR, innerR, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR, a = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawText(ctx, font, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color || '#3A2622';
  ctx.font = (weight ? weight + ' ' : '') + size + 'px ' + font;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

export function drawBackdrop(ctx, canvas, isDetail) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = isDetail ? '#F8EEF6' : '#FFF4E8'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = isDetail ? '#EFE0F5' : '#FDE5D2'; ctx.beginPath(); ctx.arc(w * 0.14, h * 0.12, w * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isDetail ? '#E4EFFA' : '#E3F5EE'; ctx.beginPath(); ctx.arc(w * 0.88, h * 0.86, w * 0.46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isDetail ? '#FCE8DF' : '#FFF0C9'; ctx.beginPath(); ctx.arc(w * 0.86, h * 0.24, w * 0.22, 0, Math.PI * 2); ctx.fill();
}

function getTier(score) { for (let i = 0; i < TIERS.length; i++) if (score >= TIERS[i].min) return TIERS[i]; return TIERS[TIERS.length - 1]; }
function computeBatteryPercent(score) { return score <= 0 ? 58 : Math.min(100, Math.round(62 + 38 * (1 - Math.exp(-score / 48)))); }
function computeBeatPercent(score) { return score <= 0 ? 42 : Math.min(99, Math.round(45 + 54 * (1 - Math.exp(-score / 42)))); }

function drawMascot(ctx, cx, cy, r, mood, accentColor) {
  ctx.fillStyle = '#FFFDF9'; ctx.strokeStyle = '#3A2622'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - r * 0.72, cy - r * 0.44); ctx.lineTo(cx - r * 0.56, cy - r * 1.04); ctx.lineTo(cx - r * 0.16, cy - r * 0.76); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + r * 0.72, cy - r * 0.44); ctx.lineTo(cx + r * 0.56, cy - r * 1.04); ctx.lineTo(cx + r * 0.16, cy - r * 0.76); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.88, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFB3C1';
  ctx.beginPath(); ctx.ellipse(cx - r * 0.52, cy + r * 0.14, r * 0.18, r * 0.11, 0, 0, Math.PI * 2); ctx.ellipse(cx + r * 0.52, cy + r * 0.14, r * 0.18, r * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3A2622'; ctx.fillStyle = '#3A2622'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  if (mood === 'shades') {
    roundRectPath(ctx, cx - r * 0.64, cy - r * 0.24, r * 0.54, r * 0.34, 8); ctx.fill();
    roundRectPath(ctx, cx + r * 0.10, cy - r * 0.24, r * 0.54, r * 0.34, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.10, cy - r * 0.08); ctx.lineTo(cx + r * 0.10, cy - r * 0.08); ctx.stroke();
  } else if (mood === 'star') {
    ctx.fillStyle = accentColor;
    drawStarPath(ctx, cx - r * 0.34, cy - r * 0.08, r * 0.22, r * 0.10, 5); ctx.fill();
    drawStarPath(ctx, cx + r * 0.34, cy - r * 0.08, r * 0.22, r * 0.10, 5); ctx.fill();
  } else if (mood === 'sleepy') {
    ctx.beginPath(); ctx.moveTo(cx - r * 0.46, cy - r * 0.05); ctx.lineTo(cx - r * 0.20, cy - r * 0.05); ctx.moveTo(cx + r * 0.20, cy - r * 0.05); ctx.lineTo(cx + r * 0.46, cy - r * 0.05); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.02, r * 0.15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.02, r * 0.15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx - r * 0.10, cy + r * 0.18, r * 0.10, 0, Math.PI); ctx.arc(cx + r * 0.10, cy + r * 0.18, r * 0.10, 0, Math.PI); ctx.stroke();
}

export function drawWorkshop(ctx, font, layout, best, isDetail, restartPressed) {
  if (game.state === 'over') { drawSettlementCard(ctx, font, layout, best, isDetail, restartPressed); return; }
  const theme = getActiveTheme();
  const shakeX = game.shake > 0 ? Math.sin(game.shake * 95) * 6 : 0;
  const shakeY = game.shake > 0 ? Math.cos(game.shake * 85) * 4 : 0;

  ctx.save(); ctx.translate(shakeX, shakeY);
  drawText(ctx, font, '捏爆烦恼铺', layout.cx, layout.topY + 26, 46, '#3A2622', 'bold');

  const hudX = layout.cx - layout.hudW / 2, hudY = layout.hudY, hudH = 98;
  roundRectPath(ctx, hudX, hudY, layout.hudW, hudH, 26);
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = theme.trayBorder; ctx.lineWidth = 3; ctx.stroke();

  drawText(ctx, font, '解压分', hudX + 76, hudY + 28, 28, '#8D6E63', 'normal');
  drawText(ctx, font, String(game.score), hudX + 76, hudY + 66, 40, theme.accent, 'bold');

  const urgent = game.state === 'play' && game.left <= 5;
  const timeText = game.state === 'ready' ? '30.0s' : game.left.toFixed(1) + 's';
  drawText(ctx, font, urgent ? '冲刺倒计时' : '剩余时间', layout.cx, hudY + 26, 28, urgent ? '#E03131' : '#8D6E63', 'normal');
  drawText(ctx, font, timeText, layout.cx, hudY + 60, 36, urgent ? '#E03131' : '#3A2622', 'bold');

  const barW = Math.min(200, layout.hudW * 0.38), barX = layout.cx - barW / 2, barY = hudY + 82;
  roundRectPath(ctx, barX, barY, barW, 8, 4); ctx.fillStyle = '#F3E5DA'; ctx.fill();
  const ratio = Math.max(0, Math.min(1, game.left / ROUND_SECONDS));
  if (ratio > 0) { roundRectPath(ctx, barX, barY, Math.max(8, barW * ratio), 8, 4); ctx.fillStyle = urgent ? '#E03131' : theme.accent; ctx.fill(); }

  drawText(ctx, font, '最高分', hudX + layout.hudW - 76, hudY + 28, 28, '#8D6E63', 'normal');
  drawText(ctx, font, String(Math.max(best || 0, game.score)), hudX + layout.hudW - 76, hudY + 66, 36, '#5D4037', 'bold');

  const pad = 12;
  roundRectPath(ctx, layout.trayX - pad, layout.trayY - pad + 8, layout.traySize + pad * 2, layout.traySize + pad * 2, 36);
  ctx.fillStyle = '#E8D2C0'; ctx.fill();
  roundRectPath(ctx, layout.trayX - pad, layout.trayY - pad, layout.traySize + pad * 2, layout.traySize + pad * 2, 36);
  ctx.fillStyle = theme.trayBg; ctx.fill(); ctx.strokeStyle = game.boardFlash > 0 ? '#FFC947' : theme.trayBorder; ctx.lineWidth = game.boardFlash > 0 ? 7 : 4; ctx.stroke();

  const drawSize = layout.cell * 0.96;
  for (let i = 0; i < CELL_COUNT; i++) {
    const b = game.bubbles[i], c = layout.centers[i], sprite = getBubbleSprite(b);
    let sx = 1, sy = 1;
    if (!b.popped) {
      const t = b.inflateAnim, spring = t < 1 ? (1 + Math.sin(t * Math.PI) * 0.16) * t : 1;
      const breath = Math.sin(game.hintPulse * 0.9 + b.phase) * 0.024, squash = b.pressAmt * 0.14;
      sx = (spring + breath) * (1 + squash * 0.55); sy = (spring - breath * 0.6) * (1 - squash);
    } else {
      const p = b.popAnim, settle = p < 0.4 ? (1.08 - p * 0.25) : 0.98;
      sx = settle; sy = settle;
    }
    if (sprite) ctx.drawImage(sprite, c.x - (drawSize * sx) / 2, c.y - (drawSize * sy) / 2, drawSize * sx, drawSize * sy);
    if (!b.popped && b.inflateAnim > 0.45) {
      drawText(ctx, font, b.tag, c.x, c.y + 4, 30, b.kind === 'gold' ? '#6B3D00' : (b.kind === 'thunder' ? '#FFFFFF' : '#3A2622'), 'bold');
    } else if (b.popped) {
      drawText(ctx, font, '爽', c.x, c.y + 2, 28, 'rgba(122, 92, 82, 0.35)', 'bold');
    }
  }

  if (game.state === 'ready') {
    const hero = layout.centers[5], pulse = (game.hintPulse * 0.55) % 1;
    ctx.strokeStyle = 'rgba(254, 95, 85, ' + (1 - pulse).toFixed(2) + ')'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(hero.x, hero.y, layout.cell * (0.36 + pulse * 0.26), 0, Math.PI * 2); ctx.stroke();
    const tipY = hero.y - layout.cell * 0.52;
    roundRectPath(ctx, hero.x - 66, tipY - 22, 132, 42, 21); ctx.fillStyle = '#FE5F55'; ctx.fill();
    drawText(ctx, font, '点我开捏', hero.x, tipY, 28, '#FFFFFF', 'bold');
  }

  for (let i = 0; i < game.rings.length; i++) {
    const rg = game.rings[i], u = rg.life / rg.maxLife;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - u); ctx.strokeStyle = rg.color; ctx.lineWidth = Math.max(2, 7 * (1 - u));
    ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + (rg.maxR - rg.r) * u, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  for (let i = 0; i < game.particles.length; i++) {
    const pt = game.particles[i], u = pt.life / pt.maxLife;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - u); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1.5, pt.r * (1 - u * 0.45)), 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (let i = 0; i < game.floats.length; i++) {
    const fl = game.floats[i], u = fl.life / fl.maxLife;
    ctx.save(); ctx.globalAlpha = u < 0.7 ? 1 : Math.max(0, (1 - u) / 0.3);
    ctx.font = 'bold ' + fl.size + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = '#FFFFFF'; ctx.strokeText(fl.label, fl.x, fl.y);
    ctx.fillStyle = fl.color; ctx.fillText(fl.label, fl.x, fl.y); ctx.restore();
  }

  let hintStr = '点任意气泡 · 30秒捏爆烦恼';
  if (game.state === 'play') hintStr = isDetail ? '单手点按或按住横扫连捏 · 雷云泡清一片' : ('已粉碎 ' + game.poppedCount + ' 个烦恼 · 雷云泡一捏清一片');
  else if (isDetail) hintStr = '点气泡开局 · 详情页可按住拇指横扫连捏';
  drawText(ctx, font, hintStr, layout.cx, layout.hintY, 28, '#7A5C52', 'normal');

  if (isDetail && layout.themeButtons.length > 0) {
    for (let i = 0; i < layout.themeButtons.length; i++) {
      const tb = layout.themeButtons[i], th = game.themes[tb.index], active = tb.index === game.themeIndex;
      roundRectPath(ctx, tb.x, tb.y, tb.w, tb.h, 24);
      ctx.fillStyle = active ? th.accent : '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = active ? th.accent : '#E4D2C7'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = active ? '#FFFFFF' : th.palette[0];
      ctx.beginPath(); ctx.arc(tb.x + 28, tb.y + tb.h / 2, 10, 0, Math.PI * 2); ctx.fill();
      drawText(ctx, font, th.name, tb.x + tb.w / 2 + 12, tb.y + tb.h / 2 + 1, 30, active ? '#FFFFFF' : '#5D4037', 'bold');
    }
  }
  ctx.restore();
}

function drawSettlementCard(ctx, font, layout, best, isDetail, restartPressed) {
  const card = layout.card, tier = getTier(game.score), battery = computeBatteryPercent(game.score);
  const beat = computeBeatPercent(game.score), bestDisplay = Math.max(best || 0, game.score);
  const animT = Math.min(1, game.overAnim || 1), scale = 0.92 + 0.08 * (1 - Math.pow(1 - animT, 3));

  ctx.save();
  ctx.translate(layout.cx, card.y + card.h / 2); ctx.scale(scale, scale); ctx.translate(-layout.cx, -(card.y + card.h / 2));
  roundRectPath(ctx, card.x, card.y + 10, card.w, card.h, 32); ctx.fillStyle = '#E6CFC0'; ctx.fill();
  roundRectPath(ctx, card.x, card.y, card.w, card.h, 32); ctx.fillStyle = '#FFFDF9'; ctx.fill();
  ctx.strokeStyle = '#EAD4C3'; ctx.lineWidth = 4; ctx.stroke();

  const headH = Math.min(72, card.h * 0.095), headMidY = card.y + 12 + headH / 2;
  roundRectPath(ctx, card.x + 12, card.y + 12, card.w - 24, headH, 22); ctx.fillStyle = tier.badgeBg; ctx.fill();
  ctx.fillStyle = tier.color;
  drawStarPath(ctx, layout.cx - 144, headMidY, 12, 5, 4); ctx.fill();
  drawStarPath(ctx, layout.cx + 144, headMidY, 12, 5, 4); ctx.fill();
  drawText(ctx, font, '烦恼粉碎诊断书', layout.cx, headMidY, 32, tier.color, 'bold');

  const notchY = card.y + headH + 26;
  ctx.fillStyle = isDetail ? '#F8EEF6' : '#FFF4E8';
  ctx.beginPath(); ctx.arc(card.x, notchY, 14, 0, Math.PI * 2); ctx.arc(card.x + card.w, notchY, 14, 0, Math.PI * 2); ctx.fill();

  if (game.newBest) {
    roundRectPath(ctx, card.x + card.w - 156, card.y + headH + 20, 134, 42, 21); ctx.fillStyle = '#FFC947'; ctx.fill();
    drawText(ctx, font, '新纪录!', card.x + card.w - 89, card.y + headH + 42, 28, '#5C3000', 'bold');
  }

  const mascotY = card.y + headH + Math.min(86, card.h * 0.108), mascotR = Math.min(46, card.h * 0.056);
  drawMascot(ctx, layout.cx, mascotY, mascotR, tier.mood, tier.color);
  const titleY = mascotY + mascotR + 38;
  drawText(ctx, font, '「' + tier.title + '」', layout.cx, titleY, 42, tier.color, 'bold');
  drawText(ctx, font, tier.quote, layout.cx, titleY + 44, 28, '#6D5248', 'normal');

  const gaugeY = titleY + 84, innerPad = 24, innerW = card.w - innerPad * 2;
  drawText(ctx, font, '今日情绪电量 ' + battery + '%', card.x + innerPad, gaugeY, 28, '#3A2622', 'bold', 'left');
  drawText(ctx, font, '领先 ' + beat + '% 熬夜党', card.x + card.w - innerPad, gaugeY, 28, tier.color, 'bold', 'right');
  const barY = gaugeY + 22;
  roundRectPath(ctx, card.x + innerPad, barY, innerW, 20, 10); ctx.fillStyle = '#F3E5DA'; ctx.fill();
  roundRectPath(ctx, card.x + innerPad, barY, Math.max(24, (innerW * battery) / 100), 20, 10); ctx.fillStyle = tier.color; ctx.fill();

  const gridY = barY + 34, tileGap = 14, tileW = (innerW - tileGap) / 2, divY = card.y + card.h - 56;
  const tileH = Math.min(88, Math.max(72, (divY - gridY - 124) / 2));
  const metrics = [
    { label: '本局解压分', value: String(game.score), accent: tier.color },
    { label: '捏爆烦恼', value: game.poppedCount + ' 个', accent: '#3A2622' },
    { label: '整盘清零', value: game.boardClears + ' 盘', accent: '#3A2622' },
    { label: '历史最高', value: bestDisplay + ' 分', accent: '#D97706' },
  ];
  for (let i = 0; i < 4; i++) {
    const tx = card.x + innerPad + (i % 2) * (tileW + tileGap), ty = gridY + Math.floor(i / 2) * (tileH + tileGap);
    roundRectPath(ctx, tx, ty, tileW, tileH, 20); ctx.fillStyle = '#FAF3EC'; ctx.fill();
    drawText(ctx, font, metrics[i].label, tx + tileW / 2, ty + tileH * 0.30, 28, '#8D6E63', 'normal');
    drawText(ctx, font, metrics[i].value, tx + tileW / 2, ty + tileH * 0.70, 36, metrics[i].accent, 'bold');
  }

  const footerBandTop = gridY + tileH * 2 + tileGap + 14, footerBandH = Math.max(82, divY - footerBandTop - 12);
  const stampR = 54, stampX = card.x + card.w - innerPad - stampR - 4, stampY = footerBandTop + footerBandH / 2;
  const leftStripW = Math.max(240, stampX - stampR - 14 - (card.x + innerPad));
  roundRectPath(ctx, card.x + innerPad, footerBandTop + 4, leftStripW, footerBandH - 8, 20); ctx.fillStyle = '#FFF5EB'; ctx.fill();
  drawText(ctx, font, game.topWorryHits > 0 ? '头号粉碎目标' : '本局护盘状态', card.x + innerPad + 18, footerBandTop + footerBandH * 0.32, 28, '#A07261', 'normal', 'left');
  drawText(ctx, font, game.topWorryHits > 0 ? ('狂捏「' + game.topWorryTag + '」×' + game.topWorryHits) : '佛系随缘未漏泡', card.x + innerPad + 18, footerBandTop + footerBandH * 0.70, 30, '#6B4423', 'bold', 'left');

  ctx.save(); ctx.translate(stampX, stampY); ctx.rotate(-0.22);
  ctx.strokeStyle = 'rgba(220, 53, 53, 0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, stampR, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, stampR - 7, 0, Math.PI * 2); ctx.stroke();
  drawText(ctx, font, tier.stampTop, 0, -14, 28, 'rgba(220, 53, 53, 0.90)', 'bold');
  drawText(ctx, font, tier.stampBottom, 0, 16, 28, 'rgba(220, 53, 53, 0.90)', 'bold');
  ctx.restore();

  ctx.fillStyle = '#E5D0C0';
  for (let dx = card.x + 28; dx <= card.x + card.w - 28; dx += 18) { ctx.beginPath(); ctx.arc(dx, divY, 3, 0, Math.PI * 2); ctx.fill(); }
  drawText(ctx, font, '截屏晒出诊断书 · #捏爆烦恼铺 #' + game.serialNo, layout.cx, card.y + card.h - 26, 28, '#A07261', 'normal');
  ctx.restore();

  const btn = layout.restartButton, pad = restartPressed ? 4 : 0;
  roundRectPath(ctx, btn.x + pad, btn.y + pad + 5, btn.w - pad * 2, btn.h - pad * 2, (btn.h - pad * 2) / 2); ctx.fillStyle = '#D9433B'; ctx.fill();
  roundRectPath(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, (btn.h - pad * 2) / 2); ctx.fillStyle = '#FE5F55'; ctx.fill();
  drawText(ctx, font, '再来一盘', btn.x + btn.w / 2, btn.y + btn.h / 2 + pad * 0.5, 40, '#FFFFFF', 'bold');
}
