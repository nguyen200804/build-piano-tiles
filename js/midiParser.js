// Bộ đọc file MIDI (không phụ thuộc thư viện ngoài)
// Trả về { notes: [{midi, time, duration, velocity}], duration }
function parseMidi(arrayBuffer) {
  const data = new DataView(arrayBuffer);
  let pos = 0;
  const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(data.getUint8(pos++)); return s; };
  const u32 = () => { const v = data.getUint32(pos); pos += 4; return v; };
  const u16 = () => { const v = data.getUint16(pos); pos += 2; return v; };
  const varLen = () => { let v = 0, b; do { b = data.getUint8(pos++); v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };

  if (str(4) !== 'MThd') throw new Error('Không phải file MIDI');
  u32();
  u16(); // format
  const nTracks = u16();
  const division = u16();
  if (division & 0x8000) throw new Error('SMPTE timing chưa được hỗ trợ');

  const tempos = [{ tick: 0, uspq: 500000 }];
  const raw = []; // {midi, startTick, endTick, velocity}

  for (let t = 0; t < nTracks; t++) {
    if (str(4) !== 'MTrk') throw new Error('Track không hợp lệ');
    const end = u32() + pos;
    let tick = 0, running = 0;
    const open = {};
    while (pos < end) {
      tick += varLen();
      let status = data.getUint8(pos);
      if (status < 0x80) status = running; else { pos++; if (status < 0xf0) running = status; }
      const type = status & 0xf0, ch = status & 0x0f;
      if (status === 0xff) {
        const meta = data.getUint8(pos++), len = varLen();
        if (meta === 0x51) tempos.push({ tick, uspq: (data.getUint8(pos) << 16) | (data.getUint8(pos + 1) << 8) | data.getUint8(pos + 2) });
        pos += len;
      } else if (status === 0xf0 || status === 0xf7) {
        pos += varLen();
      } else if (type === 0x90 || type === 0x80) {
        const note = data.getUint8(pos++), vel = data.getUint8(pos++);
        const key = ch * 128 + note;
        if (type === 0x90 && vel > 0) {
          open[key] = { midi: note, startTick: tick, velocity: vel / 127 };
        } else if (open[key]) {
          open[key].endTick = tick; raw.push(open[key]); delete open[key];
        }
      } else if (type === 0xc0 || type === 0xd0) {
        pos += 1;
      } else {
        pos += 2;
      }
    }
    pos = end;
  }

  // bảng chuyển tick -> giây theo tempo
  tempos.sort((a, b) => a.tick - b.tick);
  let acc = 0;
  for (let i = 0; i < tempos.length; i++) {
    tempos[i].sec = i === 0 ? 0 : acc;
    if (i + 1 < tempos.length) acc = tempos[i].sec + (tempos[i + 1].tick - tempos[i].tick) * tempos[i].uspq / 1e6 / division;
  }
  const toSec = tick => {
    let t = tempos[0];
    for (const x of tempos) if (x.tick <= tick) t = x; else break;
    return t.sec + (tick - t.tick) * t.uspq / 1e6 / division;
  };

  const notes = raw.map(n => {
    const time = toSec(n.startTick);
    return { midi: n.midi, time, duration: Math.max(0.05, toSec(n.endTick) - time), velocity: n.velocity };
  }).filter(n => n.midi >= Keyboard.MIN && n.midi <= Keyboard.MAX)
    .sort((a, b) => a.time - b.time);

  const duration = notes.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  return { notes, duration };
}
