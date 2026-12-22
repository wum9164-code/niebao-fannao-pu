(function (global) {
  if (global.dy && typeof global.dy.deferFeedReady === 'function') return;

  var params = null;
  try {
    params = new URLSearchParams(global.location ? global.location.search : '');
  } catch (_) {
    params = null;
  }

  var initialSceneParam = params ? params.get('scene') : null;
  var currentScene = initialSceneParam === 'detail' ? 'detail' : 'feed';
  var safeMode = params ? params.get('safe') : null;
  var visible = typeof document !== 'undefined' ? !document.hidden : true;
  var readyCalled = false;
  var readyAtMs = null;
  var bootAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  var safeListeners = [];
  var lifecycleListeners = [];
  var memoryArchive = null;

  function computeSnapshot() {
    if (safeMode === 'null') return null;
    var w = Math.max(1, global.innerWidth || 375);
    var h = Math.max(1, global.innerHeight || 812);
    if (currentScene === 'detail') {
      var topPad = Math.round(Math.max(64, h * 0.11));
      var leftPad = Math.round(Math.max(18, w * 0.05));
      var rightPad = Math.round(Math.max(44, w * 0.11));
      var bottomPad = Math.round(Math.max(42, h * 0.07));
      var musicAvoid = {
        left: Math.max(0, w - 72),
        top: Math.max(0, h - bottomPad - 72),
        right: w,
        bottom: h
      };
      return {
        safeArea: {
          left: leftPad,
          top: topPad,
          right: Math.max(leftPad + 160, w - rightPad),
          bottom: Math.max(topPad + 240, h - bottomPad)
        },
        avoidAreas: [musicAvoid],
        hasAvoidAreas: true
      };
    }
    var feedTop = Math.round(Math.max(76, h * 0.125));
    var feedLeft = Math.round(Math.max(20, w * 0.055));
    var feedRight = Math.round(w * 0.815);
    var feedBottom = Math.round(h * 0.775);
    return {
      safeArea: {
        left: feedLeft,
        top: feedTop,
        right: Math.max(feedLeft + 160, feedRight),
        bottom: Math.max(feedTop + 240, feedBottom)
      },
      avoidAreas: [],
      hasAvoidAreas: false
    };
  }

  function emitSafeArea() {
    var snap = computeSnapshot();
    var list = safeListeners.slice();
    for (var i = 0; i < list.length; i++) {
      try { list[i](snap); } catch (err) { console.error(err); }
    }
    return snap;
  }

  function emitLifecycle(type, extra) {
    var payload = { type: type, visible: visible, scene: currentScene };
    if (extra) payload.showOptions = extra;
    var list = lifecycleListeners.slice();
    for (var i = 0; i < list.length; i++) {
      try { list[i](payload); } catch (err) { console.error(err); }
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('resize', function () { emitSafeArea(); });
    global.addEventListener('message', function (ev) {
      var data = ev && ev.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'dy:sceneChange' && (data.scene === 'feed' || data.scene === 'detail')) {
        if (currentScene !== data.scene) {
          currentScene = data.scene;
          emitSafeArea();
          emitLifecycle('scene');
        }
      } else if (data.type === 'dy:visibility') {
        var nextVisible = Boolean(data.visible);
        if (visible !== nextVisible) {
          visible = nextVisible;
          emitLifecycle(visible ? 'show' : 'hide', visible ? (data.showOptions || {}) : undefined);
        }
      }
    });
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () {
      var nextVisible = !document.hidden;
      if (visible !== nextVisible) {
        visible = nextVisible;
        emitLifecycle(visible ? 'show' : 'hide', visible ? {} : undefined);
      }
    });
  }

  var dy = {
    deferFeedReady: function () {
      return function markReady() {
        if (readyCalled) return;
        readyCalled = true;
        var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        readyAtMs = Math.round(now - bootAtMs);
        dy._readyMetrics = { readyCalled: true, firstPlayableFrameMs: readyAtMs };
      };
    },
    getSafeArea: function () { return computeSnapshot(); },
    refreshSafeArea: function () { return emitSafeArea(); },
    watchSafeArea: function (listener) {
      if (typeof listener !== 'function') return { unsubscribe: function () {} };
      if (safeListeners.indexOf(listener) === -1) safeListeners.push(listener);
      try { listener(computeSnapshot()); } catch (err) { console.error(err); }
      return {
        unsubscribe: function () {
          var idx = safeListeners.indexOf(listener);
          if (idx !== -1) safeListeners.splice(idx, 1);
        }
      };
    },
    onSafeAreaChange: function (listener) {
      if (typeof listener === 'function' && safeListeners.indexOf(listener) === -1) safeListeners.push(listener);
    },
    offSafeAreaChange: function (listener) {
      var idx = safeListeners.indexOf(listener);
      if (idx !== -1) safeListeners.splice(idx, 1);
    },
    onLifecycleChange: function (listener) {
      if (typeof listener !== 'function') return;
      if (lifecycleListeners.indexOf(listener) === -1) lifecycleListeners.push(listener);
      try { listener({ type: 'init', visible: visible, scene: currentScene }); } catch (err) { console.error(err); }
    },
    offLifecycleChange: function (listener) {
      var idx = lifecycleListeners.indexOf(listener);
      if (idx !== -1) lifecycleListeners.splice(idx, 1);
    },
    loadFont: function () { return null; },
    vibrateShort: function (options) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(14);
        if (options && typeof options.success === 'function') options.success({});
      } catch (err) {
        if (options && typeof options.fail === 'function') options.fail({ errMsg: String(err) });
      } finally {
        if (options && typeof options.complete === 'function') options.complete();
      }
    },
    vibrateLong: function (options) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(45);
        if (options && typeof options.success === 'function') options.success({});
      } catch (err) {
        if (options && typeof options.fail === 'function') options.fail({ errMsg: String(err) });
      } finally {
        if (options && typeof options.complete === 'function') options.complete();
      }
    },
    loadArchive: function () {
      if (typeof memoryArchive === 'string') {
        return Promise.resolve({ ok: true, code: 0, exist: true, archive: memoryArchive, updateTime: Date.now() });
      }
      return Promise.resolve({ ok: true, code: 0, exist: false, archive: '' });
    },
    saveArchive: function (text) {
      if (typeof text !== 'string' || text.length > 500 * 1024) return Promise.resolve({ ok: false, code: 400 });
      memoryArchive = text;
      return Promise.resolve({ ok: true, code: 0 });
    },
    getLongArticleInfo: function () { return { appId: 'niebao-fannao-pu', scene: currentScene }; },
    _readyMetrics: { readyCalled: false, firstPlayableFrameMs: null }
  };

  global.dy = dy;
})(typeof window !== 'undefined' ? window : globalThis);
