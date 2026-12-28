import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import {
  coordinates, decodeRoads, loadRoads, placesFrom, samples, searchPlaces, tilesFor
} from "../docs/assets/js/cities-by-roads/roads.js";
import { toSVG } from "../docs/assets/js/cities-by-roads/drawing.js";

test("coordinates accept signed decimals, including zero, and reject out-of-range points", () => {
  assert.deepEqual(coordinates(" 32.755263, -117.134800 "), {
    lat: 32.755263, lon: -117.1348, title: "32.7553, -117.1348"
  });
  assert.equal(coordinates("0 +180").lat, 0);
  assert.throws(() => coordinates("-117, 32"), RangeError);
  assert.throws(() => coordinates("5, 181"), RangeError);
  assert.equal(coordinates("Paris, TX"), null);
});

test("place options distinguish namesakes and ignore duplicates and bad coordinates", () => {
  const city = (country, lon, lat) => ({
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { name: "London", city: "London", country }
  });
  const places = placesFrom({ features: [
    city("UK", -.13, 51.5), city("UK", 0, 51.5), city("Canada", -81.25, 42.98),
    city("Unknown", -200, 0), { geometry: null }, { geometry: { type: "Point" } }
  ] });
  assert.deepEqual(places.map(p => p.label), ["London, UK", "London, Canada"]);
  assert.equal(places[0].lat, 51.5);
  assert.equal(places[0].lon, -.13);
});

test("search encodes a submitted query once and respects cancellation", async t => {
  const query = "Santa Fe & 4th #1";
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).searchParams.get("q"), query);
    assert.equal(options.credentials, "omit");
    options.signal.throwIfAborted();
    return Response.json({ features: [] });
  });
  assert.deepEqual(await searchPlaces(query, controller.signal), []);
  assert.equal(fetch.mock.callCount(), 1);
  controller.abort();
  await assert.rejects(searchPlaces(query, controller.signal), { name: "AbortError" });
});

test("tile requests wrap across the date line and stay within the budget", () => {
  const crossing = tilesFor({ lat: 0, lon: 180, widthMeters: 2000 });
  assert.deepEqual(crossing.map(t => t.x), [8191, 8191, 0, 0]);
  for (const view of samples) {
    const tiles = tilesFor(view);
    assert.ok(tiles.length > 0 && tiles.length <= 25);
    assert.equal(new Set(tiles.map(t => JSON.stringify(t))).size, tiles.length);
  }
  assert.throws(() => tilesFor({ lat: 80, lon: 12, widthMeters: 20000 }), /smaller/);
  assert.throws(() => tilesFor({ lat: 90, lon: 12, widthMeters: 2000 }), RangeError);
});

// Synthetic vector tile with one primary road from (-100, 2048) to (4196, 2048).
const fixture = Buffer.from("Gjp4AgoOdHJhbnNwb3J0YXRpb24ogCAaBWNsYXNzIgkKB3ByaW1hcnkSERICAAAYAiIJCccBgCAKkEMA", "base64");
test("tile decoding clips buffers and unprojects both ends of a crossing road", () => {
  const [way] = decodeRoads(fixture, { z: 1, x: 1, y: 0 });
  assert.equal(way.tags.class, "primary");
  assert.deepEqual(way.geometry.map(point => point.lon), [0, 180]);
  assert.ok(Math.abs(way.geometry[0].lat - 66.51326) < .00001);
  assert.equal(way.geometry[0].lat, way.geometry[1].lat);
});

test("loading uses current tile metadata, bounds concurrency and rejects incomplete maps", async t => {
  let active = 0, peak = 0, fail = false;
  const base = "https://tiles.openfreemap.org/planet";
  t.mock.method(globalThis, "fetch", async url => {
    if (url === base) return Response.json({ tiles: [base + "/version/{z}/{x}/{y}.pbf"] });
    assert.ok(url.startsWith(base + "/version/12/"));
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return fail ? new Response(null, { status: 503 }) : new Response(fixture);
  });
  const drawing = await loadRoads(samples[0]);
  assert.ok(drawing.roadCount > 0);
  assert.equal(peak, 4);
  fail = true;
  await assert.rejects(loadRoads(samples[0]), /503/);
});

test("all example drawings fit the size budget and export scalable, bounded line art", async () => {
  for (const { file, title } of samples) {
    const data = await readFile(new URL("../docs/assets/data/cities-by-roads/" + file + ".json", import.meta.url));
    assert.ok(gzipSync(data).length < 260000);
    const drawing = JSON.parse(data);
    assert.ok(drawing.roadCount > 100);
    const svg = toSVG(drawing, { title });
    assert.ok(svg.length < 450000);
    assert.doesNotMatch(svg, /NaN|Infinity/);
    for (const { paths } of drawing.layers) {
      assert.ok(paths.every(path => path.length >= 4 && path.length % 2 === 0 &&
        path.every(n => Number.isInteger(n) && n >= 0 && n <= 4096)));
    }
  }
});
