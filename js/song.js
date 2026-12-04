// Bài hát demo dựng bằng code: "Ode to Joy"
function buildDemoSong() {
  const E = 64, F = 65, G = 67, D = 62, C = 60;
  const seq = [
    [E,1],[E,1],[F,1],[G,1],[G,1],[F,1],[E,1],[D,1],
    [C,1],[C,1],[D,1],[E,1],[E,1.5],[D,.5],[D,2],
    [E,1],[E,1],[F,1],[G,1],[G,1],[F,1],[E,1],[D,1],
    [C,1],[C,1],[D,1],[E,1],[D,1.5],[C,.5],[C,2],
  ];
  const beat = 0.5; // giây
  const notes = [];
  let t = 2; // chờ 2 giây trước khi nốt đầu tiên
  for (const [midi, beats] of seq) {
    notes.push({ midi, time: t, duration: beats * beat * 0.9, velocity: 0.8 });
    // bè trầm
    notes.push({ midi: midi - 24, time: t, duration: beats * beat * 0.9, velocity: 0.5 });
    t += beats * beat;
  }
  return { title: 'Ode to Joy (demo)', notes, duration: t };
}
