import { setAudioPaused } from './audio-sfx.js';
import { createWorkshopStore } from './cloud-progress.js';
import { pointerToCanvasUV } from './pointer-coordinates.js';
import { createScene as createFeedScene } from './scenes/feed.js';
import { DESIGN_W, DESIGN_H } from './workshop.js';

const ready = typeof dy !== 'undefined' && typeof dy.deferFeedReady === 'function'
  ? dy.deferFeedReady()
  : function () {};

const canvas = document.getElementById('game') || document.createElement('canvas');
if (!canvas.parentNode && document.body) document.body.appendChild(canvas);
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D context unavailable');

let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let fontFamily = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';

let visible = true;
let wantedScene = 'feed';
let activeScene = null;
let feedScene = createFeedScene();
let detailScene = null;
let detailLoading = null;
let detailPreloaded = false;

let safeSnapshot = null;
let safeBox = null;
let frameId = null;
let lastNow = performance.now();
let readySent = false;

function applyCanvasSize() {
  dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const w = Math.max(1, window.innerWidth || 375);
  const h = Math.max(1, window.innerHeight || 812);
  const nextW = Math.max(1, Math.round(w * dpr));
  const nextH = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== nextW) canvas.width = nextW;
  if (canvas.height !== nextH) canvas.height = nextH;
  scale = Math.min(canvas.width / DESIGN_W, canvas.height / DESIGN_H);
  ox = (canvas.width - DESIGN_W * scale) / 2;
  oy = (canvas.height - DESIGN_H * scale) / 2;
}

function toDesign(cssX, cssY) {
  return { x: (cssX * dpr - ox) / scale, y: (cssY * dpr - oy) / scale };
}

function pointerToDesign(e) {
  const uv = pointerToCanvasUV(e, canvas);
  if (!uv) return null;
  return { x: (uv.x * canvas.width - ox) / scale, y: (uv.y * canvas.height - oy) / scale };
}

function subtractAvoid(rect, avoid) {
  const left = Math.max(rect.left, avoid.left);
  const top = Math.max(rect.top, avoid.top);
  const right = Math.min(rect.right, avoid.right);
  const bottom = Math.min(rect.bottom, avoid.bottom);
  if (left >= right || top >= bottom) return [rect];
  return [
    { left: rect.left, top: rect.top, right: left, bottom: rect.bottom },
    { left: right, top: rect.top, right: rect.right, bottom: rect.bottom },
    { left: rect.left, top: rect.top, right: rect.right, bottom: top },
    { left: rect.left, top: bottom, right: rect.right, bottom: rect.bottom },
  ].filter(function (b) { return b.right - b.left > 160 && b.bottom - b.top > 240; });
}

function computeSafeBox(snapshot) {
  const vw = Math.max(1, window.innerWidth || 375);
  const vh = Math.max(1, window.innerHeight || 812);
  const minPt = toDesign(0, 0);
  const maxPt = toDesign(vw, vh);

  if (!snapshot || !snapshot.safeArea) {
    return {
      left: Math.max(minPt.x + 24, 56),
      top: Math.max(minPt.y + 40, 196),
      right: Math.min(maxPt.x - 24, DESIGN_W * 0.8),
      bottom: Math.min(maxPt.y - 40, DESIGN_H * 0.75),
    };
  }

  const sa = snapshot.safeArea;
  const tl = toDesign(sa.left, sa.top);
  const br = toDesign(
    typeof sa.right === 'number' ? sa.right : sa.left + (sa.width || vw),
    typeof sa.bottom === 'number' ? sa.bottom : sa.top + (sa.height || vh)
  );

  let candidates = [{
    left: Math.max(minPt.x + 8, tl.x),
    top: Math.max(minPt.y + 8, tl.y),
    right: Math.min(maxPt.x - 8, br.x),
    bottom: Math.min(maxPt.y - 8, br.y),
  }];

  const avoids = Array.isArray(snapshot.avoidAreas) ? snapshot.avoidAreas : [];
  for (let i = 0; i < avoids.length; i++) {
    const av = avoids[i];
    if (!av) continue;
    const atl = toDesign(av.left, av.top);
    const abr = toDesign(
      typeof av.right === 'number' ? av.right : av.left + (av.width || 0),
      typeof av.bottom === 'number' ? av.bottom : av.top + (av.height || 0)
    );
    const avRect = { left: atl.x, top: atl.y, right: abr.x, bottom: abr.y };
    const nextList = [];
    for (let j = 0; j < candidates.length; j++) {
      const split = subtractAvoid(candidates[j], avRect);
      for (let k = 0; k < split.length; k++) nextList.push(split[k]);
    }
    if (nextList.length > 0) candidates = nextList;
  }

  candidates.sort(function (a, b) {
    return (b.right - b.left) * (b.bottom - b.top) - (a.right - a.left) * (a.bottom - a.top);
  });
  return candidates[0];
}

const store = createWorkshopStore(function () { invalidate(); });

const app = {
  canvas: canvas,
  store: store,
  get box() { return safeBox; },
  get font() { return fontFamily; },
  applyDesignTransform: function (c) { c.setTransform(scale, 0, 0, scale, ox, oy); },
  vibrate: function () {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({ type: 'light' });
  },
  invalidate: invalidate,
};

function invalidate() {
  if (!visible || frameId !== null) return;
  lastNow = performance.now();
  frameId = requestAnimationFrame(frame);
}

function renderOnce() {
  if (!activeScene) return;
  activeScene.render(ctx);
  if (!readySent) {
    readySent = true;
    ready();
    if (!detailPreloaded && wantedScene === 'feed') {
      detailPreloaded = true;
      setTimeout(function () { import('./scenes/detail.js').catch(function () {}); }, 60);
    }
  }
}

function frame(now) {
  frameId = null;
  if (!visible) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  if (activeScene) {
    activeScene.update(dt);
    renderOnce();
  }
  if (visible && frameId === null) frameId = requestAnimationFrame(frame);
}

function relayout() {
  applyCanvasSize();
  safeBox = computeSafeBox(safeSnapshot);
  if (activeScene && typeof activeScene.onLayout === 'function') activeScene.onLayout();
  if (visible) { renderOnce(); invalidate(); }
}

function mountScene(scene) {
  if (activeScene === scene) { relayout(); return; }
  if (activeScene && typeof activeScene.unmount === 'function') activeScene.unmount();
  activeScene = scene;
  applyCanvasSize();
  safeBox = computeSafeBox(safeSnapshot);
  activeScene.mount(app);
  if (visible) { renderOnce(); invalidate(); }
}

function syncScene() {
  if (!visible) return;
  if (wantedScene === 'feed') { mountScene(feedScene); return; }
  if (detailScene) { mountScene(detailScene); return; }
  if (detailLoading) return;
  detailLoading = import('./scenes/detail.js')
    .then(function (mod) {
      const prep = typeof mod.prepareScene === 'function' ? mod.prepareScene() : Promise.resolve();
      return prep.then(function () { return mod.createScene(); });
    })
    .then(function (scene) {
      detailScene = scene;
      if (visible && wantedScene === 'detail') mountScene(detailScene);
    })
    .catch(function (err) {
      console.error('[main] Failed to load detail scene:', err);
      wantedScene = 'feed';
      if (visible) mountScene(feedScene);
    })
    .finally(function () { detailLoading = null; });
}

['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (type) {
  canvas.addEventListener(type, function (e) {
    if (!visible || !activeScene) return;
    const p = pointerToDesign(e);
    if (!p) return;
    activeScene.onPointer(type, p, e);
    invalidate();
  });
});

function onSafeUpdate(nextSnap) { safeSnapshot = nextSnap || null; relayout(); }

if (typeof dy !== 'undefined' && typeof dy.watchSafeArea === 'function') {
  dy.watchSafeArea(onSafeUpdate);
} else if (typeof dy !== 'undefined' && typeof dy.onSafeAreaChange === 'function') {
  dy.onSafeAreaChange(onSafeUpdate);
  if (typeof dy.getSafeArea === 'function') safeSnapshot = dy.getSafeArea();
}

window.addEventListener('resize', function () {
  if (typeof dy !== 'undefined' && typeof dy.refreshSafeArea === 'function') safeSnapshot = dy.refreshSafeArea();
  else if (typeof dy !== 'undefined' && typeof dy.getSafeArea === 'function') safeSnapshot = dy.getSafeArea();
  relayout();
});

function onLifecycle(state) {
  if (!state) return;
  if (state.type === 'hide' || state.visible === false) {
    visible = false;
    setAudioPaused(true);
    if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
    return;
  }
  visible = true;
  setAudioPaused(false);
  wantedScene = state.scene === 'detail' ? 'detail' : 'feed';
  if (typeof dy !== 'undefined' && typeof dy.getSafeArea === 'function') safeSnapshot = dy.getSafeArea();
  store.start();
  syncScene();
  lastNow = performance.now();
  invalidate();
}

if (typeof dy !== 'undefined' && typeof dy.onLifecycleChange === 'function') {
  dy.onLifecycleChange(onLifecycle);
} else {
  applyCanvasSize();
  safeBox = computeSafeBox(null);
  mountScene(feedScene);
  store.start();
}

document.addEventListener('visibilitychange', function () {
  if (document.hidden) {
    visible = false;
    setAudioPaused(true);
    if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
  } else if (!visible) {
    visible = true;
    setAudioPaused(false);
    lastNow = performance.now();
    store.start();
    invalidate();
  }
});
