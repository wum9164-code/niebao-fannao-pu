import { unlockAudio } from '../audio-sfx.js';
import {
  game, computeLayout, bubbleAt, insideRect, popBubbleAt, restartRound,
  selectTheme, setThemesFromDetail, tickWorkshop, drawBackdrop, drawWorkshop,
} from '../workshop.js';

const MAX_TRAIL = 22;
let themesLoaded = false;

export async function prepareScene() {
  if (themesLoaded) return;
  try {
    const res = await fetch('detail/assets/themes.json');
    if (res && res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.themes)) setThemesFromDetail(data.themes);
    }
  } catch (_) {}
  finally { themesLoaded = true; }
}

export function createScene() {
  let app = null;
  let layout = null;
  let dragId = null;
  let trail = [];
  let restartPressed = false;
  let bgCache = null;
  let bgCacheKey = '';

  function ensureBackdropCache() {
    if (!app || !app.canvas) return null;
    const cw = Math.min(2048, app.canvas.width);
    const ch = Math.min(2048, app.canvas.height);
    if (!(cw > 0 && ch > 0)) return null;
    const key = cw + 'x' + ch;
    if (bgCache && bgCacheKey === key) return bgCache;
    if (!bgCache) bgCache = document.createElement('canvas');
    bgCache.width = cw;
    bgCache.height = ch;
    const bctx = bgCache.getContext('2d');
    if (!bctx) return null;
    drawBackdrop(bctx, bgCache, true);
    bgCacheKey = key;
    return bgCache;
  }

  function refreshLayout() { layout = app && app.box ? computeLayout(app.box, true) : null; }
  function inSafeBox(p) {
    return Boolean(app && app.box && p && p.x >= app.box.left && p.x <= app.box.right && p.y >= app.box.top && p.y <= app.box.bottom);
  }
  function pushTrail(p) {
    if (trail.length >= MAX_TRAIL) trail.shift();
    trail.push({ x: p.x, y: p.y, t: 0 });
  }
  function sweepAt(p) {
    pushTrail(p);
    const idx = bubbleAt(layout, p);
    if (idx >= 0 && popBubbleAt(idx, layout, false)) app.vibrate();
  }

  return {
    mount(hostApp) { app = hostApp; dragId = null; trail = []; restartPressed = false; refreshLayout(); },
    unmount() { dragId = null; trail = []; restartPressed = false; app = null; layout = null; },
    onLayout() { dragId = null; restartPressed = false; refreshLayout(); },
    update(dt) {
      if (!app) return;
      tickWorkshop(dt, app.store, layout);
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].t += dt;
        if (trail[i].t >= 0.28) trail.splice(i, 1);
      }
    },
    onPointer(type, p, e) {
      if (!app || !layout || !p) return;
      if (type === 'pointerdown') {
        unlockAudio();
        if (game.state === 'over') {
          if (insideRect(p, layout.restartButton)) {
            restartPressed = true;
            restartRound();
            app.vibrate();
            app.invalidate();
          }
          return;
        }
        for (let i = 0; i < layout.themeButtons.length; i++) {
          const tb = layout.themeButtons[i];
          if (insideRect(p, tb)) {
            if (selectTheme(tb.index)) { app.vibrate(); app.invalidate(); }
            return;
          }
        }
        if (inSafeBox(p)) { dragId = e.pointerId; sweepAt(p); app.invalidate(); }
        return;
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        restartPressed = false;
        if (e.pointerId === dragId) dragId = null;
        return;
      }
      if (type === 'pointermove' && e.pointerId === dragId && inSafeBox(p) && game.state === 'play') {
        sweepAt(p);
        app.invalidate();
      }
    },
    render(ctx) {
      if (!app) return;
      const cached = ensureBackdropCache();
      if (cached) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(cached, 0, 0, app.canvas.width, app.canvas.height);
      } else {
        drawBackdrop(ctx, app.canvas, true);
      }
      if (!layout) return;
      app.applyDesignTransform(ctx);
      drawWorkshop(ctx, app.font, layout, app.store.best, true, restartPressed);
      if (trail.length > 0 && game.state !== 'over') {
        for (let i = 0; i < trail.length; i++) {
          const d = trail[i];
          const alpha = Math.max(0, 1 - d.t / 0.28);
          ctx.fillStyle = 'rgba(254, 130, 118, ' + (alpha * 0.42).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(d.x, d.y, 8 + 18 * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
  };
}
