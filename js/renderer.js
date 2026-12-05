// Vẽ nốt rơi + bàn phím lên canvas
const Renderer = (() => {
  const canvas = document.getElementById('stage');
  const c = canvas.getContext('2d');
  const layout = { w: 0, h: 0, keyH: 0, keyTop: 0 };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const wrap = canvas.parentElement;
    const w = Keyboard.TOTAL_W, h = wrap.clientHeight;   // phím trắng rộng 40px
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout.w = w;
    layout.h = h;
    layout.keyH = Math.min(150, h * 0.22);
    layout.keyTop = h - layout.keyH;
  }
  function centerOnMiddleC() {
    const wrap = canvas.parentElement;
    wrap.scrollLeft = Keyboard.getKey(60, layout.w).x - wrap.clientWidth / 2;
  }
  window.addEventListener('resize', resize);
  function setZoomX(wpx) {                    // zoom ngang: đổi độ rộng 1 phím trắng
    wpx = Math.min(96, Math.max(6, Math.round(wpx)));
    if (wpx === Keyboard.WHITE_W) return;
    const wrap = canvas.parentElement;
    const ratio = (wrap.scrollLeft + wrap.clientWidth / 2) / layout.w;
    Keyboard.setWhiteWidth(wpx);
    resize();
    wrap.scrollLeft = ratio * layout.w - wrap.clientWidth / 2;
  }

  const WHITE_NOTE_H = 40;      // chiều dài nốt phím trắng (px)
  const NOTE_WHITE = '#00DFED'; // nốt phím trắng
  const NOTE_BLACK = '#00B3BF'; // nốt phím đen

  function drawNotes(song, time, speed) {
    const hitY = layout.keyTop;
    const notes = song.notes;
    if (song._maxDur === undefined) song._maxDur = notes.reduce((a, n) => Math.max(a, n.duration), 0);
    // chỉ duyệt các nốt trong vùng nhìn thấy (notes đã sắp xếp theo time)
    const tMin = time - song._maxDur - 0.1;
    let lo = 0, hi = notes.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (notes[mid].time < tMin) lo = mid + 1; else hi = mid; }
    const tMax = time + hitY / speed + 0.1;
    for (let i = lo; i < notes.length; i++) {
      const n = notes[i];
      if (n.time > tMax) break;
      const bottom = hitY - (n.time - time) * speed;
      const k = Keyboard.getKey(n.midi, layout.w);
      const h = n.duration * speed;
      const top = bottom - h;
      if (top > hitY || bottom < 0) continue;
      const drawBottom = Math.min(bottom, hitY);
      c.fillStyle = tileColor(n.type, k.black);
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
      c.fillStyle = active.has(m) ? NOTE_WHITE : '#f5f5f5';
      c.fillRect(k.x, keyTop, k.w, keyH);
      c.strokeStyle = '#444';
      c.strokeRect(k.x, keyTop, k.w, keyH);
    }
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (!Keyboard.isBlack(m)) continue;
      const k = Keyboard.getKey(m, w);
      c.fillStyle = active.has(m) ? NOTE_BLACK : '#111';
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
  centerOnMiddleC();
  return { render, layout, canvas, resize, setZoomX };
})();
