// Tables and charts on pages. Pure functions (no DOM), so the AI import and tests can use them too.
//   table: item.rows = [["Предмет", "Цена"], ["Шляпа", "300"]], item.header = first row is a header
//   chart: item.chart = "bar" | "hbar" | "pie" | "donut" | "line", item.data = [{ label, value }]

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const CHART_TYPES = [["bar", "Столбики"], ["hbar", "Полоски"], ["pie", "Круг"], ["donut", "Бублик"], ["line", "Линия"]];
const EXTRA_COLORS = ["#5ff2ff", "#3ddc84", "#ff9f1c", "#ff4f6d", "#9b7bff", "#ffd23f"];

// "Шляпа | 300" lines <-> rows
export function tableFromText(text) {
  return String(text || "").split("\n").map(line => line.trim()).filter(Boolean)
    .map(line => line.split("|").map(cell => cell.trim()))
    .slice(0, 30).map(row => row.slice(0, 8));
}
export const tableToText = rows => (rows || []).map(row => row.join(" | ")).join("\n");

// Numbers like "1 200", "12,5", "40%" are read; anything else counts as 0.
export function toNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const n = parseFloat(String(value ?? "").replace(/\s+/g, "").replace(",", ".").replace(/[^\d.+-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
// "Шляпы: 12" lines <-> data
export function chartFromText(text) {
  return String(text || "").split("\n").map(line => line.trim()).filter(Boolean).slice(0, 20).map(line => {
    const i = line.lastIndexOf(":");
    return i > 0 ? { label: line.slice(0, i).trim(), value: toNumber(line.slice(i + 1)) } : { label: line, value: 0 };
  });
}
export const chartToText = data => (data || []).map(d => `${d.label}: ${d.value}`).join("\n");

const fmt = (v, unit) => {
  const n = Math.round(v * 100) / 100;
  return n.toLocaleString("ru-RU").replace(/ /g, " ") + (unit ? (unit === "%" ? "%" : " " + unit) : "");
};

export function chartColors(theme) {
  const c = theme.colors;
  return [c.primary, c.accent, c.secondary, ...EXTRA_COLORS];
}

// colors: { text, muted, surface, primary, accent, secondary, head, headText, cell } already resolved.
export function tableHtml(item, colors, font) {
  const rows = (item.rows || []).filter(r => r.length);
  if (!rows.length) return `<div style="color:${colors.muted};font-size:${item.size}px">Пустая таблица</div>`;
  const cols = Math.max(...rows.map(r => r.length));
  const pad = Math.round(item.size * 0.45);
  const cell = (text, head, i, j) => {
    const bg = head ? colors.head : item.stripe && i % 2 === 0 ? colors.cellAlt : colors.cell;
    const align = j === 0 ? "left" : item.align || "left";
    return `<${head ? "th" : "td"} style="background:${bg};color:${head ? colors.headText : colors.text};padding:${pad}px ${Math.round(pad * 1.3)}px;text-align:${align};font-weight:${head ? 800 : 500};border-bottom:${head ? 0 : 1}px solid ${colors.line}">${esc(text)}</${head ? "th" : "td"}>`;
  };
  const body = rows.map((row, i) => {
    const head = item.header && i === 0;
    const cells = Array.from({ length: cols }, (_, j) => cell(row[j] ?? "", head, i, j)).join("");
    return `<tr>${cells}</tr>`;
  }).join("");
  return `<table class="pc-table-grid" style="font-family:'${font}';font-size:${item.size}px;border-radius:${item.radius ?? 20}px">${body}</table>`;
}

// Inline SVG in the element's own pixels.
export function chartSvg(item, colors, palette, font) {
  const W = Math.max(40, item.w), H = Math.max(40, item.h);
  const data = (item.data || []).filter(d => d && d.label !== undefined).map(d => ({ label: String(d.label), value: Math.max(0, toNumber(d.value)) }));
  const size = item.size || 26, unit = item.unit || "";
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;font-family:'${font}'">`;
  if (!data.length) return `${open}<text x="${W / 2}" y="${H / 2}" fill="${colors.muted}" font-size="${size}" text-anchor="middle">Нет данных</text></svg>`;
  const color = i => palette[i % palette.length];
  const max = Math.max(...data.map(d => d.value), 0) || 1;
  const out = [open];
  const text = (x, y, s, fill, anchor, body, weight = 600) => `<text x="${x}" y="${y}" fill="${fill}" font-size="${s}" font-weight="${weight}" text-anchor="${anchor}">${esc(body)}</text>`;
  const kind = item.chart || "bar";
  if (kind === "pie" || kind === "donut") {
    const total = data.reduce((a, d) => a + d.value, 0) || 1;
    const legendW = W > H * 1.3 ? Math.min(W * 0.48, W - H) : 0;
    const legendRows = legendW ? 0 : Math.ceil(data.length / 2);
    const legendH = legendRows * size * 1.6;
    const r = Math.max(10, Math.min((W - legendW) / 2, (H - legendH) / 2) - 8);
    const cx = legendW ? r + 8 : W / 2, cy = legendW ? H / 2 : r + 8;
    let a = -Math.PI / 2;
    data.forEach((d, i) => {
      const part = d.value / total;
      if (part <= 0) return;
      if (part >= 0.9999) { out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color(i)}"/>`); return; }
      const b = a + part * Math.PI * 2;
      const x1 = cx + r * Math.cos(a), y1 = cy + r * Math.sin(a), x2 = cx + r * Math.cos(b), y2 = cy + r * Math.sin(b);
      out.push(`<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${part > 0.5 ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${color(i)}" stroke="${colors.bg}" stroke-width="3"/>`);
      a = b;
    });
    if (kind === "donut") out.push(`<circle cx="${cx}" cy="${cy}" r="${(r * 0.55).toFixed(1)}" fill="${colors.bg}"/>`);
    const label = d => `${d.label} — ${item.showValues === false ? Math.round(d.value / total * 100) + "%" : fmt(d.value, unit)}`;
    data.forEach((d, i) => {
      const lx = legendW ? W - legendW + 10 : (i % 2) * W / 2 + 10;
      const ly = legendW ? H / 2 - data.length * size * 0.8 + i * size * 1.6 + size : cy + r + 16 + Math.floor(i / 2) * size * 1.6 + size;
      out.push(`<rect x="${lx}" y="${ly - size * 0.8}" width="${size * 0.8}" height="${size * 0.8}" rx="${size * 0.2}" fill="${color(i)}"/>`, text(lx + size * 1.2, ly, size, colors.text, "start", label(d)));
    });
  } else if (kind === "hbar") {
    const labelW = Math.min(W * 0.38, Math.max(...data.map(d => d.label.length)) * size * 0.56 + 10);
    const valueW = item.showValues === false ? 0 : size * 4;
    const rowH = H / data.length, barH = Math.max(6, rowH * 0.62);
    data.forEach((d, i) => {
      const y = i * rowH + (rowH - barH) / 2, w = Math.max(2, (W - labelW - valueW - 10) * d.value / max);
      out.push(text(labelW - 12, y + barH / 2 + size * 0.35, size, colors.text, "end", d.label),
        `<rect x="${labelW}" y="${y}" width="${w}" height="${barH}" rx="${Math.min(barH / 2, 14)}" fill="${color(i)}"/>`);
      if (valueW) out.push(text(labelW + w + 10, y + barH / 2 + size * 0.35, size, colors.text, "start", fmt(d.value, unit), 800));
    });
  } else {
    const top = item.showValues === false ? 10 : size * 1.6, bottom = size * 2;
    const plotH = Math.max(10, H - top - bottom), slot = W / data.length;
    out.push(`<line x1="0" y1="${top + plotH}" x2="${W}" y2="${top + plotH}" stroke="${colors.line}" stroke-width="2"/>`);
    const pts = data.map((d, i) => ({ x: slot * i + slot / 2, y: top + plotH - plotH * d.value / max, d, i }));
    if (kind === "line") {
      out.push(`<polyline points="${pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}" fill="none" stroke="${palette[0]}" stroke-width="${Math.max(3, size / 6)}" stroke-linejoin="round" stroke-linecap="round"/>`);
      pts.forEach(p => out.push(`<circle cx="${p.x}" cy="${p.y}" r="${Math.max(5, size / 3)}" fill="${palette[1] || palette[0]}"/>`));
    } else {
      const bw = Math.max(4, slot * 0.62);
      pts.forEach(p => out.push(`<rect x="${p.x - bw / 2}" y="${p.y}" width="${bw}" height="${top + plotH - p.y}" rx="${Math.min(bw / 4, 14)}" fill="${color(p.i)}"/>`));
    }
    pts.forEach(p => {
      if (item.showValues !== false) out.push(text(p.x, p.y - size * 0.45, size, colors.text, "middle", fmt(p.d.value, unit), 800));
      out.push(text(p.x, top + plotH + size * 1.35, size * 0.9, colors.muted, "middle", p.d.label));
    });
  }
  out.push("</svg>");
  return out.join("");
}
