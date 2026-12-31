import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { walkerAt } from "../docs/assets/js/walker.js";

test("the page shows the same standing pose that the walk starts from", () => {
  const page = readFileSync(new URL("../docs/_includes/walker.html", import.meta.url), "utf8");
  for (const [part, attributes] of Object.entries(walkerAt(0))) {
    const tag = page.match(new RegExp(`<\\w+ data-part="${part}"[^>]*>`))[0];
    for (const [name, value] of Object.entries(attributes)) assert.ok(tag.includes(` ${name}="${value}"`), `${part} ${name}`);
  }
});

test("the walk loops without a jump and always draws valid shapes", () => {
  assert.deepEqual(walkerAt(1), walkerAt(0));
  const numbers = stride => JSON.stringify(walkerAt(stride)).match(/-?\d*\.?\d+/g).map(Number);
  let last = numbers(0);
  for (let i = 1; i <= 240; i++) {
    const next = numbers(i / 240);
    assert.ok(!JSON.stringify(walkerAt(i / 240)).includes("NaN"));
    assert.equal(next.length, last.length);
    next.forEach((n, j) => assert.ok(Math.abs(n - last[j]) < 4, `value ${j} jumps at ${i}/240`));
    last = next;
  }
});
