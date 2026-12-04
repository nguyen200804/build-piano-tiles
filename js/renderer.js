// Vẽ nốt rơi + bàn phím lên canvas
const Renderer = (() => {
  const canvas = document.getElementById('stage');
  const c = canvas.getContext('2d');
  const layout = { w: 0, h: 0, keyH: 0, keyTop: 0 };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout.w = r.width;
    layout.h = r.height;
    layout.keyH = Math.min(150, r.height * 0.22);
    layout.keyTop = r.height - layout.keyH;
  }
  window.addEventListener('resize', resize);

  const hue = m => (m % 12) * 30;

  function drawNotes(song, time, speed) {
    const hitY = layout.keyTop;
    for (const n of song.notes) {
      const bottom = hitY - (n.time - time) * speed;
      const h = n.duration * speed;
      const top = bottom - h;
      if (top > hitY || bottom < 0) continue;
      const k = Keyboard.getKey(n.midi, layout.w);
      const drawBottom = Math.min(bottom, hitY);
      c.fillStyle = `hsl(${hue(n.midi)}, 80%, ${k.black ? 45 : 60}%)`;
      c.beginPath();
      c.roundRect(k.x + 1, top, k.w - 2, drawBottom - top, 4);
      c.fill();
    }
  }

  function drawKeyboard(active) {
    const { w, keyTop, keyH } = layout;
    // phím trắng trước
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (Keyboard.isBlack(m)) continue;
      const k = Keyboard.getKey(m, w);
      c.fillStyle = active.has(m) ? `hsl(${hue(m)}, 80%, 65%)` : '#f5f5f5';
      c.fillRect(k.x, keyTop, k.w, keyH);
      c.strokeStyle = '#444';
      c.strokeRect(k.x, keyTop, k.w, keyH);
    }
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (!Keyboard.isBlack(m)) continue;
      const k = Keyboard.getKey(m, w);
      c.fillStyle = active.has(m) ? `hsl(${hue(m)}, 80%, 50%)` : '#111';
      c.fillRect(k.x, keyTop, k.w, keyH * 0.62);
    }
    // vạch đỏ ở đầu bàn phím
    c.fillStyle = '#e11d48';
    c.fillRect(0, keyTop - 2, w, 3);
  }

  function drawGrid() {
    // đường kẻ dọc mờ theo phím C
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (m % 12 !== 0) continue;
      const k = Keyboard.getKey(m, layout.w);
      c.beginPath(); c.moveTo(k.x, 0); c.lineTo(k.x, layout.keyTop); c.stroke();
    }
  }

  function render(song, time, speed, active) {
    c.fillStyle = '#14141c';
    c.fillRect(0, 0, layout.w, layout.h);
    drawGrid();
    if (song) drawNotes(song, time, speed);
    drawKeyboard(active);
  }

  resize();
  return { render, layout, canvas, resize };
})();
