// The team's own avatar look, measured from their drawings: a light outline around the character,
// a soft glow behind it, a tint of the portal colour on top, lighter sides and a thin rim light.
// Works on any picture without a background. The result is saved as a new picture.
// No ctx.filter here: Safari on iPhone does not have it.
import { loadBitmap, edgeColor, keyImageData } from "./imagefx.js";

const BASE = [134, 241, 241]; // colour of the portal paint
export const PORTAL_COLORS = [
  { hue: 0, name: "Бирюзовый" }, { hue: 35, name: "Синий" }, { hue: 85, name: "Фиолетовый" }, { hue: 130, name: "Розовый" },
  { hue: 180, name: "Красный" }, { hue: 230, name: "Золотой" }, { hue: 300, name: "Зелёный" }
];

// The same maths as the CSS hue-rotate() filter, so the character matches the turned portal.
export function turnHue([r, g, b], degrees) {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return [
    clamp(r * (.213 + c * .787 - s * .213) + g * (.715 - c * .715 - s * .715) + b * (.072 - c * .072 + s * .928)),
    clamp(r * (.213 - c * .213 + s * .143) + g * (.715 + c * .285 + s * .140) + b * (.072 - c * .072 - s * .283)),
    clamp(r * (.213 - c * .213 - s * .787) + g * (.715 - c * .715 + s * .715) + b * (.072 + c * .928 + s * .072))
  ];
}
const css = ([r, g, b], a = 1) => `rgba(${r},${g},${b},${a})`;
const times = (c, k) => c.map(v => Math.round(v * k));
const lighter = (c, k) => c.map(v => Math.round(v + (255 - v) * k));
export const portalCss = hue => css(turnHue(BASE, hue));

const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const context = c => c.getContext("2d", { willReadFrequently: true });
export const toPng = canvas => new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Не получилось обработать картинку")), "image/png"));

// Smallest box with visible pixels: { x, y, w, h } or null.
export function visibleBox(data, w, h, min = 24) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] >= min) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Is the picture's border one plain colour (so the background can be removed on its own)?
export function plainEdge(data, w, h, color) {
  const key = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  let all = 0, same = 0;
  const look = i => { all++; if (Math.hypot(data[i] - key[0], data[i + 1] - key[1], data[i + 2] - key[2]) < 40) same++; };
  // The lower edge is skipped: characters are often cut off there.
  for (let x = 0; x < w; x++) look(x * 4);
  for (let y = 0; y < h * 0.7; y++) { look(y * w * 4); look((y * w + w - 1) * 4); }
  return all > 0 && same / all > 0.93;
}

// Takes the plain background away. Returns a PNG, or null when the background is a real photo.
export async function removePlainBackground(blob) {
  const bitmap = await loadBitmap(blob), c = canvasOf(bitmap.width, bitmap.height), ctx = context(c);
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, c.width, c.height), color = edgeColor(image.data, c.width, c.height);
  if (!plainEdge(image.data, c.width, c.height, color)) return null;
  ctx.putImageData(keyImageData(image, color, 12, 8), 0, 0);
  return toPng(c);
}

// Soft blur of a one-channel picture (three box blurs look like a real one).
export function blurAlpha(src, w, h, radius) {
  const r = Math.max(1, Math.round(radius));
  let a = Float32Array.from(src), b = new Float32Array(a.length);
  const pass = (from, to, count, lines, step, jump) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const at = i => i < 0 || i >= count ? 0 : from[l * jump + i * step];
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < count; i++) { to[l * jump + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
  };
  for (let n = 0; n < 3; n++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1); }
  return a;
}
// One-colour canvas from alpha values 0..1.
function paintAlpha(alpha, w, h, [r, g, b]) {
  const c = canvasOf(w, h), ctx = context(c), image = ctx.createImageData(w, h);
  for (let i = 0; i < alpha.length; i++) { image.data.set([r, g, b, Math.max(0, Math.min(1, alpha[i])) * 255], i * 4); }
  ctx.putImageData(image, 0, 0);
  return c;
}

// Returns { blob, pad: { x, y }, ratio, trim, size }. pad: empty space for the glow around the character (share of its width / height).
export async function portalCharacter(blob, { hue = 0 } = {}) {
  const bitmap = await loadBitmap(blob);
  const whole = canvasOf(bitmap.width, bitmap.height), wctx = context(whole);
  wctx.drawImage(bitmap, 0, 0);
  const box = visibleBox(wctx.getImageData(0, 0, whole.width, whole.height).data, whole.width, whole.height);
  if (!box) throw new Error("На картинке ничего не видно.");
  const scale = Math.min(1400 / Math.max(box.w, box.h), 2);
  const w = Math.max(1, Math.round(box.w * scale)), h = Math.max(1, Math.round(box.h * scale));
  const unit = Math.max(w, h) / 1726; // the drawing the look was measured from is 1726 px high
  const pad = Math.round(360 * unit), W = w + pad * 2, H = h + pad * 2;
  const color = turnHue(BASE, hue), light = lighter(color, .6);

  const shape = canvasOf(W, H), sctx = context(shape);
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(whole, box.x, box.y, box.w, box.h, pad, pad, w, h);
  const layer = draw => { const c = canvasOf(W, H), x = context(c); draw(x); x.globalCompositeOperation = "destination-in"; x.globalAlpha = 1; x.drawImage(shape, 0, 0); return c; };
  const silhouette = canvasOf(W, H), fctx = context(silhouette);
  fctx.drawImage(shape, 0, 0); fctx.globalCompositeOperation = "source-in"; fctx.fillStyle = css(light); fctx.fillRect(0, 0, W, H);

  const out = canvasOf(W, H), ctx = context(out);
  // glow behind the character
  const k = Math.min(1, 220 / Math.max(W, H)), gw = Math.round(W * k), gh = Math.round(H * k), small = canvasOf(gw, gh), gctx = context(small);
  gctx.drawImage(shape, 0, 0, gw, gh);
  const px = gctx.getImageData(0, 0, gw, gh).data, mask = new Float32Array(gw * gh);
  for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] / 255;
  const glow = blurAlpha(mask, gw, gh, 78 * unit * k);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const edge = Math.min(x, y, gw - 1 - x, gh - 1 - y) / (pad * k * .5); // never a visible border of the picture
    glow[y * gw + x] = Math.min(.34, glow[y * gw + x] * .5) * Math.min(1, edge);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(paintAlpha(glow, gw, gh, color), 0, 0, W, H);
  // light outline, a little thicker on the upper left like in the drawing
  const r = 10 * unit;
  for (const radius of [r, r * .5]) for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; ctx.drawImage(silhouette, Math.cos(a) * radius - 5 * unit, Math.sin(a) * radius - 4 * unit); }

  // the character: portal tint, lighter sides, thin rim light
  const body = layer(x => {
    x.drawImage(shape, 0, 0);
    x.globalCompositeOperation = "overlay"; x.globalAlpha = .7;
    const tint = x.createLinearGradient(pad + w * .1, pad + h * .05, pad + w * .95, pad + h * .62);
    tint.addColorStop(0, css(color, .6)); tint.addColorStop(.5, css(times(color, .7), .78)); tint.addColorStop(1, css(times(color, .4), .78));
    x.fillStyle = tint; x.fillRect(pad, pad, w, h);
    x.globalCompositeOperation = "screen"; x.globalAlpha = .5;
    const sides = x.createLinearGradient(pad, 0, pad + w, 0), s = lighter(color, .78);
    sides.addColorStop(0, css(s, .42)); sides.addColorStop(.12, css(times(s, .6), .4)); sides.addColorStop(.3, css(times(s, .1), .6)); sides.addColorStop(.62, css(times(s, .05), .6)); sides.addColorStop(.85, css(times(s, .6), .25)); sides.addColorStop(1, css(s, .36));
    x.fillStyle = sides; x.fillRect(pad, pad, w, h);
  });
  const rk = Math.min(1, 700 / Math.max(W, H)), rw = Math.round(W * rk), rh = Math.round(H * rk), mid = canvasOf(rw, rh), mctx = context(mid);
  mctx.drawImage(shape, 0, 0, rw, rh);
  const mp = mctx.getImageData(0, 0, rw, rh).data, full = new Float32Array(rw * rh);
  for (let i = 0; i < full.length; i++) full[i] = mp[i * 4 + 3] / 255;
  const inner = blurAlpha(full, rw, rh, 9 * unit * rk);
  for (let i = 0; i < inner.length; i++) inner[i] = full[i] * Math.max(0, 1 - inner[i]) * .62;
  const rim = paintAlpha(inner, rw, rh, [255, 255, 255]);
  const bctx = context(body); bctx.globalCompositeOperation = "source-atop"; bctx.globalAlpha = 1; bctx.imageSmoothingQuality = "high"; bctx.drawImage(rim, 0, 0, W, H);
  ctx.drawImage(body, 0, 0);
  // trim: where the character is inside the whole source picture (shares of its size)
  const trim = { x: box.x / whole.width, y: box.y / whole.height, w: box.w / whole.width, h: box.h / whole.height };
  return { blob: await toPng(out), pad: { x: pad / w, y: pad / h }, ratio: w / h, trim, size: { w: whole.width, h: whole.height } };
}

// Where the character goes inside its place: tall pictures start at the top and go below the edge,
// like in the team's avatars; small ones stand at the bottom.
export function placeCharacter(slot, ratio) {
  const w = Math.min(slot.w, slot.h * 1.15 * ratio), h = w / ratio;
  return { x: slot.x + (slot.w - w) / 2, y: h >= slot.h ? slot.y : slot.y + slot.h - h, w, h };
}
export const withPad = (r, pad) => ({ x: Math.round(r.x - r.w * pad.x), y: Math.round(r.y - r.h * pad.y), w: Math.round(r.w * (1 + 2 * pad.x)), h: Math.round(r.h * (1 + 2 * pad.y)) });
export const withoutPad = (r, pad) => { const w = r.w / (1 + 2 * pad.x), h = r.h / (1 + 2 * pad.y); return { x: r.x + w * pad.x, y: r.y + h * pad.y, w, h }; };
// The character inside a frame that shows the whole picture, and the other way round.
export function trimmedPlace(frame, size, trim) {
  const k = Math.min(frame.w / size.w, frame.h / size.h), w = size.w * k, h = size.h * k;
  return { x: frame.x + (frame.w - w) / 2 + w * trim.x, y: frame.y + (frame.h - h) / 2 + h * trim.y, w: w * trim.w, h: h * trim.h };
}
export function wholePlace(place, trim) { const w = place.w / trim.w, h = place.h / trim.h; return { x: place.x - w * trim.x, y: place.y - h * trim.y, w, h }; }
