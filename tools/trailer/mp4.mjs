// A minimal MP4 muxer: one H.264 video track and (optionally) one AAC audio track, written as a
// plain (non-fragmented) MP4 with the index up front ("fast start"), so it plays and seeks
// everywhere — players, phones, and video sites.

const u8 = (...b) => Buffer.from(b);
const u16 = v => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
const str = s => Buffer.from(s, 'latin1');
const box = (type, ...parts) => { const body = Buffer.concat(parts.flat()); return Buffer.concat([u32(body.length + 8), str(type), body]); };
const full = (type, v, flags, ...parts) => box(type, u8(v, flags >> 16 & 255, flags >> 8 & 255, flags & 255), ...parts);
const zeros = n => Buffer.alloc(n);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32);

// Expandable-size descriptor (esds).
const desc = (tag, ...parts) => { const body = Buffer.concat(parts.flat()); return Buffer.concat([u8(tag, 0x80, 0x80, 0x80, body.length & 0x7f), body]); };

function stbl(t, offsets) {
  const n = t.sizes.length;
  return box('stbl',
    full('stsd', 0, 0, u32(1), t.entry),
    full('stts', 0, 0, u32(1), u32(n), u32(t.sampleDur)),
    ...(t.keys ? [full('stss', 0, 0, u32(t.keys.length), t.keys.map(k => u32(k + 1)))] : []),
    full('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)),
    full('stsz', 0, 0, u32(0), u32(n), t.sizes.map(u32)),
    full('co64', 0, 0, u32(n), offsets.map(o => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(o)); return b; })),
  );
}

function trak(t, id, movieDur, offsets) {
  const vid = t.kind === 'video';
  return box('trak',
    full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(movieDur), zeros(8), u16(0), u16(0), u16(vid ? 0 : 0x0100), u16(0),
      MATRIX, u32(vid ? t.width << 16 : 0), u32(vid ? t.height << 16 : 0)),
    box('mdia',
      full('mdhd', 0, 0, u32(0), u32(0), u32(t.timescale), u32(t.sizes.length * t.sampleDur), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), str(vid ? 'vide' : 'soun'), zeros(12), str(vid ? 'VideoHandler\0' : 'SoundHandler\0')),
      box('minf',
        vid ? full('vmhd', 0, 1, zeros(8)) : full('smhd', 0, 0, zeros(4)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        stbl(t, offsets))));
}

// video: { width, height, fps, desc (avcC bytes), samples: [{ data, key }] }
// audio: { rate, desc (AudioSpecificConfig bytes), samples: [{ data }] } (1024 frames each) or null
export function mux(video, audio) {
  const vt = {
    kind: 'video', width: video.width, height: video.height, timescale: video.fps * 1000, sampleDur: 1000,
    sizes: video.samples.map(s => s.data.length), keys: video.samples.flatMap((s, i) => (s.key ? [i] : [])),
    entry: box('avc1', zeros(6), u16(1), zeros(16), u16(video.width), u16(video.height), u32(0x480000), u32(0x480000), u32(0), u16(1),
      zeros(32), u16(0x18), u16(0xffff), box('avcC', video.desc)),
  };
  const tracks = [vt];
  if (audio) {
    const asc = audio.desc;
    tracks.push({
      kind: 'audio', timescale: audio.rate, sampleDur: 1024, sizes: audio.samples.map(s => s.data.length),
      entry: box('mp4a', zeros(6), u16(1), zeros(8), u16(2), u16(16), zeros(4), u32(audio.rate << 16 >>> 0),
        full('esds', 0, 0, desc(3, u16(1), u8(0),
          desc(4, u8(0x40, 0x15), zeros(3), u32(192000), u32(192000), desc(5, asc)),
          desc(6, u8(2))))),
    });
  }
  const durOf = t => t.sizes.length * t.sampleDur / t.timescale;
  const movieDur = Math.round(Math.max(...tracks.map(durOf)) * 1000);
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const build = offs => box('moov',
    full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movieDur), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(tracks.length + 1)),
    ...tracks.map((t, i) => trak(t, i + 1, Math.round(durOf(t) * 1000), offs[i])));
  // Interleave about half a second of each track per run, so players read the file front to back.
  const samples = [video.samples.map(s => s.data), audio ? audio.samples.map(s => s.data) : []];
  const order = [];
  const idx = [0, 0], tOf = (k, i) => i * tracks[k].sampleDur / tracks[k].timescale;
  while (idx[0] < samples[0].length || idx[1] < samples[1].length) {
    const k = idx[1] >= samples[1].length || (idx[0] < samples[0].length && tOf(0, idx[0]) <= tOf(1, idx[1])) ? 0 : 1;
    order.push([k, idx[k]++]);
  }
  const place = base => {
    const offs = tracks.map(t => new Array(t.sizes.length));
    let o = base;
    for (const [k, i] of order) { offs[k][i] = o; o += samples[k][i].length; }
    return offs;
  };
  const dummy = build(tracks.map(t => t.sizes.map(() => 0)));
  const mdatHead = 16;   // 64-bit size header
  const base = ftyp.length + dummy.length + mdatHead;
  const moov = build(place(base));
  const mdatSize = order.reduce((a, [k, i]) => a + samples[k][i].length, 0) + mdatHead;
  const head = Buffer.alloc(16); head.writeUInt32BE(1); head.write('mdat', 4, 'latin1'); head.writeBigUInt64BE(BigInt(mdatSize), 8);
  return Buffer.concat([ftyp, moov, head, ...order.map(([k, i]) => samples[k][i])]);
}
