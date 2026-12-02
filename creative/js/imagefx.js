// Picture effects done once on the pixels (the result is saved as a new picture).
// Chroma key: removes the background colour that touches the picture edges,
// so the same colour inside the character stays (like the old avatar editor did).

export async function loadBitmap(blob) {
  if ("createImageBitmap" in window) return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

// Most common colour among the pixels along the border.
export function edgeColor(data, w, h) {
  const counts = new Map();
  const add = i => {
    if (data[i + 3] < 20) return;
    const key = (data[i] >> 4) << 8 | (data[i + 1] >> 4) << 4 | (data[i + 2] >> 4);
    const c = counts.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += data[i]; c.g += data[i + 1]; c.b += data[i + 2];
    counts.set(key, c);
  };
  const step = Math.max(1, Math.floor(Math.max(w, h) / 400));
  for (let x = 0; x < w; x += step) { add(x * 4); add(((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y += step) { add(y * w * 4); add((y * w + w - 1) * 4); }
  let best = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  if (!best) return "#00ff00";
  const hex = v => Math.round(v / best.n).toString(16).padStart(2, "0");
  return "#" + hex(best.r) + hex(best.g) + hex(best.b);
}

// tolerance 0..100. soft: width of the semi-transparent edge.
export function keyImageData(imageData, color, tolerance = 35, soft = 12) {
  const { data, width: w, height: h } = imageData;
  const kr = parseInt(color.slice(1, 3), 16), kg = parseInt(color.slice(3, 5), 16), kb = parseInt(color.slice(5, 7), 16);
  const limit = tolerance / 100 * 442, edge = limit + soft / 100 * 442;
  const dist = i => Math.hypot(data[i] - kr, data[i + 1] - kg, data[i + 2] - kb);
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = p => { if (!seen[p]) { seen[p] = 1; if (dist(p * 4) <= edge) queue[tail++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (head < tail) {
    const p = queue[head++], i = p * 4, d = dist(i);
    data[i + 3] = d <= limit ? 0 : Math.min(data[i + 3], Math.round(255 * (d - limit) / Math.max(1, edge - limit)));
    if (d > limit) continue; // soft edge pixels do not spread further
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  return imageData;
}

export async function chromaKey(blob, color, tolerance, soft) {
  const bitmap = await loadBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  ctx.putImageData(keyImageData(data, color || edgeColor(data.data, canvas.width, canvas.height), tolerance, soft), 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Не получилось обработать картинку")), "image/png"));
}
