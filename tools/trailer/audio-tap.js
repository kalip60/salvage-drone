// Injected before the game loads (record.mjs → Page.addScriptToEvaluateOnNewDocument). Everything any
// AudioContext sends to its speakers is also fed to a recorder, so the trailer gets the game's own
// procedural music and sound as raw PCM. window.__tap: start(), stop() → { rate, ch: [Float32Array, …], t0 }.
(() => {
  const orig = AudioNode.prototype.connect;
  const tap = window.__tap = { ctxs: [], on: false, bufs: [], t0Ctx: 0, rate: 0 };
  function recorderFor(ctx) {
    if (ctx.__rec) return ctx.__rec;
    const bus = ctx.createGain();
    const sp = ctx.createScriptProcessor(4096, 2, 2);
    const mute = ctx.createGain(); mute.gain.value = 0;
    orig.call(bus, sp); orig.call(sp, mute); orig.call(mute, ctx.destination);
    sp.onaudioprocess = e => {
      if (!tap.on || ctx !== tap.ctxs[0]) return;
      const b = e.inputBuffer;
      tap.bufs.push({ t: e.playbackTime, l: b.getChannelData(0).slice(), r: b.getChannelData(1).slice() });
    };
    tap.ctxs.push(ctx);
    return (ctx.__rec = bus);
  }
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = orig.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode && !(this.__isRec)) orig.call(this, recorderFor(this.context));
    return r;
  };
  // Wall-clock seconds (like CDP screencast timestamps) → the context's clock.
  const ctxAt = (ctx, wall) => {
    const ts = ctx.getOutputTimestamp();
    return ts.contextTime + (wall * 1000 - (performance.timeOrigin + ts.performanceTime)) / 1000;
  };
  tap.start = wall => { tap.bufs = []; tap.on = true; tap.wall0 = wall; };
  tap.stop = wall => {
    tap.on = false;
    const ctx = tap.ctxs[0];
    if (!ctx) return null;
    const rate = ctx.sampleRate, from = ctxAt(ctx, tap.wall0), to = ctxAt(ctx, wall);
    const n = Math.max(0, Math.round((to - from) * rate));
    const L = new Float32Array(n), R = new Float32Array(n);
    for (const b of tap.bufs) {
      const off = Math.round((b.t - from) * rate);
      for (let i = 0; i < b.l.length; i++) { const k = off + i; if (k >= 0 && k < n) { L[k] = b.l[i]; R[k] = b.r[i]; } }
    }
    tap.bufs = [];
    return { rate, L, R };
  };
})();
