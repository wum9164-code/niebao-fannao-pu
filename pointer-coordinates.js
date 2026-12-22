export function pointerToCanvasUV(e, canvas) {
  if (!e || !canvas) return null;
  if (Number.isFinite(e.canvasX) && Number.isFinite(e.canvasY)) {
    if (!(canvas.width > 0 && canvas.height > 0)) return null;
    return { x: e.canvasX / canvas.width, y: e.canvasY / canvas.height };
  }
  if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return null;
  const rect = canvas.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) return null;
  return {
    x: (e.clientX - rect.left) / rect.width,
    y: (e.clientY - rect.top) / rect.height,
  };
}
