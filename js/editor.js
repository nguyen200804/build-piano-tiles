// Piano roll dọc (giống Synthesia): trục ngang = phím đàn, trục dọc = thời gian (đi lên).
// Nốt lưu theo "beat" (phách), không phụ thuộc BPM.
let BEAT_H = 40;                 // px cho 1 beat (zoom dọc)
const KEY_H = 110;
let W = Keyboard.TOTAL_W;            // bề rộng bàn phím (px) = số phím trắng x độ rộng 1 phím (zoom ngang)
let TOTAL_BEATS = 128;           // độ dài bản nhạc (beat) = số ô x 4, đổi được bằng ô 'Số ô'
const PAD_BOTTOM = 32;                       // chừa khoảng trống dưới beat 0 để thanh cuộn ngang không che nốt đầu bài
let BASE = TOTAL_BEATS * BEAT_H + 4;      // y của beat 0      // y của beat 0 (nằm sát đáy vùng cuộn)
let H = BASE + PAD_BOTTOM;                 // canvas cao hơn beat 0 một đoạn PAD_BOTTOM
const NOTE_WHITE = '#00DFED', NOTE_BLACK = '#00B3BF';

const wrap = document.getElementById('wrap');
const cv = document.getElementById('roll');
const ctx = cv.getContext('2d');
cv.width = W;
// canvas chỉ cao bằng khung nhìn (dính trên cùng), vùng cuộn do #spacer tạo ra -> zoom lớn vẫn nhẹ
const spacer = document.getElementById('spacer');
function sizeCanvas() {
  H = BASE + PAD_BOTTOM;   // vùng cuộn kéo xuống tới beat 0 + dải trống, để thấy cả nốt dạo đầu (trước vạch ô đầu tiên)
  const vh = Math.max(1, wrap.clientHeight);
  if (cv.height !== vh) cv.height = vh;
  spacer.style.height = H + 'px';
  spacer.style.marginTop = -vh + 'px';
}

// bàn phím nằm cố định bên dưới vùng cuộn (canvas riêng), chỉ cuộn ngang theo vùng nốt
const kbWrap = document.getElementById('kbWrap');
const kb = document.getElementById('kb');
const kctx = kb.getContext('2d');
kb.width = W;
kb.height = KEY_H;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const $ = id => document.getElementById(id);
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);

let notes = [];                 // nốt của hạng sao đang chọn
const sets = { 1: notes, 2: [], 3: [] };   // 3 hạng sao (id 1,2,3 trong JSON game), mỗi hạng có tay phải + tay trái
let curId = 1;
// Nhóm nốt đặc biệt N<...>: các nốt cùng loại + cùng số nhóm (grp) và nằm liền nhau thì xuất chung 1 nhóm.
// Muốn tách thành 5<..>,5<..> thì cho chúng khác nhóm (nút "Nhóm mới" / "Gộp nốt chọn thành 1 nhóm").
let grpSeq = 0;
let curGrp = ++grpSeq;                        // nhóm đang dùng: nốt mới vẽ sẽ thuộc nhóm này
function updateGrpLabel() { const el = document.getElementById('grpLabel'); if (el) el.textContent = 'Nhóm #' + curGrp; }
function newGroup() { curGrp = ++grpSeq; updateGrpLabel(); }
const offsets = { 1: 0, 2: 0, 3: 0 };       // lệch vạch ô nhạc (beat) cho từng hạng sao, vd id 1 có nốt dạo đầu 0.25 beat
const barOff = () => offsets[curId] || 0;
const leadMute = { 1: { R: false, L: false }, 2: { R: false, L: false }, 3: { R: false, L: false } };   // track bắt đầu bằng mute[...] trong file gốc
const handOf = n => n.hand || (n.midi >= 60 ? 'R' : 'L');   // R = tay phải (chạm), L = tay trái (đệm)
function setNotes(arr) { notes = arr; sets[curId] = arr; }                 // {midi, start, len} (beat)
let drag = null;
let playing = false, playStart = 0, playBeat = 0, nextIdx = 0, sorted = [];

const yOf = b => BASE - b * BEAT_H;
const snap = () => +$('snap').value;
const bpm = () => Math.max(30, +$('bpm').value || 120);
const snapTo = b => { const o = barOff(); return Math.max(0, Math.round((b - o) / snap()) * snap() + o); };
const keyRect = m => Keyboard.getKey(m, W);

// ---------- vẽ ----------
// Gom nhiều yêu cầu vẽ trong 1 khung hình, và chỉ vẽ phần đang nhìn thấy (nhanh khi bài dài).
let drawPending = false;
function draw() {
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => { drawPending = false; render(); });
}

function render() {
  renderedTop = wrap.scrollTop;
  sizeCanvas();
  ctx.setTransform(1, 0, 0, 1, 0, -wrap.scrollTop);   // vẽ theo toạ độ toàn bài, canvas chỉ là cửa sổ
  const MARGIN = 80;
  const vTop = Math.max(0, wrap.scrollTop - MARGIN);                       // dải y đang nhìn thấy
  const vBot = Math.min(H, wrap.scrollTop + wrap.clientHeight + MARGIN);
  const laneTop = Math.min(vTop, BASE), laneBot = Math.min(vBot, BASE);
  const bLo = (BASE - vBot) / BEAT_H, bHi = (BASE - vTop) / BEAT_H;        // dải beat nhìn thấy

  ctx.fillStyle = '#14141c';
  ctx.fillRect(0, vTop, W, vBot - vTop);

  // làn phím
  if (laneBot > laneTop) {
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (Keyboard.isBlack(m)) continue;
      const k = keyRect(m);
      ctx.fillStyle = '#1d1d28';
      ctx.fillRect(k.x, laneTop, k.w, laneBot - laneTop);
      ctx.fillStyle = m % 12 === 0 ? '#4a4a60' : '#2a2a38';   // vạch C đậm hơn
      ctx.fillRect(k.x, laneTop, 1, laneBot - laneTop);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (!Keyboard.isBlack(m)) continue;
      const k = keyRect(m);
      ctx.fillRect(k.x, laneTop, k.w, laneBot - laneTop);
    }
  }

  // vạch thời gian (gộp thành 2 nét vẽ: vạch beat và vạch lẻ)
  ctx.font = '10px sans-serif';
  const st = snap();
  const off = barOff();
  const j0 = Math.max(0, Math.floor((bLo - off) / st)), bMax = Math.min(TOTAL_BEATS, bHi);
  // vạch lưới dịch theo độ lệch ô nhạc để khớp với vạch ô và vị trí nốt
  for (const major of [true, false]) {
    ctx.beginPath(); ctx.strokeStyle = major ? '#333' : '#232330';
    for (let j = j0, b = off + j * st; b <= bMax; j++, b = off + j * st) {
      const isBeat = Math.abs(j * st - Math.round(j * st)) < 1e-9;
      if (isBeat !== major) continue;
      const y = Math.round(yOf(b)) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
  }
  // vạch ô nhạc (mỗi 4 beat = 1I, bắt đầu từ vị trí lệch)
  const k0 = Math.max(0, Math.floor((bLo - off) / 4));
  ctx.beginPath(); ctx.strokeStyle = '#666';
  for (let k = k0, b = off + 4 * k; b <= Math.min(TOTAL_BEATS, bHi); k++, b = off + 4 * k) {
    const y = Math.round(yOf(b)) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#9a9a9a';
  for (let k = k0, b = off + 4 * k; b <= Math.min(TOTAL_BEATS, bHi); k++, b = off + 4 * k) {
    ctx.fillText('ô ' + (k + 1), 4, yOf(b) - 3);
  }

  // nốt: chỉ xử lý các nốt trong dải nhìn thấy (nốt trắng nhường chỗ cho nốt đen kề bên)
  const vis = notes.filter(n => n.start <= bHi && n.start + n.len >= bLo - 0.01);
  Keyboard.resolveOverlaps(vis, n => n.start, n => n.len);
  for (const n of vis) {
    const k = keyRect(n.midi);
    ctx.globalAlpha = handOf(n) === 'L' ? 0.5 : 1;   // tay trái mờ hơn
    ctx.fillStyle = tileColor(handOf(n) === 'L' ? 'normal' : n.type, k.black);
    ctx.beginPath();
    const sp = Keyboard.noteSpan(n, k);
    const nh = Math.max(3, n.len * BEAT_H - 1);   // nốt rất ngắn vẫn hiện tối thiểu 3px
    const yb = Math.round(yOf(n.start)) + 0.5;   // đáy nốt trùng đúng vạch lưới
    ctx.roundRect(sp.x + 1, yb - nh, sp.w - 2, nh, 3);
    ctx.fill();
    if (handOf(n) === 'L') { ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); }
    if (errorNotes.has(n)) {   // nốt gây lỗi xuất: viền trắng + đỏ xen kẽ
      ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.setLineDash([6, 6]); ctx.strokeStyle = '#e11d48'; ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    if (selected.has(n)) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; }   // nốt đang chọn: viền vàng
  }
  ctx.globalAlpha = 1;
  // khung nét đứt quanh mỗi nhóm N<...> (kèm số nhóm) để thấy nốt nào xuất chung
  const boxes = new Map();
  for (const n of vis) {
    if (!n.grp || !n.type || n.type === 'normal') continue;
    const r = noteRect(n), b = boxes.get(n.grp);
    if (!b) boxes.set(n.grp, { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h, t: n.type });
    else { b.x0 = Math.min(b.x0, r.x); b.y0 = Math.min(b.y0, r.y); b.x1 = Math.max(b.x1, r.x + r.w); b.y1 = Math.max(b.y1, r.y + r.h); }
  }
  ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.font = '10px sans-serif';
  for (const [g, b] of boxes) {
    ctx.strokeRect(b.x0 - 2.5, b.y0 - 2.5, b.x1 - b.x0 + 5, b.y1 - b.y0 + 5);
    ctx.fillText((Tiles[b.t].prefix || '') + '< #' + g, b.x0, b.y0 - 5);
  }
  ctx.setLineDash([]);
  $('selCount').textContent = selected.size ? 'Đã chọn: ' + selected.size : '';

  // nhãn vạch beat 0 (đầu bài) nằm trong dải trống phía dưới
  if (vBot > BASE) {
    ctx.strokeStyle = '#e11d48'; ctx.beginPath(); ctx.moveTo(0, BASE + 0.5); ctx.lineTo(W, BASE + 0.5); ctx.stroke();
    ctx.fillStyle = '#e11d48'; ctx.fillText('beat 0 (đầu bài)', 4, BASE + 13);
  }

  // thanh phát
  if (playing || playBeat > 0) {
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, yOf(playBeat)); ctx.lineTo(W, yOf(playBeat)); ctx.stroke();
    ctx.lineWidth = 1;
  }

  drawKeyboard();
}
// bàn phím (canvas riêng, luôn hiện ở đáy trang)
let kbSig = null;
function setZoomX(wpx) {                       // zoom ngang = đổi độ rộng 1 phím trắng
  wpx = Math.min(96, Math.max(6, Math.round(wpx)));
  if (wpx === Keyboard.WHITE_W) return;
  const ratio = (wrap.scrollLeft + wrap.clientWidth / 2) / W;   // giữ nguyên điểm đang ở giữa khung nhìn
  Keyboard.setWhiteWidth(wpx);
  W = Keyboard.TOTAL_W;
  cv.width = W; kb.width = W; kbSig = null;
  wrap.scrollLeft = ratio * W - wrap.clientWidth / 2;
  kbWrap.scrollLeft = wrap.scrollLeft;
  zoomX.value = wpx; zoomXVal.textContent = wpx + 'px/phím';
  try { localStorage.setItem('zoomX', wpx); } catch {}
  render();
}
function drawKeyboard() {
  const active = new Set();
  if (playing) for (const n of sorted) { if (n.start > playBeat) break; if (playBeat < n.start + n.len) active.add(n.midi); }
  const sig = [...active].sort((a, b) => a - b).join(',');
  if (sig === kbSig) return;                // phím sáng không đổi -> khỏi vẽ lại bàn phím
  kbSig = sig;
  const c = kctx;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, KEY_H);
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    c.fillStyle = active.has(m) ? NOTE_WHITE : '#f5f5f5';
    c.fillRect(k.x, 0, k.w, KEY_H);
    c.strokeStyle = '#444'; c.strokeRect(k.x, 0, k.w, KEY_H);
    if (m % 12 === 0) { c.fillStyle = '#555'; c.font = '10px sans-serif'; c.fillText(noteName(m), k.x + 2, KEY_H - 5); }
  }
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (!Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    c.fillStyle = active.has(m) ? NOTE_BLACK : '#111';
    c.fillRect(k.x, 0, k.w, KEY_H * 0.62);
  }
  c.fillStyle = '#e11d48';
  c.fillRect(0, 0, W, 3);
}
let renderedTop = -1;           // scrollTop của lần vẽ gần nhất
wrap.addEventListener('scroll', () => {
  kbWrap.scrollLeft = wrap.scrollLeft;
  if (wrap.scrollTop !== renderedTop) render();     // chỉ vẽ lại khi cuộn dọc thật sự (cuộn ngang / cuộn do Play đã vẽ rồi)
});
// kéo ngang trên dải phím đàn để cuộn (tiện cho cảm ứng)
let kbPan = null;
kb.style.touchAction = 'none';
kb.addEventListener('pointerdown', e => { kbPan = { x: e.clientX, left: wrap.scrollLeft }; kb.setPointerCapture(e.pointerId); });
kb.addEventListener('pointermove', e => { if (kbPan) wrap.scrollLeft = kbPan.left - (e.clientX - kbPan.x); });
kb.addEventListener('pointerup', () => { kbPan = null; });
kb.addEventListener('pointercancel', () => { kbPan = null; });


// đổi kích thước / xoay màn hình / mở-đóng menu -> canvas bám theo khung nhìn
const onResize = () => { sizeCanvas(); draw(); };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
if (window.ResizeObserver) new ResizeObserver(onResize).observe(wrap);

// ---------- zoom dọc ----------
const MAX_CANVAS_H = 31000;   // giới hạn chiều cao canvas của trình duyệt
function relayout(h, bars) {
  // giữ nguyên beat đang ở mép dưới khung nhìn
  const bottomBeat = (BASE - (wrap.scrollTop + wrap.clientHeight)) / BEAT_H;
  TOTAL_BEATS = bars * 4;
  const maxH = Math.max(6, Math.min(240, Math.floor(MAX_CANVAS_H / TOTAL_BEATS)));
  BEAT_H = Math.min(maxH, Math.max(6, Math.round(h)));
  BASE = TOTAL_BEATS * BEAT_H + 4;
  H = BASE + PAD_BOTTOM;
  sizeCanvas();
  wrap.scrollTop = Math.max(0, BASE - bottomBeat * BEAT_H - wrap.clientHeight);
  $('zoomY').max = maxH;
  $('zoomY').value = BEAT_H;
  $('zoomVal').textContent = BEAT_H + 'px/beat';
  $('barCount').value = bars;
  draw();
}
const setZoom = h => relayout(h, TOTAL_BEATS / 4);
// số ô tối thiểu để chứa hết nốt của cả 3 hạng sao (+4 ô trống)
function minBars() {
  let end = 0;
  for (const id of [1, 2, 3]) for (const n of sets[id]) end = Math.max(end, n.start + n.len);
  return Math.max(8, Math.ceil((end - barOff()) / 4) + 4);
}
function fitBars() {            // gọi sau khi nhập / mở file để đủ chỗ cho bài dài
  const need = minBars();
  if (need * 4 > TOTAL_BEATS) relayout(BEAT_H, need);
}
$('barCount').oninput = e => {
  const bars = Math.min(512, Math.max(minBars(), Math.round(+e.target.value) || 32));
  relayout(BEAT_H, bars);
};

$('zoomY').oninput = e => setZoom(+e.target.value);
$('zoomX').oninput = e => setZoomX(+e.target.value);
$('fitX').onclick = () => setZoomX(Math.floor(wrap.clientWidth / Keyboard.whiteCount));   // vừa khít chiều ngang màn hình
// Ctrl + lăn chuột: zoom dọc · Alt + lăn chuột: zoom ngang
wrap.addEventListener('wheel', e => {
  if (e.altKey) { e.preventDefault(); setZoomX(Keyboard.WHITE_W * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); return; }
  if (!e.ctrlKey) return;
  e.preventDefault();
  setZoom(BEAT_H * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
}, { passive: false });

// Cảm ứng: chụm 2 ngón để zoom (chiều ngang -> zoom ngang, chiều dọc -> zoom dọc)
const touches = new Map();
let pinch = null;
cv.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) {
    if (drag && drag.created) { const i = notes.indexOf(drag.note); if (i >= 0) notes.splice(i, 1); }   // bỏ nốt vừa lỡ chạm khi ngón thứ 2 xuống
    drag = null; marquee = null; updateMarqueeBox(); draw();
    const [a, b] = [...touches.values()];
    pinch = { dx: Math.max(30, Math.abs(a.x - b.x)), dy: Math.max(30, Math.abs(a.y - b.y)), zx: Keyboard.WHITE_W, zy: BEAT_H };
  }
}, true);
cv.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!pinch || touches.size < 2) return;
  const [a, b] = [...touches.values()];
  setZoomX(pinch.zx * Math.max(30, Math.abs(a.x - b.x)) / pinch.dx);
  setZoom(pinch.zy * Math.max(30, Math.abs(a.y - b.y)) / pinch.dy);
}, true);
const endTouch = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
cv.addEventListener('pointerup', endTouch, true);
cv.addEventListener('pointercancel', endTouch, true);

// ---------- chuột ----------
function pitchAt(x) {
  for (const pass of [true, false]) {
    for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
      if (Keyboard.isBlack(m) !== pass) continue;
      const k = keyRect(m);
      if (x >= k.x && x <= k.x + k.w) return m;
    }
  }
  return null;
}
function pointer(e) {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width), y = e.clientY - r.top + wrap.scrollTop;
  const touch = e.pointerType === 'touch';        // ngón tay to hơn con trỏ chuột: nới vùng chạm
  return { x, y, midi: pitchAt(x), beat: (BASE - y) / BEAT_H, tol: touch ? 10 / BEAT_H : 0, grab: touch ? 20 : 8 };
}
const inKeyboard = () => false;   // bàn phím là canvas riêng nên vùng nốt không chứa phím
function noteAt(p) {
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.midi === p.midi && p.beat >= n.start - (p.tol || 0) && p.beat <= n.start + n.len + (p.tol || 0)) return n;
  }
  return null;
}
const nearTop = (n, p) => p.y - yOf(n.start + n.len) < (p.grab || 8);

// ---------- chế độ thao tác (dùng cho cảm ứng: không có Shift / chuột phải) ----------
// draw: vẽ/kéo nốt · select: quét chọn, chạm để chọn · erase: chạm/lướt để xoá · pan: kéo để cuộn
let mode = 'draw';
function setMode(m) {
  mode = m;
  document.querySelectorAll('#modeGroup button').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  cv.style.touchAction = m === 'pan' ? 'auto' : 'none';     // pan: để trình duyệt cuộn bằng ngón tay
  cv.style.cursor = m === 'erase' ? 'not-allowed' : m === 'select' ? 'cell' : m === 'pan' ? 'grab' : 'crosshair';
}
document.querySelectorAll('#modeGroup button').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });
setMode('draw');
$('menuBtn').onclick = () => document.getElementById('toolbar').classList.toggle('open');

// ---------- chọn nhiều nốt ----------
// Shift + kéo trên vùng trống: quét chọn · Ctrl/Shift + click nốt: thêm/bỏ chọn · Ctrl+Shift + kéo: quét thêm
// Kéo 1 nốt đang chọn: di chuyển / đổi độ dài cả nhóm · Delete: xoá · phím mũi tên: dịch · Ctrl+A/C/V · Esc: bỏ chọn
const selected = new Set();
let marquee = null;              // {x0,y0,x1,y1}
let clipboard = [];
let lastBeat = 0;                // beat dưới con trỏ (dùng khi dán)

const marqueeBox = document.getElementById('marqueeBox');
function updateMarqueeBox() {          // khung quét chọn là phần tử DOM nên kéo chuột không tốn công vẽ canvas
  if (!marquee) { marqueeBox.style.display = 'none'; return; }
  marqueeBox.style.display = 'block';
  marqueeBox.style.left = Math.min(marquee.x0, marquee.x1) + 'px';
  marqueeBox.style.top = Math.min(marquee.y0, marquee.y1) + 'px';
  marqueeBox.style.width = Math.abs(marquee.x1 - marquee.x0) + 'px';
  marqueeBox.style.height = Math.abs(marquee.y1 - marquee.y0) + 'px';
}
function noteRect(n) {
  const sp = Keyboard.noteSpan(n, keyRect(n.midi));
  const nh = Math.max(3, n.len * BEAT_H - 1);
  return { x: sp.x, w: sp.w, y: yOf(n.start) - nh, h: nh };
}
function deleteSelected() {
  if (!selected.size) return;
  for (let i = notes.length - 1; i >= 0; i--) if (selected.has(notes[i])) notes.splice(i, 1);
  selected.clear();
  draw();
}
function applyStyleToSelected() {
  for (const n of selected) { n.type = $('tileType').value; n.hand = $('hand').value; }
  draw();
}
function nudgeSelected(dBeat, dMidi) {
  const list = [...selected];
  if (!list.length) return;
  dBeat = Math.max(dBeat, -Math.min(...list.map(n => n.start)));
  dMidi = Math.min(Math.max(dMidi, Keyboard.MIN - Math.min(...list.map(n => n.midi))), Keyboard.MAX - Math.max(...list.map(n => n.midi)));
  for (const n of list) { n.start += dBeat; n.midi += dMidi; }
  draw();
}
$('applySel').onclick = applyStyleToSelected;
$('delSel').onclick = deleteSelected;

cv.addEventListener('contextmenu', e => e.preventDefault());
// double-click vào nốt: đổi sang loại + tay đang chọn (áp dụng cả nhóm nếu nốt đó đang được chọn)
cv.addEventListener('dblclick', e => {
  const p = pointer(e);
  if (p.midi === null || inKeyboard(p)) return;
  const hit = noteAt(p);
  if (!hit) return;
  if (selected.has(hit)) applyStyleToSelected();
  else { hit.type = $('tileType').value; hit.hand = $('hand').value; draw(); }
});
for (const [key, t] of Object.entries(Tiles)) {
  const o = document.createElement('option');
  o.value = key; o.textContent = t.label;
  $('tileType').appendChild(o);
}
cv.addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;
  if (mode === 'pan') return;                   // để trình duyệt cuộn
  AudioEngine.init(); AudioEngine.resume();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  const p = pointer(e);
  const hit = (p.midi !== null && p.beat >= 0) ? noteAt(p) : null;

  if (mode === 'erase') {                       // chế độ xoá: chạm hoặc lướt qua nốt để xoá
    drag = { erase: true };
    if (hit) { notes.splice(notes.indexOf(hit), 1); selected.delete(hit); draw(); }
    return;
  }

  if (e.button === 2) {                       // chuột phải: xoá (cả nhóm nếu nốt đang được chọn)
    if (!hit) return;
    if (selected.has(hit)) deleteSelected();
    else { notes.splice(notes.indexOf(hit), 1); draw(); }
    return;
  }
  if ((e.shiftKey || mode === 'select') && !hit) {   // bắt đầu quét chọn
    if (!e.ctrlKey && !e.metaKey) selected.clear();
    marquee = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    updateMarqueeBox();
    draw();
    return;
  }
  if (hit && (e.shiftKey || e.ctrlKey || e.metaKey || (mode === 'select' && !selected.has(hit)))) {   // thêm / bỏ chọn 1 nốt
    if (selected.has(hit)) selected.delete(hit); else selected.add(hit);
    draw();
    return;
  }
  if (p.midi === null || p.beat < 0) return;

  if (hit) {
    if (!selected.has(hit)) selected.clear();            // click nốt chưa chọn -> chỉ thao tác nốt đó
    const group = selected.has(hit) ? [...selected] : [hit];
    drag = {
      note: hit, group, mode: nearTop(hit, p) ? 'resize' : 'move', dy: p.beat - hit.start,
      orig: new Map(group.map(n => [n, { start: n.start, len: n.len, midi: n.midi }])),
    };
  } else {
    selected.clear();
    const n = { midi: p.midi, start: snapTo(p.beat), len: +$('noteLen').value, type: $('tileType').value, hand: $('hand').value, grp: curGrp };
    notes.push(n);
    drag = { note: n, group: [n], mode: 'resize', created: true, orig: new Map([[n, { start: n.start, len: n.len, midi: n.midi }]]) };
  }
  draw();
});

window.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  const p = pointer(e);
  lastBeat = p.beat;
  if (drag && drag.erase) {                     // đang lướt xoá
    const h = (p.midi !== null && p.beat >= 0) ? noteAt(p) : null;
    if (h) { notes.splice(notes.indexOf(h), 1); selected.delete(h); draw(); }
    return;
  }
  if (marquee) { marquee.x1 = p.x; marquee.y1 = p.y; updateMarqueeBox(); return; }   // chỉ cập nhật khung DOM, không vẽ lại canvas
  if (!drag) {
    const h = p.midi !== null && !inKeyboard(p) ? noteAt(p) : null;
    if (mode === 'draw') cv.style.cursor = e.shiftKey ? 'cell' : (h && nearTop(h, p) ? 'ns-resize' : 'crosshair');
    return;
  }
  const o = drag.orig.get(drag.note);
  if (drag.mode === 'resize') {
    const newEnd = snapTo(p.beat) + (drag.created ? snap() : 0);
    const delta = newEnd - (o.start + o.len);
    for (const n of drag.group) n.len = Math.max(snap(), drag.orig.get(n).len + delta);
  } else {
    const origs = drag.group.map(n => drag.orig.get(n));
    let dBeat = snapTo(p.beat - drag.dy) - o.start;
    dBeat = Math.max(dBeat, -Math.min(...origs.map(x => x.start)));
    let dMidi = p.midi !== null ? p.midi - o.midi : (drag.lastDm || 0);
    dMidi = Math.min(Math.max(dMidi, Keyboard.MIN - Math.min(...origs.map(x => x.midi))), Keyboard.MAX - Math.max(...origs.map(x => x.midi)));
    drag.lastDm = dMidi;
    for (const n of drag.group) { const x = drag.orig.get(n); n.start = x.start + dBeat; n.midi = x.midi + dMidi; }
  }
  draw();
});
const endPointer = () => {
  if (marquee) {                                // kết thúc quét chọn
    const x0 = Math.min(marquee.x0, marquee.x1), x1 = Math.max(marquee.x0, marquee.x1);
    const y0 = Math.min(marquee.y0, marquee.y1), y1 = Math.max(marquee.y0, marquee.y1);
    for (const n of notes) {
      const r = noteRect(n);
      if (r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0) selected.add(n);
    }
    marquee = null;
    updateMarqueeBox();
    draw();
  }
  drag = null;
};
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);

// phím tắt
window.addEventListener('keydown', e => {
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const ctrl = e.ctrlKey || e.metaKey;
  if (e.key === 'Delete' || e.key === 'Backspace') { if (selected.size) { e.preventDefault(); deleteSelected(); } }
  else if (e.key === 'Escape') { selected.clear(); draw(); }
  else if (ctrl && e.key.toLowerCase() === 'a') { e.preventDefault(); notes.forEach(n => selected.add(n)); draw(); }
  else if (ctrl && e.key.toLowerCase() === 'c') {
    if (!selected.size) return;
    const base = Math.min(...[...selected].map(n => n.start));
    clipboard = [...selected].map(n => ({ ...n, start: n.start - base }));
  }
  else if (ctrl && e.key.toLowerCase() === 'v') {
    if (!clipboard.length) return;
    e.preventDefault();
    const at = snapTo(Math.max(0, lastBeat));
    selected.clear();
    const remap = new Map();                       // bản dán thuộc nhóm mới, không dính vào nhóm gốc
    for (const c of clipboard) {
      let g = c.grp || 0;
      if (g) { if (!remap.has(g)) remap.set(g, ++grpSeq); g = remap.get(g); }
      const n = { ...c, start: c.start + at, grp: g }; notes.push(n); selected.add(n);
    }
    draw();
  }
  else if (selected.size && !ctrl && ['0', '5', '6', '7', '8'].includes(e.key)) { e.preventDefault(); groupSelected(+e.key); }
  else if (selected.size && e.key.startsWith('Arrow')) {
    e.preventDefault();
    if (e.key === 'ArrowUp') nudgeSelected(snap(), 0);
    else if (e.key === 'ArrowDown') nudgeSelected(-snap(), 0);
    else if (e.key === 'ArrowLeft') nudgeSelected(0, -1);
    else nudgeSelected(0, 1);
  }
});

// ---------- phát ----------
let playEnd = null;   // beat kết thúc bài (tính 1 lần khi bấm Play)
function play() {
  playEnd = null;
  AudioEngine.init(); AudioEngine.resume();
  sorted = [...notes].sort((a, b) => a.start - b.start);
  playing = true;
  playStart = AudioEngine.now() - playBeat * 60 / bpm();
  nextIdx = sorted.findIndex(n => n.start >= playBeat);
  if (nextIdx < 0) nextIdx = sorted.length;
  $('playBtn').textContent = '⏸ Pause';
}
function pause() { playing = false; $('playBtn').textContent = '▶ Play'; }
function stop() { pause(); playBeat = 0; wrap.scrollTop = wrap.scrollHeight; draw(); }

function tick() {
  if (playing) {
    const spb = 60 / bpm();                                 // giây mỗi beat
    playBeat = (AudioEngine.now() - playStart) / spb;
    // lập lịch trước 120ms trên đồng hồ audio: tiếng đều dù khung hình bị chậm (điện thoại)
    while (nextIdx < sorted.length && sorted[nextIdx].start <= playBeat + 0.12 / spb) {
      const n = sorted[nextIdx++];
      AudioEngine.playNote(n.midi, n.len * spb, 0.8, playStart + n.start * spb);
    }
    if (playEnd === null) playEnd = notes.reduce((a, n) => Math.max(a, n.start + n.len), 0);
    const end = playEnd;
    if (playBeat > end + 1) { pause(); playBeat = 0; }
    // cuộn theo thanh phát
    wrap.scrollTop = Math.max(0, yOf(playBeat) - (wrap.clientHeight - 120));
    render();                    // vẽ đúng 1 lần mỗi khung hình (sự kiện scroll sẽ bỏ qua vì đã vẽ)
  }
  requestAnimationFrame(tick);
}

// ---------- nhập (import) file JSON game như "Devoted Cinderella.json" ----------
const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PREFIX_TYPE = { 5: 'double', 6: 'long', 7: 'slideRed', 8: 'slideOrange' };

function nameToMidi(name) {                 // "c1" -> 60, "#a2" -> 82, "F-1" -> 41
  const m = /^(#?)([A-Ga-g])(-?\d*)$/.exec(name.trim());
  if (!m) return null;
  const n = m[3] === '' ? 0 : parseInt(m[3], 10);
  const midi = 12 * (n + 4) + NOTE_BASE[m[2].toUpperCase()] + (m[1] ? 1 : 0);
  return midi >= Keyboard.MIN && midi <= Keyboard.MAX ? midi : null;
}
function lettersToUnits(str) {               // H..P hoặc Q..Y -> đơn vị 1/32 beat
  let u = 0;
  for (const ch of str) {
    const k = ch.charCodeAt(0);
    const idx = k >= 72 && k <= 80 ? k - 72 : k >= 81 && k <= 89 ? k - 81 : -1;   // H..P / Q..Y
    if (idx >= 0) u += DUR_LETTERS[idx][1];
  }
  return u;
}

// Giải mã 1 track thành danh sách nốt {midi,start,len,type,hand}
function parseScore(s, hand) {
  const out = [];
  let i = 0, pos = 0;
  function seq(until, type, grp) {
    while (i < s.length) {
      const ch = s[i];
      if (until && ch === until) { i++; return; }
      if (ch === ';' && until === null && out.firstSemi === undefined) out.firstSemi = pos / UPS;   // vạch ô nhạc đầu tiên
      if (ch === ',' || ch === ';' || /\s/.test(ch)) { i++; continue; }
      if (/\d/.test(ch) && s[i + 1] === '<') {             // nhóm 5<..> 6<..> 7<..> 8<..>
        const prefix = +ch; i += 2;
        seq('>', PREFIX_TYPE[prefix] || type, ++grpSeq);   // mỗi N<...> là một nhóm riêng
        continue;
      }
      if (/[Q-Y]/.test(ch)) {                              // khoảng trắng (nghỉ)
        const m = /^[Q-Y]+/.exec(s.slice(i));
        pos += lettersToUnits(m[0]); i += m[0].length;
        continue;
      }
      let midis = [];
      if (ch === '(') {                                    // hợp âm (a.b.c)
        const j = s.indexOf(')', i);
        if (j < 0) break;
        midis = s.slice(i + 1, j).split('.').map(nameToMidi).filter(v => v !== null);
        i = j + 1;
      } else if (s.startsWith('mute', i)) {                // nốt câm = nghỉ
        if (!out.length && pos === 0) out.startsWithMute = true;
        i += 4;
      } else {
        const m = /^#?[A-Ga-g]-?\d*/.exec(s.slice(i));
        if (!m) { i++; continue; }
        const v = nameToMidi(m[0]);
        if (v !== null) midis = [v];
        i += m[0].length;
      }
      let units = 0;
      if (s[i] === '[') {
        const j = s.indexOf(']', i);
        units = lettersToUnits(s.slice(i + 1, j < 0 ? s.length : j));
        i = j < 0 ? s.length : j + 1;
      }
      for (const midi of midis) {
        out.push({ midi, start: pos / UPS, len: Math.max(1, units) / UPS, type: type || 'normal', hand, grp: grp || 0 });
      }
      pos += units;
    }
  }
  seq(null, 'normal', 0);
  return out;
}

function importGame(d) {
  if (Object.values(sets).some(a => a.length) && !confirm('Nhập file game sẽ thay toàn bộ bản nhạc hiện tại. Tiếp tục?')) return;
  for (const id of [1, 2, 3]) sets[id] = [];
  selected.clear();
  let count = 0;
  for (const mu of d.musics || []) {
    if (![1, 2, 3].includes(mu.id)) continue;
    const [right = '', left = ''] = mu.scores || [];
    const pr = parseScore(right, 'R'), pl = parseScore(left, 'L');
    leadMute[mu.id] = { R: !!pr.startsWithMute, L: !!pl.startsWithMute };
    sets[mu.id] = [...pr, ...pl];
    const fs = pr.firstSemi !== undefined ? pr.firstSemi : pl.firstSemi;       // suy ra độ lệch vạch ô nhạc từ dấu ; đầu tiên
    offsets[mu.id] = fs === undefined ? 0 : +(fs % 4).toFixed(5);
    count += sets[mu.id].length;
  }
  notes = sets[curId];
  $('barOffset').value = barOff();
  if (d.baseBpm) $('bpm').value = d.baseBpm;
  syncGrpSeq();
  fitBars();
  pause(); playBeat = 0;
  wrap.scrollTop = wrap.scrollHeight;     // cuộn về đầu bài (beat 0) để thấy ngay các nốt mở đầu
  draw();
  alert(`Đã nhập ${count} nốt (${(d.musics || []).map(m => m.id + ' sao').join(', ')}).`);
}

// ---------- chuyển đổi / lưu ----------
function syncGrpSeq() {                       // sau khi nạp dữ liệu: nhóm mới phải có số chưa dùng
  let m = 0;
  for (const id of [1, 2, 3]) for (const n of sets[id]) m = Math.max(m, n.grp || 0);
  grpSeq = Math.max(grpSeq, m);
  newGroup();
}
$('newGrp').onclick = newGroup;
// Gộp các nốt đang chọn thành 1 nhóm loại N<...> (N = 5, 6, 7 hoặc 8); N = 0 -> bỏ nhóm (nốt thường)
function groupSelected(prefix) {
  if (!selected.size) return;
  const type = prefix === 0 ? 'normal' : Object.keys(Tiles).find(k => Tiles[k].prefix === prefix);
  if (!type) return;
  const g = ++grpSeq;                              // 1 số nhóm mới cho cả bộ nốt -> xuất thành đúng 1 nhóm N<...>
  for (const n of selected) { n.type = type; n.grp = type === 'normal' ? 0 : g; }
  draw();
}
document.querySelectorAll('#grpBtns button').forEach(b => {
  const prefix = +b.dataset.prefix;
  if (prefix) { const t = Object.values(Tiles).find(x => x.prefix === prefix); if (t) { b.style.background = t.white; b.style.color = '#000'; } }
  b.onclick = () => groupSelected(prefix);
});
updateGrpLabel();
function loadData(d) {
  const src = d.sets || { 1: d.notes || [] };          // tương thích file cũ (chỉ có notes)
  for (const id of [1, 2, 3]) sets[id] = src[id] || [];
  selected.clear();
  for (const id of [1, 2, 3]) {
    offsets[id] = (d.offsets && d.offsets[id]) || 0;
    leadMute[id] = (d.leadMute && d.leadMute[id]) || { R: false, L: false };
  }
  notes = sets[curId];
  $('barOffset').value = barOff();
  $('bpm').value = d.bpm || 120;
  syncGrpSeq();
  fitBars();
}
$('starId').onchange = e => {
  pause(); playBeat = 0; selected.clear();
  curId = +e.target.value;
  notes = sets[curId];
  $('barOffset').value = barOff();
  draw();
};
$('barOffset').oninput = e => { offsets[curId] = Math.min(3.875, Math.max(0, +e.target.value || 0)); sizeCanvas(); draw(); };
function toSong() {
  const spb = 60 / bpm();
  const list = notes.map(n => ({ midi: n.midi, time: n.start * spb, duration: n.len * spb * 0.95, velocity: 0.8, type: handOf(n) === 'L' ? 'normal' : (n.type || 'normal') }))
    .sort((a, b) => a.time - b.time);
  const duration = list.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  return { title: 'Bài hát tự vẽ (' + curId + ' sao)', notes: list, duration };
}

// ---------- xuất JSON theo mẫu game (như "Devoted Cinderella.json") ----------
// Định dạng: {baseBpm, musics:[{id, baseBeats, scores:[track1, track2]}]}
// Mỗi track là chuỗi token: "c1[K]" = nốt c1, "(a.b.c)[LM]" = hợp âm, "T" = nghỉ (khoảng trắng).
// Chữ trong [] là khoảng thời gian tới nốt kế tiếp (cộng dồn):
//   Nốt   : H=8 I=4 J=2 K=1 L=1/2 M=1/4 N=1/8 O=1/16 P=1/32 (beat)   vd: LM = 3/4 beat, KL = 1.5 beat
//   Nghỉ  : Q..Y có cùng giá trị với H..P (Q=8 beat ... T=1 beat ... Y=1/32 beat), viết thành token riêng
const DUR_LETTERS = [['H', 256], ['I', 128], ['J', 64], ['K', 32], ['L', 16], ['M', 8], ['N', 4], ['O', 2], ['P', 1]]; // đơn vị 1/32 beat
const MAX_STEP = 511; // tổng H..P
const UPS = 32;      // đơn vị trên 1 beat

function durLetters(u, rest = false) {   // u: đơn vị 1/32 beat (<= 511); rest=true -> chữ Q..Y
  let s = '';
  for (const [c, v] of DUR_LETTERS) if (u >= v) { s += rest ? String.fromCharCode(c.charCodeAt(0) + 9) : c; u -= v; }
  return s;
}
function restTokens(u) {
  const out = [];
  while (u > 0) { const c = Math.min(u, MAX_STEP); out.push(durLetters(c, true)); u -= c; }
  return out;
}
const sampleName = m => AudioEngine.fileName(m).replace(/\.[a-z0-9]+$/i, '');

function encodeTrack(list, totalUnits, off = 0, useMute = false) {
  const q = b => Math.round(b * UPS);
  const groups = new Map();   // thời điểm -> {midis:Set, type}
  for (const n of list) {
    const s = q(n.start);
    if (!groups.has(s)) groups.set(s, { midis: new Set(), type: 'normal', grp: 0 });
    const g = groups.get(s);
    g.midis.add(n.midi);
    if (n.type && n.type !== 'normal') { g.type = n.type; g.grp = n.grp || 0; }   // nốt đặc biệt thắng nốt thường
  }
  const starts = [...groups.keys()].sort((a, b) => a - b);
  const toks = [];            // {text, type, start}  (start: đơn vị 1/32 beat)
  const rest = (u, from) => restTokens(u).forEach((text, k) => toks.push({ text, type: 'normal', start: from + k * MAX_STEP }));
  if (!starts.length) { rest(totalUnits, 0); return joinTokens(toks.map(t => ({ text: t.text, start: t.start })), off); }
  if (starts[0] > 0) {
    rest(starts[0], 0);
    // file gốc mở đầu bằng nốt câm mute[..] thì giữ nguyên dạng đó
    if (useMute) toks[0].text = 'mute[' + durLetters(Math.min(starts[0], MAX_STEP)) + ']';
  }
  starts.forEach((s, i) => {
    const next = i + 1 < starts.length ? starts[i + 1] : totalUnits;
    const step = Math.max(1, next - s);
    const g = groups.get(s);
    const midis = [...g.midis].sort((a, b) => b - a).map(sampleName);
    const body = midis.length > 1 ? `(${midis.join('.')})` : midis[0];
    toks.push({ text: `${body}[${durLetters(Math.min(step, MAX_STEP))}]`, type: g.type, grp: g.grp, start: s });
    if (step > MAX_STEP) rest(step - MAX_STEP, s + MAX_STEP);
  });

  // gom các nốt liên tiếp cùng loại đặc biệt thành nhóm  N<...>
  const out = [];
  for (let i = 0; i < toks.length;) {
    const prefix = (Tiles[toks[i].type] || Tiles.normal).prefix;
    if (!prefix) { out.push({ text: toks[i].text, start: toks[i].start }); i++; continue; }
    const type0 = toks[i].type, grp0 = toks[i].grp, first = toks[i].start;
    const run = [];
    while (i < toks.length && toks[i].type === type0 && toks[i].grp === grp0) run.push({ text: toks[i].text, start: toks[i++].start });
    out.push({ text: `${prefix}<${joinTokens(run)}>`, start: first });
  }
  return joinTokens(out, off);
}

// Nối token: dùng ';' khi một vạch ô nhạc (mỗi 4 beat = 1I, bắt đầu tại `off`) nằm giữa token trước và token này,
// còn lại dùng ','. off = null -> luôn dùng ',' (bên trong nhóm N<...>)
function joinTokens(items, off = null) {
  const bar = 4 * UPS, o = Math.round((off || 0) * UPS);
  const first = o > 0 ? o : bar;                       // vạch biên đầu tiên (> 0)
  const g = x => x < first ? 0 : Math.floor((x - first) / bar) + 1;   // số vạch biên <= x
  let s = '';
  items.forEach((t, i) => {
    if (i > 0) s += (off !== null && g(t.start) > g(items[i - 1].start)) ? ';' : ',';
    s += t.text;
  });
  return s;
}
// Định dạng game chỉ lưu thời điểm bắt đầu (độ dài = tới nốt kế tiếp) nên không cho phép
// nốt chồng thời gian lên nốt bắt đầu muộn hơn trong cùng một tay. Trả về danh sách lỗi.
function findOverlaps(list) {
  const q = b => Math.round(b * UPS);
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const errs = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i], as = q(a.start), ae = q(a.start + a.len);
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j], bs = q(b.start);
      if (bs >= ae) break;
      if (bs === as) continue;   // cùng thời điểm = hợp âm, hợp lệ
      errs.push({ a, b });
    }
  }
  return errs;
}
const errorNotes = new Set();   // nốt gây lỗi khi xuất -> tô viền đỏ trắng
function exportGameJson() {
  const problems = [];
  errorNotes.clear();
  let firstErr = null, firstId = 1;
  for (const id of [1, 2, 3]) {
    for (const [hand, name] of [['R', 'tay phải'], ['L', 'tay trái']]) {
      const errs = findOverlaps(sets[id].filter(n => handOf(n) === hand));
      errs.forEach(e => { errorNotes.add(e.a); errorNotes.add(e.b); if (!firstErr) { firstErr = e.a; firstId = id; } });
      errs.slice(0, 3).forEach(e => problems.push(`• ${id} sao, ${name}: nốt ${noteName(e.a.midi)} (beat ${+e.a.start.toFixed(3)}, dài ${+e.a.len.toFixed(3)}) chồng lên nốt ${noteName(e.b.midi)} (beat ${+e.b.start.toFixed(3)})`));
      if (errs.length > 3) problems.push(`  … và ${errs.length - 3} chỗ chồng khác (${id} sao, ${name})`);
    }
  }
  if (problems.length) {
    alert('Không thể xuất JSON: có nốt chồng thời gian lên nhau trong cùng một tay.\n' +
      'Hãy rút ngắn nốt hoặc dời nốt cho khỏi chồng (nốt cùng thời điểm bắt đầu thì được).\n\n' + problems.join('\n'));
    if (firstId !== curId) { starId.value = firstId; starId.onchange({ target: starId }); }
    wrap.scrollTop = Math.max(0, yOf(firstErr.start) - wrap.clientHeight / 2);
    draw();
    return;
  }
  const musics = [];  for (const id of [1, 2, 3]) {
    const list = sets[id];
    if (!list.length) continue;
    const totalUnits = Math.max(...list.map(n => Math.round((n.start + n.len) * UPS)));
    const right = list.filter(n => handOf(n) === 'R');
    const left = list.filter(n => handOf(n) === 'L');
    // scores[0] = tay phải, scores[1] = tay trái (cùng độ dài)
    musics.push({ id, baseBeats: 0.25, scores: [encodeTrack(right, totalUnits, offsets[id], leadMute[id].R), encodeTrack(left, totalUnits, offsets[id], leadMute[id].L)] });
  }
  if (!musics.length) { alert('Chưa có nốt nào để xuất'); return; }
  const data = { baseBpm: bpm(), musics };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'my-song-game.json';
  a.click();
}$('exportBtn').onclick = exportGameJson;

$('playBtn').onclick = () => playing ? pause() : play();
$('stopBtn').onclick = stop;
$('snap').onchange = draw;
$('clearBtn').onclick = () => { if (confirm('Xoá toàn bộ nốt của ' + curId + ' sao?')) { setNotes([]); draw(); } };
$('saveBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ bpm: bpm(), sets, offsets, leadMute }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'my-song.json';
  a.click();
};
$('loadInput').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.musics) importGame(d); else loadData(d);
    draw();
  } catch { alert('File JSON không hợp lệ'); }
};
$('viewBtn').onclick = () => {
  localStorage.setItem('customSong', JSON.stringify(toSong()));
  location.href = 'index.html?custom=1';
};

// tự lưu nháp
setInterval(() => localStorage.setItem('editorDraft', JSON.stringify({ bpm: bpm(), sets, offsets, leadMute })), 2000);
try {
  const d = JSON.parse(localStorage.getItem('editorDraft'));
  if (d) loadData(d);
} catch {}

draw();
AudioEngine.init(); // bắt đầu tải sample piano
AudioEngine.setProgress((n, t) => { $('loadStatus').textContent = n < t ? `Đang tải âm thanh ${n}/${t}...` : ''; });
const goBottom = () => { wrap.scrollTop = wrap.scrollHeight; };   // bắt đầu ở beat 0 (đáy)
goBottom();
window.addEventListener('load', () => { goBottom(); kbWrap.scrollLeft = wrap.scrollLeft; });
requestAnimationFrame(() => { goBottom(); kbWrap.scrollLeft = wrap.scrollLeft; });
{ const zx = +(localStorage.getItem('zoomX') || 0); if (zx) setZoomX(zx); }   // khôi phục mức zoom ngang đã chọn
wrap.scrollLeft = keyRect(60).x - wrap.clientWidth / 2; // căn giữa Do giữa
kbWrap.scrollLeft = wrap.scrollLeft;
draw();
requestAnimationFrame(tick);
