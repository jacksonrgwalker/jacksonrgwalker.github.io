// One integer grid for the road geometry at every preview and export size.
// The extra space on the sheet leaves room for the city and data credit.
const grid = 4096;
const page = 4608;
const left = (page - grid) / 2;
const top = 128;
const metersPerDegree = Math.PI * 6371008.8 / 180;
const widths = [2.6, 4, 5.2, 6.4, 8, 10];
const levels = {
  service: 0, track: 0, pedestrian: 0,
  minor: 1, residential: 1, unclassified: 1, living_street: 1, road: 1,
  tertiary_link: 1, secondary_link: 1,
  tertiary: 2, primary_link: 2, trunk_link: 2, motorway_link: 2,
  secondary: 3, primary: 4, trunk: 5, motorway: 5
};

// Intersect each axis's interval along the segment. A road can cross the
// entire print without either of its endpoints lying inside the frame.
export function clipSegment(x1, y1, x2, y2, min, max) {
  const dx = x2 - x1, dy = y2 - y1;
  if (dx === 0 && dy === 0) return null;
  let start = 0, end = 1;
  for (const [origin, d] of [[x1, dx], [y1, dy]]) {
    if (d === 0) {
      if (origin < min || origin > max) return null;
    } else {
      const lo = (min - origin) / d;
      const hi = (max - origin) / d;
      start = Math.max(start, Math.min(lo, hi));
      end = Math.min(end, Math.max(lo, hi));
      if (end <= start) return null;
    }
  }
  return [x1 + start * dx, y1 + start * dy, x1 + end * dx, y1 + end * dy];
}

export function prepareDrawing({ elements }, { lat, lon, widthMeters }) {
  if (!Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lon) ||
      Math.abs(lon) > 180 || !Number.isFinite(widthMeters) || widthMeters <= 0) {
    throw new RangeError("Invalid map center or width");
  }
  // Local equirectangular projection. Keep the requested center even if all
  // roads are on one side of the city (for example along a coastline).
  const north = grid * metersPerDegree / widthMeters;
  const east = north * Math.cos(lat * Math.PI / 180);
  function project(point) {
    if (!Number.isFinite(point?.lat) || Math.abs(point.lat) > 90 ||
        !Number.isFinite(point.lon) || Math.abs(point.lon) > 180) return;
    const delta = (point.lon - lon + 540) % 360 - 180;
    return [grid / 2 + delta * east, grid / 2 + (lat - point.lat) * north];
  }

  // Thin out the ink when looking at a larger area.
  const scale = Math.min(1.5, Math.max(.7, (8000 / widthMeters) ** .36));
  const layers = widths.map(width => ({ width: Number((width * scale).toFixed(3)), paths: [] }));
  const seen = new Set();
  let roadCount = 0;
  for (const way of elements) {
    if (way?.type !== "way" || !Array.isArray(way.geometry) || way.tags?.area === "yes") continue;
    let kind = way.tags?.highway ?? way.tags?.class;
    if (kind === "path" && way.tags.subclass === "pedestrian") kind = "pedestrian";
    if (!Object.hasOwn(levels, kind)) continue;
    const level = way.tags.ramp ? Math.min(2, levels[kind]) : levels[kind];
    let previous, path, visible = false;
    for (const point of way.geometry) {
      const current = project(point);
      // Ignore gaps in clipped OSM geometry and never bridge the far side
      // of the world when the line crosses the projection's meridian seam.
      const segment = previous && current && Math.abs(previous[0] - current[0]) <= 180 * east &&
        clipSegment(previous[0], previous[1], current[0], current[1], 0, grid);
      previous = current;
      if (!segment) {
        path = null;
        continue;
      }
      const [x, y, u, v] = segment.map(Math.round);
      // Adjacent tiles may contain the same edge, even in reverse. Both
      // quantized endpoints fit together in one exact JavaScript integer.
      const p = x * (grid + 1) + y;
      const q = u * (grid + 1) + v;
      if (p === q) continue;
      const key = Math.min(p, q) * (grid + 1) ** 2 + Math.max(p, q);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!path || path.at(-2) !== x || path.at(-1) !== y) {
        path = [x, y];
        layers[level].paths.push(path);
      }
      path.push(u, v);
      visible = true;
    }
    if (visible) roadCount++;
  }
  return { layers: layers.filter(layer => layer.paths.length), roadCount };
}

const copyright = "openstreetmap.org/copyright";
const font = "Arial, sans-serif";
const titleWidth = 2960;

function style({ size = 1200, title = "", ink = "#191916", paper = "#fdfcf8", weight = 1,
                 credit = "© OpenStreetMap contributors" } = {}) {
  if (![ink, paper].every(color => /^#[0-9a-f]{6}$/i.test(color)) ||
      !Number.isInteger(size) || size < 1 || size > 4096 || !Number.isFinite(weight) || weight <= 0) {
    throw new RangeError("Invalid drawing style or size");
  }
  // Reserve a full em per character for wide scripts. Bound the painted
  // text too, in case the viewer substitutes an unusually wide font.
  const letters = Array.from(title.normalize().replace(/[\s\x00-\x1f]+/g, " ").trim());
  const name = letters.length > 48 ? letters.slice(0, 47).join("") + "…" : letters.join("");
  const titleSize = Math.min(184, Math.floor(titleWidth / Math.max(1, Math.min(48, letters.length))));
  const titleY = 4416 + Math.round(.35 * titleSize);
  const lines = [...credit.split(/ · (?=© OpenStreetMap)/), copyright];
  const credits = lines.map((text, i) => ({ text, y: 4432 + (i - (lines.length - 1) / 2) * 68 }));
  return { size, name, titleSize, titleY, ink, paper, weight, credits };
}

export function renderCanvas(canvas, drawing, options) {
  const { size, name, titleSize, titleY, ink, paper, weight, credits } = style(options);
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.scale(size / page, size / page);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, page, page);
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const { width, paths } of drawing.layers) {
    ctx.lineWidth = width * weight;
    ctx.beginPath();
    for (const path of paths) {
      ctx.moveTo(left + path[0], top + path[1]);
      for (let i = 2; i < path.length; i += 2) ctx.lineTo(left + path[i], top + path[i + 1]);
    }
    ctx.stroke();
  }
  ctx.font = `bold ${titleSize}px ${font}`;
  ctx.textAlign = "left";
  ctx.fillText(name, left, titleY, titleWidth);
  ctx.font = `54px ${font}`;
  ctx.textAlign = "right";
  for (const { text, y } of credits) ctx.fillText(text, left + grid, y);
  return canvas;
}

// Relative deltas and implicit repetitions keep even winding streets compact.
function encode(path) {
  let data = `M${path[0]} ${path[1]}l`;
  for (let i = 2; i < path.length; i += 2) {
    const dx = path[i] - path[i - 2];
    const dy = path[i + 1] - path[i - 1];
    data += (i === 2 || dx < 0 ? "" : " ") + dx + (dy < 0 ? "" : " ") + dy;
  }
  return data;
}

function escapeText(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function toSVG(drawing, options) {
  const { size, name, titleSize, titleY, ink, paper, weight, credits } = style(options);
  const streets = drawing.layers.map(({ width, paths }) =>
    `<path stroke-width="${(width * weight).toFixed(2)}" d="${paths.map(encode).join("")}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${page} ${page}">
<title>${escapeText(name || "Cities by Roads")}</title>
<desc>Map data © OpenStreetMap contributors, ODbL. https://www.${copyright}</desc>
<rect width="100%" height="100%" fill="${paper}"/>
<g transform="translate(${left} ${top})" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">
${streets.join("\n")}
</g>
<g font-family="${font}" fill="${ink}">
<clipPath id="city-title"><rect x="${left}" y="${top + grid}" width="${titleWidth}" height="${page - top - grid}"/></clipPath>
<text x="${left}" y="${titleY}" font-weight="bold" font-size="${titleSize}" clip-path="url(#city-title)">${escapeText(name)}</text>
<g font-size="54" text-anchor="end">
${credits.map(({ text, y }) => `<text x="${left + grid}" y="${y}">${escapeText(text)}</text>`).join("\n")}
</g>
</g>
</svg>`;
}
