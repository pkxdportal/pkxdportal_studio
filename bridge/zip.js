// PORTAL AI Bridge: small ZIP reader and writer without libraries.
// Reads "stored" and "deflate" archives (Windows, Python zipfile, ChatGPT and Claude make deflate),
// writes "stored" archives (pictures are already compressed).
// Works in the browser and in Node 18+ (tests).

export const ZIP_LIMITS = {
  maxEntries: 600,          // files inside one archive
  maxEntryBytes: 100e6,     // one unpacked file
  maxTotalBytes: 400e6      // all unpacked files together
};

export class ZipError extends Error {}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  return table;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(date = new Date()) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

async function toBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (typeof data === "string") return new TextEncoder().encode(data);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (data && typeof data.arrayBuffer === "function") return new Uint8Array(await data.arrayBuffer());
  throw new ZipError("Неизвестный тип данных для ZIP.");
}

// files: [{ name, data: Uint8Array | Blob | string }]
export async function writeZip(files, type = "application/zip") {
  const encoder = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  const { time, date } = dosTime();
  for (const file of files) {
    const data = await toBytes(file.data);
    const name = encoder.encode(file.name);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true); local.setUint16(10, time, true); local.setUint16(12, date, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true); entry.setUint16(12, time, true); entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type });
}

export function isZip(bytes) {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5) && (bytes[3] === 4 || bytes[3] === 6);
}

async function inflateRaw(data, cap) {
  if (typeof DecompressionStream !== "function") throw new ZipError("Этот браузер не умеет распаковывать сжатые ZIP. Обнови браузер или пришли файл JSON.");
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    let step;
    try { step = await reader.read(); } catch { throw new ZipError("Файл в архиве повреждён (не распаковывается)."); }
    if (step.done) break;
    total += step.value.length;
    if (total > cap) { try { await reader.cancel(); } catch { /* ignore */ } throw new ZipError("Файл в архиве слишком большой после распаковки."); }
    chunks.push(step.value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
  return out;
}

// Lists the archive. Each entry has read(): Promise<Uint8Array>. Nothing is unpacked until read() is called.
export async function readZip(input, limits = {}) {
  const L = { ...ZIP_LIMITS, ...limits };
  const bytes = await toBytes(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let endAt = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { endAt = i; break; }
  if (endAt < 0) throw new ZipError("Это не ZIP-архив или он обрезан.");
  const count = view.getUint16(endAt + 10, true);
  if (count > L.maxEntries) throw new ZipError(`В архиве слишком много файлов (${count}, можно до ${L.maxEntries}).`);
  let pos = view.getUint32(endAt + 16, true);
  const decoder = new TextDecoder();
  const entries = [];
  let totalDeclared = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new ZipError("ZIP-архив повреждён.");
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const size = view.getUint32(pos + 24, true);
    const nameLength = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    pos += 46 + nameLength + extra + comment;
    if (flags & 1) throw new ZipError("Архив защищён паролем. Нужен архив без пароля.");
    if (compSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff) throw new ZipError("Архив слишком большой (ZIP64 не поддерживается).");
    totalDeclared += size;
    const entry = {
      name, size, compressedSize: compSize, method, isDir: name.endsWith("/"),
      async read() {
        if (size > L.maxEntryBytes) throw new ZipError(`Файл «${name}» слишком большой.`);
        if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) throw new ZipError(`Файл «${name}» в архиве повреждён.`);
        const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
        if (start + compSize > bytes.length) throw new ZipError(`Файл «${name}» в архиве обрезан.`);
        const raw = bytes.subarray(start, start + compSize);
        if (method === 0) return raw.slice();
        if (method === 8) return inflateRaw(raw, Math.min(L.maxEntryBytes, Math.max(size, 1) * 1 + 1024));
        throw new ZipError(`Файл «${name}» сжат неизвестным способом. Перепакуй архив обычным ZIP.`);
      }
    };
    entries.push(entry);
  }
  if (totalDeclared > L.maxTotalBytes) throw new ZipError("Архив слишком большой после распаковки.");
  return entries;
}
