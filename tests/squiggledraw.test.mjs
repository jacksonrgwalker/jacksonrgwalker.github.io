import test from "node:test";
import assert from "node:assert/strict";
import { createDrawing, toSVG } from "../docs/assets/js/squiggledraw/drawing.js";

function gray(width, height, value) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const shade = typeof value === "function" ? value(i) : value;
    data.set([shade, shade, shade, 255], i * 4);
  }
  return { width, height, data };
}

test("flat white and transparent photos produce straight pen strokes", () => {
  const clear = gray(1, 1, 0);
  clear.data[3] = 0;
  const white = createDrawing(gray(1, 1, 255), { lines: 2 });
  assert.deepEqual(white.paths, ["M36 171H306H576", "M36 441H306H576"]);
  assert.deepEqual(createDrawing(clear, { lines: 2 }), white);
});

test("odd half-wave counts alternate across pixel boundaries and land on the baseline", () => {
  const { paths } = createDrawing(gray(2, 1, 0), { lines: 1, frequency: 3, amplitude: 30 });
  const curves = paths[0].split("C").slice(1).map(c => c.split(" ").map(Number));
  assert.equal(curves.length, 6);
  for (const [index, [, y1, , y2, x, y]] of curves.entries()) {
    assert.equal(y1, y2);
    assert.equal(y, 216);
    assert.equal(x, 36 + (index + 1) * 120);
    // At the midpoint of a cubic the displacement is 3/4 of the control offset.
    assert.equal(.75 * (y1 - y), index % 2 ? -108 : 108);
  }
});

test("Rec. 709 luminance makes saturated blue darker than red and green", () => {
  function count(color) {
    const data = new Uint8ClampedArray([...color, 255]);
    const { paths } = createDrawing({ width: 1, height: 1, data }, { lines: 1, frequency: 8 });
    return paths[0].split("C").length - 1;
  }
  assert.equal(count([0, 255, 0]), 2);
  assert.equal(count([255, 0, 0]), 6);
  assert.equal(count([0, 0, 255]), 7);
});

test("contrast is stretched before averaging blocks and can be turned off", () => {
  const image = gray(4, 4, i => [60, 60, 60, 160][i % 4]);
  const drawing = createDrawing(image, { lines: 2 });
  // The two blocks average to black and mid-gray (5 + 2 half-waves).
  assert.equal(drawing.paths[0].match(/C/g).length, 7);
  assert.notDeepEqual(drawing, createDrawing(image, { lines: 2, contrast: 0 }));
});

test("the sheet accommodates portrait, landscape, tiny and panoramic sources", () => {
  for (const [width, height] of [[3, 4], [4, 3], [13, 12], [1, 1], [1, 400], [400, 1]]) {
    const drawing = createDrawing(gray(width, height, 127), { lines: 22 });
    assert.equal(drawing.paths.length, 22);
    assert.ok(Math.max(drawing.width, drawing.height) <= 792);
    assert.ok(Math.min(drawing.width, drawing.height) <= 612);
    assert.ok(Math.abs((drawing.width - 72) * height - (drawing.height - 72) * width) < .01 * Math.max(width, height));
    for (const path of drawing.paths) {
      assert.match(path, /^M36 [\d.]+[CH\d. ]+$/);
    }
  }
});

test("SVG contains one open path per line, the selected ink and a physical pen width", () => {
  const image = gray(3, 4, 2);
  const drawing = createDrawing(image, { stroke: .2, lines: 40 });
  const svg = toSVG(drawing, "#2346b4");
  assert.match(svg, /width="612pt" height="792pt" viewBox="0 0 612 792"/);
  assert.match(svg, /fill="none" stroke="#2346b4" stroke-width="0.5669"/);
  assert.equal((svg.match(/<path d="M/g) || []).length, 40);
  assert.doesNotMatch(svg, /<image|<script|href=|NaN|Infinity|[zZ]"/);
});
