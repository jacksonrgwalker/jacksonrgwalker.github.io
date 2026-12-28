import test from "node:test";
import assert from "node:assert/strict";
import { clipSegment, prepareDrawing, renderCanvas, toSVG } from "../docs/assets/js/cities-by-roads/drawing.js";

// A tenth of a degree at the equator, approximately 11.12 km.
const frame = { lat: 0, lon: 0, widthMeters: 6371008.8 * Math.PI / 1800 };
function way(geometry, tags = { highway: "residential" }) {
  return { type: "way", tags, geometry };
}
function point(lon, lat = 0) {
  return { lat, lon };
}
const across = [point(-.1), point(.1)];

test("tile clipping handles fractional intersections, edges, and tangencies", () => {
  assert.deepEqual(clipSegment(-2, 0, 6, 3, 0, 4), [0, .75, 4, 2.25]);
  assert.deepEqual(clipSegment(1, 8, 1, -4, 1, 4), [1, 4, 1, 1]);
  assert.deepEqual(clipSegment(8, 1, -4, 1, 0, 4), [4, 1, 0, 1]);
  assert.equal(clipSegment(-2, 2, 2, -2, 0, 4), null);
  assert.equal(clipSegment(5, -1, 5, 6, 0, 4), null);
  assert.equal(clipSegment(1, 1, 1, 1, 0, 4), null);
});

test("north points up and longitude distances scale with latitude", () => {
  const drawing = prepareDrawing({ elements: [
    way([point(10, 60), point(10.05, 60.025)])
  ] }, { ...frame, lat: 60, lon: 10 });
  assert.deepEqual(drawing.layers[0].paths, [[2048, 2048, 3072, 1024]]);
  assert.throws(() => prepareDrawing({ elements: [] }, { ...frame, widthMeters: 0 }), RangeError);
});

test("an antimeridian crossing stays local and cannot streak across a distant city", () => {
  const data = { elements: [way([point(179.975), point(-179.975)])] };
  assert.equal(prepareDrawing(data, frame).roadCount, 0);
  const drawing = prepareDrawing(data, { ...frame, lon: 180 });
  assert.deepEqual(drawing.layers[0].paths, [[1024, 2048, 3072, 2048]]);
});

test("roads leaving the frame, missing nodes and invalid nodes break the line", () => {
  const drawing = prepareDrawing({ elements: [way([
    point(0, .025), point(.1, .025), point(.1, -.025), point(0, -.025),
    null, point(-.025), point(0), { lat: NaN, lon: 0 }, point(.025), point(.025, -.025)
  ])] }, frame);
  assert.equal(drawing.roadCount, 1);
  assert.deepEqual(drawing.layers[0].paths, [
    [2048, 1024, 4096, 1024], [4096, 3072, 2048, 3072],
    [1024, 2048, 2048, 2048], [3072, 2048, 3072, 3072]
  ]);
});

test("adjacent tiles can repeat a street backwards or split one ID into multiple parts", () => {
  const drawing = prepareDrawing({ elements: [
    { ...way(across), id: 1 },
    { ...way(across.toReversed()), id: 1 },
    { ...way([point(0), point(0), point(0, .025)]), id: 1 }
  ] }, frame);
  assert.equal(drawing.roadCount, 2);
  assert.deepEqual(drawing.layers[0].paths, [[0, 2048, 4096, 2048], [2048, 2048, 2048, 1024]]);
});

test("driving roads and pedestrian streets have distinct weights and exclude unrelated ways", () => {
  const drawing = prepareDrawing({ elements: [
    way(across, { highway: "motorway" }),
    way([point(.01), point(.02)], { class: "minor" }),
    way([point(.02), point(.03)], { class: "path", subclass: "pedestrian" }),
    way([point(.03), point(.04)], { class: "motorway", ramp: 1 }),
    way(across, { class: "rail" }), way(across, { highway: "footway" }),
    way(across, { highway: "pedestrian", area: "yes" }), way(across, {}), null
  ] }, frame);
  assert.equal(drawing.roadCount, 4);
  assert.equal(drawing.layers.length, 4);
  const widths = drawing.layers.map(layer => layer.width);
  assert.deepEqual(widths, widths.toSorted((a, b) => a - b));
});

test("SVG preserves the printable credit and protects user-entered names", () => {
  const drawing = prepareDrawing({ elements: [way(across)] }, frame);
  const options = {
    size: 2000, title: "A & B </text><script>", ink: "#123456", paper: "#fafafa",
    credit: "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors"
  };
  const svg = toSVG(drawing, options);
  assert.equal(toSVG(JSON.parse(JSON.stringify(drawing)), options), svg);
  assert.match(svg, /width="2000" height="2000"/);
  assert.match(svg, /stroke="#123456"/);
  assert.match(svg, /M0 2048l4096 0/);
  assert.match(svg, /A &amp; B &lt;\/text&gt;&lt;script&gt;/);
  assert.match(svg, /OpenFreeMap · © OpenMapTiles/);
  assert.match(svg, /© OpenStreetMap contributors/);
  assert.match(svg, /openstreetmap.org\/copyright/);
  assert.doesNotMatch(svg, /<script|<image|data:|NaN|Infinity/);
  assert.throws(() => toSVG(drawing, { ink: "url(https://example.com)" }), RangeError);
  assert.throws(() => toSVG(drawing, { size: 100000 }), RangeError);
});

test("long multilingual titles fit in the left margin without covering the map credit", () => {
  const title = "広島市العربية🌍".repeat(12);
  const svg = toSVG({ layers: [] }, { title });
  const [, size, name] = svg.match(/font-weight="bold" font-size="(\d+)" clip-path="url\(#city-title\)">([^<]*)</);
  assert.equal(Array.from(name).length, 48);
  assert.ok(name.endsWith("…"));
  assert.ok(Number(size) * Array.from(name).length <= 2960);
  assert.match(svg, /<clipPath id="city-title"><rect x="256" y="4224" width="2960"/);
});

test("Canvas exports the same square, paths and credits at either resolution", () => {
  const drawing = prepareDrawing({ elements: [way(across)] }, frame);
  const calls = [];
  const ctx = {};
  for (const method of ["scale", "fillRect", "beginPath", "moveTo", "lineTo", "stroke", "fillText"]) {
    ctx[method] = (...args) => calls.push([method, ...args]);
  }
  const canvas = { getContext: () => ctx };
  for (const size of [1200, 2400]) {
    calls.length = 0;
    renderCanvas(canvas, drawing, { size, title: "San Diego", weight: 1.5 });
    assert.equal(canvas.width, size);
    assert.equal(canvas.height, size);
    assert.deepEqual(calls[0], ["scale", size / 4608, size / 4608]);
    assert.deepEqual(calls.slice(3, 5), [["moveTo", 256, 2176], ["lineTo", 4352, 2176]]);
    assert.equal(ctx.lineWidth, 1.5 * drawing.layers[0].width);
    assert.equal(calls.at(-3).at(-1), 2960);
    assert.deepEqual(calls.slice(-3).map(call => call[1]),
      ["San Diego", "© OpenStreetMap contributors", "openstreetmap.org/copyright"]);
  }
});
