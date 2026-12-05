// Bố cục bàn phím 88 phím (MIDI 21..108)
const Keyboard = (() => {
  const MIN = 21, MAX = 108;
  const BLACK = new Set([1, 3, 6, 8, 10]);
  const isBlack = m => BLACK.has(m % 12);

  // chỉ số phím trắng cho mỗi nốt
  const whiteIndex = {};
  let whiteCount = 0;
  for (let m = MIN; m <= MAX; m++) {
    if (!isBlack(m)) whiteIndex[m] = whiteCount++;
  }

  // trả về {x, w, black} theo chiều rộng canvas
  function getKey(midi, width) {
    const ww = width / whiteCount;
    if (!isBlack(midi)) return { x: whiteIndex[midi] * ww, w: ww, black: false };
    const bw = ww * 0.6;
    return { x: (whiteIndex[midi - 1] + 1) * ww - bw / 2, w: bw, black: true };
  }

  // tìm phím tại toạ độ (ưu tiên phím đen)
  function hitTest(px, py, width, keyTop, keyH) {
    if (py < keyTop) return null;
    for (const pass of [true, false]) {
      for (let m = MIN; m <= MAX; m++) {
        if (isBlack(m) !== pass) continue;
        const k = getKey(m, width);
        const h = k.black ? keyH * 0.62 : keyH;
        if (px >= k.x && px <= k.x + k.w && py <= keyTop + h) return m;
      }
    }
    return null;
  }

  let WHITE_W = 40;                   // chiều rộng phím trắng (px) - đổi được (zoom ngang)
  let TOTAL_W = whiteCount * WHITE_W; // tổng chiều rộng bàn phím 88 phím
  function setWhiteWidth(w) { WHITE_W = w; TOTAL_W = whiteCount * w; }

  // Nốt phím trắng nhường chỗ cho nốt phím đen kề bên (cùng lúc) để không đè lên nhau.
  // Gọi resolveOverlaps trước khi vẽ, rồi dùng noteSpan để lấy {x, w} thực tế.
  function resolveOverlaps(list, getStart, getLen) {
    const byMidi = new Map();
    for (const n of list) {
      if (!byMidi.has(n.midi)) byMidi.set(n.midi, []);
      byMidi.get(n.midi).push(n);
      n._cutL = 0; n._cutR = 0;
    }
    const overlap = (a, b) => getStart(a) < getStart(b) + getLen(b) && getStart(b) < getStart(a) + getLen(a);
    for (const n of list) {
      if (isBlack(n.midi)) continue;
      const k = getKey(n.midi, TOTAL_W);
      for (const b of byMidi.get(n.midi - 1) || []) {   // phím đen bên trái
        if (!isBlack(b.midi) || !overlap(n, b)) continue;
        const bk = getKey(b.midi, TOTAL_W);
        n._cutL = Math.max(n._cutL, bk.x + bk.w - k.x);
      }
      for (const b of byMidi.get(n.midi + 1) || []) {   // phím đen bên phải
        if (!isBlack(b.midi) || !overlap(n, b)) continue;
        const bk = getKey(b.midi, TOTAL_W);
        n._cutR = Math.max(n._cutR, k.x + k.w - bk.x);
      }
    }
  }
  function noteSpan(n, k) {
    const l = n._cutL || 0, r = n._cutR || 0;
    return { x: k.x + l, w: Math.max(2, k.w - l - r) };
  }

  return {
    MIN, MAX, isBlack, getKey, hitTest, resolveOverlaps, noteSpan, setWhiteWidth, whiteCount,
    get WHITE_W() { return WHITE_W; },
    get TOTAL_W() { return TOTAL_W; },
  };
})();
