// Vòng lặp chính
let song = buildDemoSong();
let playing = false;
let songTime = -1;      // giây (âm = đếm ngược trước khi bắt đầu)
let lastClock = 0;
let nextIndex = 0;      // chỉ số nốt kế tiếp cần phát
let tempo = 1;
let speed = 220;
const activeUntil = new Map(); // midi -> thời điểm (songTime) phím hết sáng

const $ = id => document.getElementById(id);

function setSong(s) {
  song = s;
  $('songTitle').textContent = s.title;
  restart();
}

function restart() {
  songTime = -1;
  nextIndex = 0;
  activeUntil.clear();
  setPlaying(false);
}

function setPlaying(p) {
  playing = p;
  $('playBtn').textContent = p ? '⏸ Pause' : '▶ Play';
  if (p) lastClock = AudioEngine.now();
}

function seek(t) { // dùng khi cần tua
  songTime = t;
  nextIndex = song.notes.findIndex(n => n.time >= t);
  if (nextIndex < 0) nextIndex = song.notes.length;
}

function update() {
  if (!playing) return;
  const clock = AudioEngine.now();
  songTime += (clock - lastClock) * tempo;
  lastClock = clock;

  // lập lịch trước 100ms trên đồng hồ audio để âm thanh đều, không phụ thuộc nhịp khung hình
  const LOOKAHEAD = 0.1 * tempo;
  while (nextIndex < song.notes.length && song.notes[nextIndex].time <= songTime + LOOKAHEAD) {
    const n = song.notes[nextIndex++];
    AudioEngine.playNote(n.midi, n.duration / tempo, n.velocity, clock + (n.time - songTime) / tempo);
    activeUntil.set(n.midi, n.time + n.duration);
  }
  if (songTime > song.duration + 1) setPlaying(false);
}

function frame() {
  update();
  const active = new Set(Input.manual);
  for (const [m, end] of activeUntil) {
    if (songTime < end) active.add(m); else activeUntil.delete(m);
  }
  Renderer.render(song, songTime, speed, active);
  requestAnimationFrame(frame);
}

// ---- UI ----
$('playBtn').onclick = async () => {
  await AudioEngine.resume();
  if (!playing && songTime > song.duration) restart();
  setPlaying(!playing);
};
$('restartBtn').onclick = restart;
function setZoomX(w) {
  Renderer.setZoomX(w);
  w = Keyboard.WHITE_W;
  $('zoomX').value = w; $('zoomXVal').textContent = w + 'px/phím';
  try { localStorage.setItem('zoomX', w); } catch {}
}
$('zoomX').oninput = e => setZoomX(+e.target.value);
$('fitX').onclick = () => setZoomX(Math.floor(document.getElementById('stageWrap').clientWidth / Keyboard.whiteCount));
{ const zx = +(localStorage.getItem('zoomX') || 0); if (zx) setZoomX(zx); }
$('speedRange').oninput = e => { speed = +e.target.value; };
$('tempoRange').oninput = e => {
  tempo = +e.target.value;
  $('tempoVal').textContent = tempo.toFixed(2) + 'x';
};
$('midiInput').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const parsed = parseMidi(await f.arrayBuffer());
    // dịch thời gian: chờ 2 giây đầu để kịp nhìn
    parsed.notes.forEach(n => n.time += 2);
    parsed.duration += 2;
    parsed.title = f.name;
    setSong(parsed);
  } catch (err) {
    alert('Lỗi đọc MIDI: ' + err.message);
  }
};

// Mở bài tự vẽ từ editor (index.html?custom=1)
if (new URLSearchParams(location.search).has('custom')) {
  try {
    const s = JSON.parse(localStorage.getItem('customSong'));
    if (s && s.notes.length) {
      s.notes.forEach(n => n.time += 2);
      s.duration += 2;
      song = s;
    }
  } catch {}
}
$('songTitle').textContent = song.title;
AudioEngine.init(); // bắt đầu tải sample piano
AudioEngine.setProgress((n, t) => { $('loadStatus').textContent = n < t ? `Đang tải âm thanh ${n}/${t}...` : ''; });
requestAnimationFrame(frame);
