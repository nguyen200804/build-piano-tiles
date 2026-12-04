// Chơi thủ công: click chuột / chạm vào phím đàn
const Input = (() => {
  const manual = new Set(); // các phím đang được nhấn tay
  let current = null;

  function pos(e) {
    const r = Renderer.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function press(e) {
    const [x, y] = pos(e);
    const m = Keyboard.hitTest(x, y, Renderer.layout.w, Renderer.layout.keyTop, Renderer.layout.keyH);
    if (m !== null && m !== current) {
      release();
      current = m;
      manual.add(m);
      AudioEngine.playNote(m, 0.6, 0.9);
    }
  }
  function release() {
    if (current !== null) manual.delete(current);
    current = null;
  }

  const cv = Renderer.canvas;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); press(e); });
  cv.addEventListener('pointermove', e => { if (e.buttons) press(e); });
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);

  return { manual };
})();
