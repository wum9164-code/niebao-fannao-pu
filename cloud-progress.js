const MIN_SAVE_INTERVAL_MS = 3200;

export function createWorkshopStore(onUpdate) {
  const store = {
    best: 0, totalPopped: 0, roundsPlayed: 0,
    loaded: false, loading: false, dirty: false, saving: false,
    lastSaveAt: 0, retryTimer: null,
  };

  function notify() {
    if (typeof onUpdate === 'function') {
      try { onUpdate(store); } catch (_) {}
    }
  }

  function mergeSnapshot(remote) {
    if (!remote || typeof remote !== 'object') return;
    if (Number.isFinite(remote.best) && remote.best > store.best) store.best = Math.floor(remote.best);
    if (Number.isFinite(remote.totalPopped) && remote.totalPopped > store.totalPopped) store.totalPopped = Math.floor(remote.totalPopped);
    if (Number.isFinite(remote.roundsPlayed) && remote.roundsPlayed > store.roundsPlayed) store.roundsPlayed = Math.floor(remote.roundsPlayed);
  }

  function flushSave() {
    if (!store.loaded || !store.dirty || store.saving) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    const now = Date.now();
    const wait = MIN_SAVE_INTERVAL_MS - (now - store.lastSaveAt);
    if (wait > 0) {
      if (store.retryTimer === null) {
        store.retryTimer = setTimeout(function () { store.retryTimer = null; flushSave(); }, wait);
      }
      return;
    }
    store.saving = true;
    store.dirty = false;
    store.lastSaveAt = now;
    const payload = JSON.stringify({ v: 1, best: store.best, totalPopped: store.totalPopped, roundsPlayed: store.roundsPlayed });
    Promise.resolve()
      .then(function () { return dy.saveArchive(payload); })
      .then(function (res) { if (!res || !res.ok) store.dirty = true; })
      .catch(function () { store.dirty = true; })
      .finally(function () { store.saving = false; if (store.dirty) flushSave(); });
  }

  function start() {
    if (store.loaded || store.loading) return;
    if (typeof dy === 'undefined' || typeof dy.loadArchive !== 'function') return;
    store.loading = true;
    Promise.resolve()
      .then(function () { return dy.loadArchive(); })
      .then(function (res) {
        if (!res || !res.ok) return;
        if (res.exist && typeof res.archive === 'string' && res.archive.length > 0) {
          mergeSnapshot(JSON.parse(res.archive));
        }
        store.loaded = true;
        notify();
        if (store.dirty) flushSave();
      })
      .catch(function () {})
      .finally(function () { store.loading = false; });
  }

  function recordRound(score, poppedCount) {
    const cleanScore = Math.max(0, Math.floor(score || 0));
    const cleanPopped = Math.max(0, Math.floor(poppedCount || 0));
    const isNewBest = cleanScore > store.best && cleanScore > 0;
    if (cleanScore > store.best) store.best = cleanScore;
    store.totalPopped += cleanPopped;
    store.roundsPlayed += 1;
    store.dirty = true;
    notify();
    flushSave();
    return isNewBest;
  }

  function dispose() {
    if (store.retryTimer !== null) { clearTimeout(store.retryTimer); store.retryTimer = null; }
  }

  return {
    get best() { return store.best; },
    get totalPopped() { return store.totalPopped; },
    get roundsPlayed() { return store.roundsPlayed; },
    start, recordRound, dispose,
  };
}
