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
const seek = (video, t) => new Promise(resolve => {
  if (Math.abs(video.currentTime - t) < 0.01 && video.readyState >= 2) { resolve(); return; }
  video.onseeked = () => resolve();
  video.currentTime = t;
});

// A still frame of the video as a JPEG picture asset.
export async function posterFrom(videoUrl, time = null, name = "video") {
  const video = await loadVideo(videoUrl);
  const t = Math.min(Math.max(0, time ?? Math.min(1, (video.duration || 0) * 0.1)), Math.max(0, (video.duration || 0) - 0.05));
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
    const meta = { width: probe.videoWidth, height: probe.videoHeight, duration: probe.duration };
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

const bitmapOf = async blob => createImageBitmap(blob);

// Records the page into a video file. onProgress(seconds, total). Returns { blob, ext }.
export async function recordPageVideo(issue, pageIndex, { onProgress = () => {}, signal = null } = {}) {
  const format = recordFormat();
  if (!format) throw new Error("Этот браузер не умеет записывать видео. Открой сайт в Chrome, Edge или Яндекс Браузере на компьютере.");
  const { w: W, h: H } = pageSize(issue);
  const { under, over, videos } = layers(issue, pageIndex);
  if (!videos.length) throw new Error("На странице нет видео.");
  const underImg = await bitmapOf(await renderPagePng(under, pageIndex));
  const overImg = over ? await bitmapOf(await renderPagePng(over, pageIndex)) : null;

  const players = [];
  for (const item of videos) {
    const url = await assetUrl(item.videoId);
    if (!url) throw new Error("Видео не найдено в браузере. Загрузи его в рамку заново.");
    players.push({ item, video: await loadVideo(url, { muted: false }) });
  }
  const duration = Math.min(MAX_RECORD_SECONDS, Math.max(...players.map(p => p.video.duration || 0)) || 5);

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

  const stream = canvas.captureStream(30);
  // sound of the videos that keep their sound
  let audio = null;
  const loud = players.filter(p => p.item.sound !== false);
  if (loud.length && typeof AudioContext !== "undefined") {
    try {
      audio = new AudioContext();
      const dest = audio.createMediaStreamDestination();
      for (const p of loud) audio.createMediaElementSource(p.video).connect(dest);
      dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    } catch { audio = null; }
  }
  players.forEach(p => { if (p.item.sound === false) p.video.muted = true; });

  const chunks = [];
  const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 8e6 });
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise(r => { recorder.onstop = r; });
  recorder.start(500);
  await Promise.all(players.map(p => p.video.play().catch(() => { p.video.muted = true; return p.video.play(); })));
  const started = performance.now();
  await new Promise(resolve => {
    const tick = () => {
      const t = (performance.now() - started) / 1000;
      draw();
      onProgress(Math.min(t, duration), duration);
      if (t >= duration || signal?.aborted) { resolve(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // background tabs pause requestAnimationFrame: keep drawing with a timer too
    const timer = setInterval(() => { if ((performance.now() - started) / 1000 >= duration || signal?.aborted) { clearInterval(timer); resolve(); } else draw(); }, 200);
  });
  recorder.stop();
  await stopped;
  players.forEach(p => { p.video.pause(); p.video.removeAttribute("src"); p.video.load(); });
  stream.getTracks().forEach(t => t.stop());
  audio?.close?.();
  underImg.close?.(); overImg?.close?.();
  if (signal?.aborted) throw new Error("Запись остановлена.");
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
