// Videos on pages. A video element keeps two files:
//   item.videoId - the video itself (stored as it is, not re-encoded)
//   item.assetId - a still frame (poster). The page, thumbnails and PNG export show this frame.
// «Эта страница — видео» records the page with the video playing inside its frame into a video file:
// the page is drawn once without the video, the video frames are drawn on top 30 times a second.
import { store, uid, importImageFile, assetUrl } from "./store.js";
import { renderPagePng } from "./export.js";
import { pageSize } from "./model.js";

export const MAX_VIDEO_BYTES = 100e6; // same as one file inside a .pkxdp project (bridge/format.js LIMITS.assetBytes)
export const MAX_RECORD_SECONDS = 180;

function loadVideo(url, { muted = true } = {}) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = muted;
    video.playsInline = true;
    video.crossOrigin = "anonymous";
    video.onloadedmetadata = () => resolve(video);
    video.onerror = () => reject(new Error("Браузер не смог открыть это видео. Подойдут MP4 (H.264), WebM или MOV с телефона."));
    video.src = url;
  });
}
// Videos recorded by phones and browsers often do not say how long they are (duration = Infinity).
// Jumping far past the end makes the browser find the real length.
async function knownDuration(video) {
  if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;
  await new Promise(resolve => {
    const done = () => { if (Number.isFinite(video.duration)) { video.removeEventListener("durationchange", done); video.removeEventListener("timeupdate", done); clearTimeout(timer); resolve(); } };
    const timer = setTimeout(() => { video.removeEventListener("durationchange", done); video.removeEventListener("timeupdate", done); resolve(); }, 5000);
    video.addEventListener("durationchange", done);
    video.addEventListener("timeupdate", done);
    video.currentTime = 1e7;
  });
  video.currentTime = 0;
  return Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
}
const seek = (video, t) => new Promise(resolve => {
  if (Math.abs(video.currentTime - t) < 0.01 && video.readyState >= 2) { resolve(); return; }
  video.onseeked = () => resolve();
  video.currentTime = t;
});

// A still frame of the video as a JPEG picture asset.
export async function posterFrom(videoUrl, time = null, name = "video") {
  const video = await loadVideo(videoUrl);
  const length = await knownDuration(video);
  const t = Math.min(Math.max(0, time ?? Math.min(1, length * 0.1)), Math.max(0, length - 0.05));
  await seek(video, t);
  await new Promise(r => (video.readyState >= 2 ? r() : (video.onloadeddata = r)));
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 1280; canvas.height = video.videoHeight || 720;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.9));
  video.removeAttribute("src"); video.load();
  return importImageFile(new File([blob], name.replace(/\.\w+$/, "") + "-kadr.jpg", { type: "image/jpeg" }));
}

// Stores a video file and makes its still frame. Returns { video, poster } assets.
export async function importVideoFile(file) {
  if (!file || !/^video\//.test(file.type)) throw new Error("Это не видео.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error(`Видео больше ${Math.round(MAX_VIDEO_BYTES / 1e6)} МБ. Сожми его или обрежь.`);
  const url = URL.createObjectURL(file);
  try {
    const probe = await loadVideo(url);
    const meta = { width: probe.videoWidth, height: probe.videoHeight, duration: await knownDuration(probe) };
    probe.removeAttribute("src"); probe.load();
    const poster = await posterFrom(url, null, file.name || "video");
    const video = { id: uid("vid_"), blob: file, type: file.type, kind: "video", ...meta, name: file.name || "video", createdAt: Date.now() };
    await store.putAsset(video);
    return { video, poster };
  } finally { URL.revokeObjectURL(url); }
}

export const hasVideo = page => page.elements.some(e => e.type === "video" && e.videoId && !e.hidden);

// Picks the best format the browser can record: MP4 when it can (Chrome 126+, Safari), else WebM.
export function recordFormat() {
  const list = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  const mime = typeof MediaRecorder !== "undefined" ? list.find(t => MediaRecorder.isTypeSupported(t)) : null;
  return mime ? { mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" } : null;
}

// Can this browser make a video of a page at all?
export const canRecordVideo = () => typeof VideoEncoder !== "undefined" || !!recordFormat();

const clone = v => JSON.parse(JSON.stringify(v));

// Page layers: everything under the first video, the videos, everything above them.
function layers(issue, pageIndex) {
  const page = issue.pages[pageIndex];
  const first = page.elements.findIndex(e => e.type === "video" && e.videoId && !e.hidden);
  const under = clone(issue), over = clone(issue);
  under.pages[pageIndex].elements.forEach((e, i) => { if (i >= first) e.hidden = true; });
  const top = over.pages[pageIndex];
  top.elements.forEach((e, i) => { if (i <= first || e.type === "video") e.hidden = true; });
  Object.assign(top, { background: { mode: "color", color: "transparent" }, hideDecor: true, showHeader: false, showFooter: false });
  over.theme = { ...over.theme, watermark: false, bgImage: null };
  const videos = page.elements.filter(e => e.type === "video" && e.videoId && !e.hidden);
  const needsOver = top.elements.some(e => !e.hidden) || page.showHeader || page.showFooter;
  if (page.showHeader || page.showFooter) { under.pages[pageIndex].showHeader = false; under.pages[pageIndex].showFooter = false; Object.assign(top, { showHeader: page.showHeader, showFooter: page.showFooter }); }
  return { under, over: needsOver ? over : null, videos };
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// Same placement as the picture on the page: cover or contain, posX/posY in %, zoom.
function drawVideo(ctx, video, item) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return;
  const base = item.fit === "contain" ? Math.min(item.w / vw, item.h / vh) : Math.max(item.w / vw, item.h / vh);
  const s = base * (item.zoom || 1), dw = vw * s, dh = vh * s;
  const dx = item.x + (item.w - dw) * (item.posX ?? 50) / 100, dy = item.y + (item.h - dh) * (item.posY ?? 50) / 100;
  ctx.save();
  if (item.rot) { ctx.translate(item.x + item.w / 2, item.y + item.h / 2); ctx.rotate(item.rot * Math.PI / 180); ctx.translate(-(item.x + item.w / 2), -(item.y + item.h / 2)); }
  ctx.globalAlpha = item.opacity ?? 1;
  roundRect(ctx, item.x, item.y, item.w, item.h, item.shape === "circle" ? Math.min(item.w, item.h) / 2 : item.radius || 0);
  ctx.clip();
  ctx.drawImage(video, dx, dy, dw, dh);
  ctx.restore();
}

// Records the page into a video file. onProgress(seconds, total). Returns { blob, ext }.
// Best way: WebCodecs + mp4-muxer -> an ordinary MP4 (H.264 + AAC, index at the start), which Windows,
// phones and Telegram open everywhere. Old browsers: MediaRecorder (its MP4 is "fragmented", some apps refuse it).
export async function recordPageVideo(issue, pageIndex, { onProgress = () => {}, signal = null } = {}) {
  const { w: W, h: H } = pageSize(issue);
  const { under, over, videos } = layers(issue, pageIndex);
  if (!videos.length) throw new Error("На странице нет видео.");
  const plan = await webCodecsPlan(W, H, videos.some(v => v.sound !== false));
  if (!plan && !recordFormat()) throw new Error("Этот браузер не умеет записывать видео. Открой сайт в Chrome, Edge или Яндекс Браузере на компьютере.");

  const underImg = await createImageBitmap(await renderPagePng(under, pageIndex));
  const overImg = over ? await createImageBitmap(await renderPagePng(over, pageIndex)) : null;
  const players = [];
  for (const item of videos) {
    const url = await assetUrl(item.videoId);
    if (!url) throw new Error("Видео не найдено в браузере. Загрузи его в рамку заново.");
    players.push({ item, video: await loadVideo(url, { muted: !!plan }) });
  }
  for (const p of players) p.length = await knownDuration(p.video);
  const duration = Math.min(MAX_RECORD_SECONDS, Math.max(...players.map(p => p.length)) || 10);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(underImg, 0, 0, W, H);
    for (const p of players) drawVideo(ctx, p.video, p.item);
    if (overImg) ctx.drawImage(overImg, 0, 0, W, H);
  };
  for (const p of players) await seek(p.video, 0);
  draw();
  const job = { W, H, canvas, draw, players, duration, onProgress, signal };
  // If one way fails or hangs, try the next one instead of spinning forever:
  // WebCodecs with sound -> WebCodecs without sound -> MediaRecorder.
  const tries = [];
  if (plan) {
    tries.push(() => encodeMp4(job, plan));
    // the hardware video encoder of some computers hangs: the same with the built-in one
    tries.push(() => encodeMp4(job, { ...plan, video: { ...plan.video, hardwareAcceleration: "prefer-software" } }));
  }
  if (recordFormat()) tries.push(() => mediaRecord(job));
  try {
    let lastError = null;
    for (const attempt of tries) {
      if (signal?.aborted) break;
      try {
        if (lastError) { // start again from the beginning
          players.forEach(p => p.video.pause());
          for (const p of players) await seek(p.video, 0);
        }
        return await attempt();
      } catch (err) {
        if (signal?.aborted) throw err;
        console.warn("video recording way failed, trying the next one", err);
        lastError = err;
      }
    }
    throw lastError || new Error("Запись остановлена.");
  } finally {
    players.forEach(p => { p.video.pause(); p.video.removeAttribute("src"); p.video.load(); });
    underImg.close?.(); overImg?.close?.();
  }
}

// Plays the videos in real time and calls frame() as they play; stops at the end or on «Остановить».
async function playThrough({ players, duration, draw, onProgress, signal }, frame) {
  await Promise.all(players.map(p => p.video.play().catch(() => { p.video.muted = true; return p.video.play(); })));
  const started = performance.now();
  await new Promise(resolve => {
    let done = false;
    const step = () => {
      if (done) return;
      const t = (performance.now() - started) / 1000;
      draw();
      frame(Math.min(t, duration));
      onProgress(Math.min(t, duration), duration);
      const allEnded = t > 0.3 && players.every(p => p.video.ended);
      if (t >= duration || allEnded || signal?.aborted) { done = true; clearInterval(timer); resolve(); }
    };
    const raf = () => { step(); if (!done) requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    // background tabs pause requestAnimationFrame: keep going with a timer too
    const timer = setInterval(step, 100);
  });
  players.forEach(p => p.video.pause());
  if (signal?.aborted) throw new Error("Запись остановлена.");
}

// A step that never ends becomes an error after `seconds`.
function inTime(promise, seconds, what) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Запись зависла (${what}).`)), seconds * 1000); })]).finally(() => clearTimeout(timer));
}

// Plays the longest video slowly and calls onFrame(t) for every frame it shows (t = time in the video).
// When the encoder falls behind, the videos wait. If frames still get missed, it plays even slower.
async function frameByFrame({ players, duration, onProgress, signal }, onFrame, queue) {
  const main = players.reduce((a, b) => ((b.length || 0) > (a.length || 0) ? b : a));
  const others = players.filter(p => p !== main);
  let rate = 0.5;
  const setRate = r => { rate = r; players.forEach(p => { p.video.playbackRate = r; }); };
  const playAll = () => Promise.all(players.map(p => (p.video.ended ? null : p.video.play().catch(() => {}))));
  const pauseAll = () => players.forEach(p => p.video.pause());
  setRate(rate);
  await new Promise((resolve, reject) => {
    let finished = false, lastShown = null, lastT = 0, lastTick = performance.now();
    const finish = err => { if (finished) return; finished = true; clearInterval(guard); pauseAll(); err ? reject(err) : resolve(); };
    const onVideoFrame = async (_, meta) => {
      if (finished) return;
      lastTick = performance.now();
      const t = meta.mediaTime;
      if (signal?.aborted) return finish(new Error("Запись остановлена."));
      if (t >= duration) return finish();
      if (lastShown !== null && meta.presentedFrames - lastShown > 1 && rate > 0.13) setRate(rate / 2);
      lastShown = meta.presentedFrames;
      if (t > lastT) {
        for (const o of others) if (Math.abs(o.video.currentTime - t) > 0.2 && t < (o.length || 0)) o.video.currentTime = t;
        onFrame(t);
        lastT = t;
        onProgress(t, duration);
      }
      if (queue() > 3) {
        pauseAll();
        while (queue() > 1 && !signal?.aborted) await new Promise(r => setTimeout(r, 15));
        lastTick = performance.now();
        if (!finished) playAll();
      }
      if (!finished) main.video.requestVideoFrameCallback(onVideoFrame);
    };
    main.video.requestVideoFrameCallback(onVideoFrame);
    main.video.addEventListener("ended", () => finish(), { once: true });
    // the end of the video, a stuck video or «Остановить»
    const guard = setInterval(() => {
      if (signal?.aborted) finish(new Error("Запись остановлена."));
      else if (main.video.ended) finish();
      else if (document.visibilityState === "visible" && performance.now() - lastTick > 8000) {
        if (main.video.paused && queue() <= 1) playAll();
        if (performance.now() - lastTick > 20000) finish(lastT > 0 ? null : new Error("Видео не проигрывается в браузере."));
      }
    }, 500);
    playAll();
  });
  players.forEach(p => { p.video.playbackRate = 1; });
}

/* ---------- ordinary MP4 through WebCodecs ---------- */
const RATE = 48000, FPS = 30;
async function webCodecsPlan(W, H, withSound) {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  let video = null;
  for (const codec of ["avc1.640033", "avc1.4d0033", "avc1.420033", "avc1.640028", "avc1.42001f"]) {
    const config = { codec, width: W, height: H, bitrate: 8e6, framerate: FPS, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) { video = config; break; } } catch { /* next */ }
  }
  if (!video) return null;
  const audio = [];
  if (withSound && typeof AudioEncoder !== "undefined") {
    for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
      const config = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 };
      try { if ((await AudioEncoder.isConfigSupported(config)).supported) audio.push({ config, mux }); } catch { /* next */ }
    }
  }
  return { video, audio };
}

// Encodes the mixed sound before the video is recorded, so a codec that hangs (AAC on some Windows
// computers) is noticed in seconds and the next codec is tried. Returns { mux, chunks } or null.
async function encodeSound(sound, codecs) {
  if (!sound) return null;
  const left = sound.getChannelData(0), right = sound.getChannelData(1), total = sound.length;
  for (const { config, mux } of codecs) {
    const chunks = [];
    let failure = null;
    const encoder = new AudioEncoder({ output: (chunk, meta) => chunks.push({ chunk, meta }), error: e => { failure = e; } });
    try {
      encoder.configure(config);
      for (let i = 0; i < total; i += 1024) {
        const n = Math.min(1024, total - i), data = new Float32Array(n * 2);
        data.set(left.subarray(i, i + n), 0); data.set(right.subarray(i, i + n), n);
        const ad = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / RATE), data });
        encoder.encode(ad); ad.close();
      }
      await inTime(encoder.flush(), 15, "звук " + mux);
      if (!failure && chunks.length) return { mux, chunks };
    } catch (err) { console.warn("audio codec failed", mux, err); }
    finally { if (encoder.state !== "closed") try { encoder.close(); } catch { /* closed */ } }
  }
  return null;
}

// The sound of all videos that keep their sound, mixed into one track.
async function mixSound(players, duration) {
  const loud = players.filter(p => p.item.sound !== false);
  if (!loud.length) return null;
  const length = Math.ceil(duration * RATE);
  const offline = new OfflineAudioContext(2, length, RATE);
  const decoder = new AudioContext({ sampleRate: RATE });
  let any = false;
  for (const p of loud) {
    const asset = await store.getAsset(p.item.videoId);
    try {
      const buffer = await inTime(decoder.decodeAudioData(await asset.blob.arrayBuffer()), 30, "звук");
      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.connect(offline.destination);
      source.start(0);
      any = true;
    } catch { /* a video without sound */ }
  }
  decoder.close?.();
  return any ? inTime(offline.startRendering(), 30, "смешивание звука") : null;
}

async function encodeMp4(job, plan) {
  const { Muxer, ArrayBufferTarget } = await import("../../vendor/mp4-muxer/mp4-muxer.mjs");
  job.players.forEach(p => { p.video.muted = true; }); // the sound is taken from the files, not from the speakers
  let audio = null, note = "";
  if (plan.audio.length) {
    job.onProgress(0, job.duration, "Готовлю звук…");
    try { audio = await encodeSound(await mixSound(job.players, job.duration), plan.audio); } catch (err) { console.warn(err); }
    if (!audio && job.players.some(p => p.item.sound !== false)) note = "без звука: этот браузер не смог записать звук";
  }
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width: job.W, height: job.H, frameRate: FPS },
    audio: audio ? { codec: audio.mux, numberOfChannels: 2, sampleRate: RATE } : undefined,
    fastStart: "in-memory",
    firstTimestampBehavior: "offset"
  });
  let failure = null;
  const videoEncoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failure = e; } });
  videoEncoder.configure(plan.video);
  let made = 0;
  if (typeof HTMLVideoElement !== "undefined" && "requestVideoFrameCallback" in HTMLVideoElement.prototype) {
    // Every frame of the video, at its own time: smooth even on a slow computer (it only takes longer).
    let last = -1;
    const encodeAt = t => {
      const vf = new VideoFrame(job.canvas, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / FPS) });
      videoEncoder.encode(vf, { keyFrame: made === 0 || made % (FPS * 2) === 0 });
      vf.close();
      made++;
      last = t;
    };
    encodeAt(0);
    await frameByFrame(job, t => { if (t - last >= 1 / FPS - 0.004) { job.draw(); encodeAt(t); } }, () => videoEncoder.encodeQueueSize);
    made = Math.max(made, Math.ceil((last + 1 / FPS) * FPS));
  } else await playThrough(job, t => {
    const want = Math.floor(t * FPS);
    // a slow computer: when the encoder falls behind, skip a frame instead of piling them up
    if (made < want - 1 || videoEncoder.encodeQueueSize > 4) made = Math.max(made, want - 1);
    while (made <= want && made < Math.ceil(job.duration * FPS)) {
      if (videoEncoder.encodeQueueSize <= 4 || made === 0) {
        const vf = new VideoFrame(job.canvas, { timestamp: Math.round(made * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        videoEncoder.encode(vf, { keyFrame: made === 0 || made % (FPS * 2) === 0 });
        vf.close();
      }
      made++;
    }
  });
  job.onProgress(job.duration, job.duration, "Сохраняю файл…");
  try { await inTime(videoEncoder.flush(), 30, "видео"); } finally { if (videoEncoder.state !== "closed") try { videoEncoder.close(); } catch { /* closed */ } }
  if (failure) throw new Error("Не получилось записать видео: " + (failure.message || failure));
  if (audio) {
    const end = made / FPS * 1e6;
    for (const { chunk, meta } of audio.chunks) if (chunk.timestamp < end) muxer.addAudioChunk(chunk, meta);
  }
  muxer.finalize();
  return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), ext: "mp4", note };
}

/* ---------- old way: MediaRecorder ---------- */
async function mediaRecord(job) {
  const format = recordFormat();
  job.players.forEach(p => { p.video.muted = p.item.sound === false; });
  const stream = job.canvas.captureStream(FPS);
  let audio = null;
  const loud = job.players.filter(p => p.item.sound !== false);
  if (loud.length && typeof AudioContext !== "undefined") {
    try {
      audio = new AudioContext();
      const dest = audio.createMediaStreamDestination();
      for (const p of loud) audio.createMediaElementSource(p.video).connect(dest);
      dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    } catch { audio = null; }
  }
  const chunks = [];
  const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 8e6 });
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise(r => { recorder.onstop = r; });
  recorder.start(500);
  try { await playThrough(job, () => {}); }
  finally {
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(t => t.stop());
    audio?.close?.();
  }
  return { blob: new Blob(chunks, { type: format.mime.split(";")[0] }), ext: format.ext };
}

// Original video files of the issue, for the ZIP next to the pictures.
export async function videoFilesOf(issue, baseName) {
  const out = [];
  for (let i = 0; i < issue.pages.length; i++) {
    let n = 0;
    for (const item of issue.pages[i].elements) {
      if (item.type !== "video" || !item.videoId || item.hidden) continue;
      const asset = await store.getAsset(item.videoId);
      if (!asset) continue;
      const ext = (/\.(\w{2,4})$/.exec(asset.name || "")?.[1] || asset.type.split("/")[1] || "mp4").toLowerCase();
      out.push({ name: `${baseName}-${String(i + 1).padStart(2, "0")}-video${n ? "-" + (n + 1) : ""}.${ext}`, data: asset.blob });
      n++;
    }
  }
  return out;
}
