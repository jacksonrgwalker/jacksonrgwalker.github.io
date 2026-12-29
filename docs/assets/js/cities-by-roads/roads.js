import { streets } from "./mvt.min.js";
import { clipSegment, prepareDrawing } from "./drawing.js";

export const samples = [
  { title: "San Diego", lat: 32.755263, lon: -117.134800, widthMeters: 20000, file: "san-diego" },
  { title: "Paris", lat: 48.8584, lon: 2.332, widthMeters: 10000, file: "paris" },
  { title: "New York", lat: 40.733, lon: -73.992, widthMeters: 10000, file: "new-york" }
];

const rad = Math.PI / 180;
const maxLat = 85.05112878;
const metersPerDegree = rad * 6371008.8;

// At zoom 11 OpenMapTiles starts omitting residential streets. At the
// other end, avoid loading building-level detail for a city-wide drawing.
export function tilesFor({ lat, lon, widthMeters }) {
  const dy = widthMeters / (2 * metersPerDegree);
  if (!Number.isFinite(lat) || Math.abs(lat) + dy > maxLat ||
      !Number.isFinite(lon) || Math.abs(lon) > 180 || !(dy > 0)) {
    throw new RangeError("Choose a center between 85° south and 85° north, and a longitude from −180 to 180.");
  }
  const dx = dy / Math.cos(lat * rad);
  for (let z = widthMeters <= 5000 ? 13 : 12; z >= 12; z--) {
    const n = 2 ** z;
    const x = lng => Math.floor(n * (lng + 180) / 360);
    const y = phi => Math.floor(n * (1 - Math.asinh(Math.tan(phi * rad)) / Math.PI) / 2);
    const west = x(lon - dx), east = x(lon + dx);
    const north = y(lat + dy), south = y(lat - dy);
    if ((east - west + 1) * (south - north + 1) > (z === 13 ? 12 : 25)) continue;
    const tiles = [];
    for (let i = west; i <= east; i++) {
      for (let j = north; j <= south; j++) tiles.push({ x: (i + n) % n, y: j, z });
    }
    return tiles;
  }
  throw new RangeError("That view is too wide at this latitude. Try a smaller map width.");
}

// MVT lines extend past their tile boundaries. Trim those buffers before
// unprojecting so roads are not drawn twice at tile seams.
export function decodeRoads(bytes, { x, y, z }) {
  const layer = streets(bytes);
  if (!layer) return [];
  const n = 2 ** z;
  const elements = [];
  for (let i = 0; i < layer.length; i++) {
    const feature = layer.feature(i);
    const tags = feature.properties;
    if (feature.type !== 2 || tags.subclass === "rail" || tags.class === "service" && tags.service === "parking_aisle") continue;
    const size = feature.extent;
    const point = (u, v) => ({
      lon: (x + u / size) / n * 360 - 180,
      lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + v / size) / n))) / rad
    });
    for (const line of feature.loadGeometry()) {
      let geometry, endX, endY;
      for (let j = 1; j < line.length; j++) {
        const a = line[j - 1], b = line[j];
        const segment = clipSegment(a.x, a.y, b.x, b.y, 0, size);
        if (!segment) continue;
        const [u, v, r, s] = segment;
        if (endX !== u || endY !== v) {
          geometry = [point(u, v)];
          elements.push({ type: "way", tags, geometry });
        }
        geometry.push(point(r, s));
        endX = r;
        endY = s;
      }
    }
  }
  return elements;
}

async function request(url, signal) {
  const response = await fetch(url, { signal, credentials: "omit" });
  if (!response.ok) throw new Error("Map service returned " + response.status);
  return response;
}

// The published tile version rotates. Resolve the current template instead
// of hardcoding a dated URL. Only use tiles from the advertised origin.
let template;
export async function loadRoads(view, signal) {
  const tiles = tilesFor(view);
  if (!template) {
    const metadata = await (await request("https://tiles.openfreemap.org/planet", signal)).json();
    const url = metadata.tiles[0];
    if (!url.startsWith("https://tiles.openfreemap.org/") || !url.includes("{z}/{x}/{y}")) {
      throw new Error("Unexpected tile source");
    }
    template = url;
  }
  const results = [];
  let cursor = 0;
  async function next() {
    while (cursor < tiles.length) {
      const index = cursor++;
      const tile = tiles[index];
      const url = template.replace("{z}/{x}/{y}", [tile.z, tile.x, tile.y].join("/"));
      const response = await request(url, signal);
      const bytes = new Uint8Array(await response.arrayBuffer());
      results[index] = bytes.length ? decodeRoads(bytes, tile) : [];
    }
  }
  // Limit network and memory usage, and never export a partial map on error.
  await Promise.all(Array.from({ length: Math.min(4, tiles.length) }, next));
  return prepareDrawing({ elements: results.flat() }, view);
}

export function coordinates(text) {
  const match = text.trim().match(/^([+-]?\d+(?:\.\d+)?)\s*(?:,|\s)\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]), lon = Number(match[2]);
  if (Math.abs(lat) > 85 || Math.abs(lon) > 180) {
    throw new RangeError("Enter latitude first (−85 to 85), then longitude (−180 to 180).");
  }
  return { lat, lon, title: lat.toFixed(4) + ", " + lon.toFixed(4) };
}

export function placesFrom({ features }) {
  const places = new Map();
  for (const { geometry, properties: p } of features) {
    if (!p || geometry?.type !== "Point" || !Array.isArray(geometry.coordinates)) continue;
    const [lon, lat] = geometry.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;
    const address = [p.housenumber, p.street].filter(Boolean).join(" ");
    const title = p.name || address || p.city;
    if (!title) continue;
    const label = [...new Set([title, p.city, p.state, p.country].filter(Boolean))].join(", ");
    if (!places.has(label)) places.set(label, { lat, lon, title, label });
  }
  return [...places.values()];
}

export async function searchPlaces(query, signal) {
  const params = new URLSearchParams({ q: query, limit: 6, lang: "en" });
  const response = await request("https://photon.komoot.io/api/?" + params, signal);
  return placesFrom(await response.json());
}
