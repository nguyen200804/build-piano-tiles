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

  return { MIN, MAX, isBlack, getKey, hitTest };
})();
