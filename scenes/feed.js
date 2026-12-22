import { unlockAudio } from '../audio-sfx.js';
import {
  game, computeLayout, bubbleAt, insideRect, popBubbleAt, restartRound,
  setBubblePress, tickWorkshop, drawBackdrop, drawWorkshop,
} from '../workshop.js';

const TAP_SLOP = 24;
const TAP_TIME = 750;

export function createScene() {
  let app = null;
  let layout = null;
  let press = null;
  let restartPressed = false;

  function refreshLayout() {
    layout = app && app.box ? computeLayout(app.box, false) : null;
  }
  function clearPress() {
    press = null;
    restartPressed = false;
    setBubblePress(-1, 0);
  }

  return {
    mount(hostApp) { app = hostApp; clearPress(); refreshLayout(); },
    unmount() { clearPress(); app = null; layout = null; },
    onLayout() { clearPress(); refreshLayout(); },
    update(dt) { if (app) tickWorkshop(dt, app.store, layout); },

    onPointer(type, p, e) {
      if (!app || !layout || !p) return;
      if (type === 'pointerdown') {
        unlockAudio();
        if (game.state === 'play') {
          const idx = bubbleAt(layout, p);
          if (idx >= 0 && popBubbleAt(idx, layout, false)) { app.vibrate(); app.invalidate(); }
          return;
        }
        if (!press || e.timeStamp - press.time > TAP_TIME) {
          if (game.state === 'ready') {
            const idx = bubbleAt(layout, p);
            if (idx >= 0) {
              press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, kind: 'bubble', index: idx };
              setBubblePress(idx, 1);
              app.invalidate();
            }
          } else if (game.state === 'over' && insideRect(p, layout.restartButton)) {
            press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, kind: 'restart', index: -1 };
            restartPressed = true;
            app.invalidate();
          }
        }
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      const moved = Math.hypot((e.clientX || 0) - press.x, (e.clientY || 0) - press.y) > TAP_SLOP;
      if (type === 'pointerup' && !moved && e.timeStamp - press.time <= TAP_TIME) {
        if (press.kind === 'bubble' && game.state === 'ready') {
          const hitIdx = bubbleAt(layout, p);
          const targetIdx = hitIdx >= 0 ? hitIdx : press.index;
          clearPress();
          if (popBubbleAt(targetIdx, layout, false)) app.vibrate();
          app.invalidate();
          return;
        }
        if (press.kind === 'restart' && game.state === 'over' && insideRect(p, layout.restartButton)) {
          clearPress();
          restartRound();
          app.vibrate();
          app.invalidate();
          return;
        }
      }
      if (type === 'pointerup' || type === 'pointercancel' || moved) { clearPress(); app.invalidate(); }
    },

    render(ctx) {
      if (!app) return;
      drawBackdrop(ctx, app.canvas, false);
      if (!layout) return;
      app.applyDesignTransform(ctx);
      drawWorkshop(ctx, app.font, layout, app.store.best, false, restartPressed);
    },
  };
}
