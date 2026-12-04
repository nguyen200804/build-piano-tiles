// Âm thanh: dùng sample piano trong thư mục piano_wav/ (88 file wav, chuyển từ piano/*.mp3), nếu chưa tải được thì dùng oscillator.
// Quy ước tên file: [#]<Nốt><số>.wav  (nốt viết thường khi số >= 0, hoa khi số < 0)
//   octave = 3 + số   ->  A-3 = A0, c1 = C4, a1 = A4 (440Hz), c5 = C8, #g4 = G#7
const AudioEngine = (() => {
  // Định dạng sample: WAV (không cần giải nén -> ít lag nhất). Đổi lại MP3: SAMPLE_DIR = 'piano/', SAMPLE_EXT = '.mp3'
  const SAMPLE_DIR = 'piano_wav/';
  const SAMPLE_EXT = '.wav';
  const LETTERS = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
  const SHARP = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

  let ctx = null, master = null;
  const buffers = {};        // midi -> AudioBuffer
  let loaded = 0, loading = false;
  const total = 108 - 21 + 1;
  let onProgress = null;

  const freq = m => 440 * Math.pow(2, (m - 69) / 12);

  function fileName(m) {
    const n = Math.floor(m / 12) - 1 - 3;   // số đuôi trong tên file
    const letter = n < 0 ? LETTERS[m % 12] : LETTERS[m % 12].toLowerCase();
    return (SHARP[m % 12] ? '#' : '') + letter + (n === 0 ? '' : n) + SAMPLE_EXT;
  }

  async function loadSample(m) {
    try {
      const res = await fetch(SAMPLE_DIR + encodeURIComponent(fileName(m)));
      if (!res.ok) throw new Error(res.status);
      buffers[m] = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch (e) { /* bỏ qua, sẽ dùng oscillator cho nốt này */ }
    loaded++;
    if (onProgress) onProgress(loaded, total);
  }

  function loadAll() {
    if (loading) return;
    loading = true;
    for (let m = 21; m <= 108; m++) loadSample(m);
  }

  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();  // tránh vỡ tiếng khi nhiều nốt chồng
    master.connect(comp); comp.connect(ctx.destination);
    loadAll();
  }

  const voices = [];   // giới hạn số giọng đồng thời để đỡ nặng
  const MAX_VOICES = 40;
  function playSample(buf, dur, velocity, when) {
    const now = Math.max(when || 0, ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.1, velocity), now);
    // giữ nốt đến hết độ dài rồi tắt dần
    const hold = Math.max(dur, 0.3);
    g.gain.setValueAtTime(Math.max(0.1, velocity), now + hold);
    g.gain.linearRampToValueAtTime(0, now + hold + 0.35);
    src.connect(g); g.connect(master);
    src.start(now);
    src.stop(now + hold + 0.4);
    voices.push({ src, g });
    src.onended = () => {
      const i = voices.findIndex(v => v.src === src);
      if (i >= 0) voices.splice(i, 1);
      try { g.disconnect(); } catch {}
    };
    if (voices.length > MAX_VOICES) {
      const v = voices.shift();
      const t = ctx.currentTime;
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setValueAtTime(v.g.gain.value, t);
      v.g.gain.linearRampToValueAtTime(0, t + 0.05);
      try { v.src.stop(t + 0.06); } catch {}
    }
  }

  function playSynth(midi, dur, velocity, when) {
    const now = Math.max(when || 0, ctx.currentTime);
    const d = Math.max(dur, 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(velocity * 0.4, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + d + 0.4);
    g.connect(master);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq(midi);
    o.connect(g);
    o.start(now);
    o.stop(now + d + 0.5);
  }

  function playNote(midi, duration = 0.6, velocity = 0.8, when = 0) {
    init();
    if (ctx.state === 'suspended') ctx.resume();
    if (buffers[midi]) playSample(buffers[midi], duration, velocity, when);
    else playSynth(midi, duration, velocity, when);
  }

  const now = () => { init(); return ctx.currentTime; };
  const resume = () => { init(); return ctx.resume(); };
  const suspend = () => ctx && ctx.suspend();
  const setProgress = fn => { onProgress = fn; if (loaded) fn(loaded, total); };

  return { playNote, now, resume, suspend, init, setProgress, fileName };
})();
