// Runs in a browser page (record.mjs): turns the captured screencast frames and PCM audio into
// H.264 + AAC with WebCodecs, and uploads the raw encoded streams for tools/trailer/mp4.mjs to mux.

const post = (name, body) => fetch('/__upload?name=' + name, { method: 'POST', body });
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));

// frames: [{ file, t }] (t = seconds from the start); pcm: URL of interleaved-free L then R Float32 data.
export async function encode({ frames, dir, fps = 30, duration, width, height, rate, pcmSamples, bitrate = 12e6 }) {
  // ---- Video ----
  const vChunks = [], vIndex = [];
  let vDesc = null;
  const venc = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig?.description && !vDesc) vDesc = b64(meta.decoderConfig.description);
      const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
      vChunks.push(b); vIndex.push({ size: b.length, key: chunk.type === 'key', ts: chunk.timestamp });
    },
    error: e => { throw e; },
  });
  const vcfg = { codec: 'avc1.640028', width, height, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' };
  if (!(await VideoEncoder.isConfigSupported(vcfg)).supported) vcfg.codec = 'avc1.4d0028';
  venc.configure(vcfg);
  const canvas = new OffscreenCanvas(width, height), g = canvas.getContext('2d');
  const total = Math.round(duration * fps);
  let fi = 0, bmp = null, bmpFile = null;
  for (let i = 0; i < total; i++) {
    const t = i / fps;
    while (fi + 1 < frames.length && frames[fi + 1].t <= t) fi++;
    if (bmpFile !== frames[fi].file) {
      bmp?.close();
      bmp = await createImageBitmap(await (await fetch(dir + frames[fi].file)).blob());
      bmpFile = frames[fi].file;
    }
    g.drawImage(bmp, 0, 0, width, height);
    const vf = new VideoFrame(canvas, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / fps) });
    venc.encode(vf, { keyFrame: i % (fps * 2) === 0 });
    vf.close();
    while (venc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 1));
    if (i % 150 === 0) console.log(`encode video ${i}/${total}`);
  }
  await venc.flush();
  await post('video.h264', new Blob(vChunks));

  // ---- Audio ----
  let aIndex = [], aDesc = null, acodec = null;
  if (pcmSamples) {
    const pcm = new Float32Array(await (await fetch(dir + 'audio.f32')).arrayBuffer());
    const n = pcm.length / 2, L = pcm.subarray(0, n), R = pcm.subarray(n);
    const aChunks = [];
    const aenc = new AudioEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig?.description && !aDesc) aDesc = b64(meta.decoderConfig.description);
        const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
        aChunks.push(b); aIndex.push({ size: b.length, ts: chunk.timestamp, dur: chunk.duration });
      },
      error: e => { throw e; },
    });
    const acfg = { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: 192000 };
    if (!(await AudioEncoder.isConfigSupported(acfg)).supported) throw new Error('AAC encoding is not supported by this browser');
    acodec = 'mp4a.40.2';
    aenc.configure(acfg);
    const block = 4800;
    for (let s = 0; s < n; s += block) {
      const k = Math.min(block, n - s), data = new Float32Array(k * 2);
      data.set(L.subarray(s, s + k), 0); data.set(R.subarray(s, s + k), k);   // planar
      const ad = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(s / rate * 1e6), data });
      aenc.encode(ad); ad.close();
    }
    await aenc.flush();
    await post('audio.aac', new Blob(aChunks));
  }
  return { video: { codec: vcfg.codec, desc: vDesc, index: vIndex, width, height, fps }, audio: acodec && { codec: acodec, desc: aDesc, index: aIndex, rate } };
}
