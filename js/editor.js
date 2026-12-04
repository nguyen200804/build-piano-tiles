// Piano roll dọc (giống Synthesia): trục ngang = phím đàn, trục dọc = thời gian (đi lên).
// Nốt lưu theo "beat" (phách), không phụ thuộc BPM.
const BEAT_H = 40, KEY_H = 110, TOTAL_BEATS = 128, W = 1100;
const H = TOTAL_BEATS * BEAT_H + KEY_H;
const BASE = H - KEY_H;                 // y của beat 0

const wrap = document.getElementById('wrap');
const cv = document.getElementById('roll');
const ctx = cv.getContext('2d');
cv.width = W;
cv.height = H;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const $ = id => document.getElementById(id);
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);

let notes = [];                 // {midi, start, len} (beat)
let drag = null;
let playing = false, playStart = 0, playBeat = 0, nextIdx = 0, sorted = [];

const yOf = b => BASE - b * BEAT_H;
const snap = () => +$('snap').value;
const bpm = () => Math.max(30, +$('bpm').value || 120);
const snapTo = b => Math.max(0, Math.round(b / snap()) * snap());
const keyRect = m => Keyboard.getKey(m, W);

// ---------- vẽ ----------
function draw() {
  ctx.fillStyle = '#14141c';
  ctx.fillRect(0, 0, W, H);

  // làn phím
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    ctx.fillStyle = '#1d1d28';
    ctx.fillRect(k.x, 0, k.w, BASE);
    ctx.fillStyle = '#2a2a38';
    ctx.fillRect(k.x, 0, 1, BASE);
  }
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (!Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(k.x, 0, k.w, BASE);
  }
  // vạch C
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (m % 12 !== 0) continue;
    ctx.fillStyle = '#4a4a60';
    ctx.fillRect(keyRect(m).x, 0, 1, BASE);
  }
  // vạch thời gian
  ctx.font = '10px sans-serif';
  for (let b = 0; b <= TOTAL_BEATS; b += snap()) {
    const y = yOf(b);
    ctx.strokeStyle = b % 4 === 0 ? '#555' : b % 1 === 0 ? '#333' : '#232330';
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
    if (b % 4 === 0) { ctx.fillStyle = '#888'; ctx.fillText('ô ' + (b / 4 + 1), 4, y - 3); }
  }

  // nốt
  for (const n of notes) {
    const k = keyRect(n.midi);
    ctx.fillStyle = `hsl(${(n.midi % 12) * 30}, 80%, ${k.black ? 45 : 60}%)`;
    ctx.beginPath();
    ctx.roundRect(k.x + 1, yOf(n.start + n.len), k.w - 2, n.len * BEAT_H - 1, 3);
    ctx.fill();
  }

  // thanh phát
  if (playing || playBeat > 0) {
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, yOf(playBeat)); ctx.lineTo(W, yOf(playBeat)); ctx.stroke();
    ctx.lineWidth = 1;
  }

  drawKeyboard();
}

// bàn phím dính ở đáy khung nhìn
function drawKeyboard() {
  const top = wrap.scrollTop + wrap.clientHeight - KEY_H;
  const active = new Set();
  if (playing) for (const n of notes) if (playBeat >= n.start && playBeat < n.start + n.len) active.add(n.midi);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, top, W, KEY_H);
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    ctx.fillStyle = active.has(m) ? `hsl(${(m % 12) * 30}, 80%, 65%)` : '#f5f5f5';
    ctx.fillRect(k.x, top, k.w, KEY_H);
    ctx.strokeStyle = '#444'; ctx.strokeRect(k.x, top, k.w, KEY_H);
    if (m % 12 === 0) { ctx.fillStyle = '#555'; ctx.font = '10px sans-serif'; ctx.fillText(noteName(m), k.x + 2, top + KEY_H - 5); }
  }
  for (let m = Keyboard.MIN; m <= Keyboard.MAX; m++) {
    if (!Keyboard.isBlack(m)) continue;
    const k = keyRect(m);
    ctx.fillStyle = active.has(m) ? `hsl(${(m % 12) * 30}, 80%, 50%)` : '#111';
    ctx.fillRect(k.x, top, k.w, KEY_H * 0.62);
  }
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, top - 2, W, 3);
}
wrap.addEventListener('scroll', draw);
window.addEventListener('resize', draw);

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
  const x = (e.clientX - r.left) * (W / r.width), y = e.clientY - r.top;
  return { x, y, midi: pitchAt(x), beat: (BASE - y) / BEAT_H };
}
function inKeyboard(p) { return p.y > wrap.scrollTop + wrap.clientHeight - KEY_H; }
function noteAt(p) {
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.midi === p.midi && p.beat >= n.start && p.beat <= n.start + n.len) return n;
  }
  return null;
}
const nearTop = (n, p) => p.y - yOf(n.start + n.len) < 8;

cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  AudioEngine.init(); AudioEngine.resume();
  const p = pointer(e);
  if (p.midi === null) return;
  if (inKeyboard(p)) { AudioEngine.playNote(p.midi, 0.5); return; }
  if (p.beat < 0) return;
  const hit = noteAt(p);

  if (e.button === 2) {                       // chuột phải: xoá
    if (hit) { notes.splice(notes.indexOf(hit), 1); draw(); }
    return;
  }
  if (hit) {
    drag = { note: hit, mode: nearTop(hit, p) ? 'resize' : 'move', dy: p.beat - hit.start };
  } else {
    const n = { midi: p.midi, start: snapTo(p.beat), len: +$('noteLen').value };
    notes.push(n);
    drag = { note: n, mode: 'resize', created: true };
  }
  AudioEngine.playNote(drag.note.midi, 0.4);
  draw();
});

window.addEventListener('mousemove', e => {
  const p = pointer(e);
  if (!drag) {
    const h = p.midi !== null && !inKeyboard(p) ? noteAt(p) : null;
    cv.style.cursor = h && nearTop(h, p) ? 'ns-resize' : 'crosshair';
    return;
  }
  const n = drag.note;
  if (drag.mode === 'resize') {
    n.len = Math.max(snap(), snapTo(p.beat) - n.start + (drag.created ? snap() : 0));
  } else {
    n.start = snapTo(p.beat - drag.dy);
    if (p.midi !== null && p.midi !== n.midi) { n.midi = p.midi; AudioEngine.playNote(p.midi, 0.3); }
  }
  draw();
});
window.addEventListener('mouseup', () => { drag = null; });

// ---------- phát ----------
function play() {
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
    playBeat = (AudioEngine.now() - playStart) * bpm() / 60;
    while (nextIdx < sorted.length && sorted[nextIdx].start <= playBeat) {
      const n = sorted[nextIdx++];
      AudioEngine.playNote(n.midi, n.len * 60 / bpm(), 0.8);
    }
    const end = Math.max(0, ...notes.map(n => n.start + n.len));
    if (playBeat > end + 1) { pause(); playBeat = 0; }
    // cuộn theo thanh phát
    wrap.scrollTop = Math.max(0, yOf(playBeat) - (wrap.clientHeight - KEY_H - 120));
    draw();
  }
  requestAnimationFrame(tick);
}

// ---------- chuyển đổi / lưu ----------
function toSong() {
  const spb = 60 / bpm();
  const list = notes.map(n => ({ midi: n.midi, time: n.start * spb, duration: n.len * spb * 0.95, velocity: 0.8 }))
    .sort((a, b) => a.time - b.time);
  const duration = list.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  return { title: 'Bài hát tự vẽ', notes: list, duration };
}

$('playBtn').onclick = () => playing ? pause() : play();
$('stopBtn').onclick = stop;
$('snap').onchange = draw;
$('clearBtn').onclick = () => { if (confirm('Xoá toàn bộ nốt?')) { notes = []; draw(); } };
$('saveBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ bpm: bpm(), notes }, null, 2)], { type: 'application/json' });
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
    notes = d.notes; $('bpm').value = d.bpm || 120; draw();
  } catch { alert('File JSON không hợp lệ'); }
};
$('viewBtn').onclick = () => {
  localStorage.setItem('customSong', JSON.stringify(toSong()));
  location.href = 'index.html?custom=1';
};

// tự lưu nháp
setInterval(() => localStorage.setItem('editorDraft', JSON.stringify({ bpm: bpm(), notes })), 2000);
try {
  const d = JSON.parse(localStorage.getItem('editorDraft'));
  if (d) { notes = d.notes || []; $('bpm').value = d.bpm || 120; }
} catch {}

draw();
AudioEngine.init(); // bắt đầu tải sample piano
AudioEngine.setProgress((n, t) => { $('loadStatus').textContent = n < t ? `Đang tải âm thanh ${n}/${t}...` : ''; });
wrap.scrollTop = wrap.scrollHeight;   // bắt đầu ở beat 0 (đáy)
draw();
requestAnimationFrame(tick);
