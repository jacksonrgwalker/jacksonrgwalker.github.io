import test from "node:test";
import assert from "node:assert/strict";
import {
  compare, defaults, hour, shoppers, snapshot, summarize, typical, withVisitor
} from "../docs/assets/js/which-line-is-faster/simulation.js";

function person(id, arrival, service, choice = 0, mistake = .5) {
  return { id, arrival, service, choice, mistake };
}

test("changing the layout or cashier count preserves the same shoppers and baskets", () => {
  const people = shoppers(defaults, 2077);
  assert.deepEqual(people, shoppers({ ...defaults, cashiers: 1, random: 1 }, 2077));
  assert.notDeepEqual(people, shoppers(defaults, 2080));
  assert.ok(people.length > 1);
  for (const [i,v] of people.entries()) {
    assert.ok(v.arrival > (people[i-1]?.arrival ?? 0) && v.arrival < hour);
    assert.ok(Number.isFinite(v.service) && v.service > 0);
  }
  const other = shoppers({ ...defaults, variation: 0 }, 2077);
  assert.ok(other.every((v, i) => v.arrival === people[i].arrival && v.service === 180));
});

test("a free register wins even if another register has nobody waiting behind its customer", () => {
  const people = [person(0, 0, 20), person(1, 1, 5), person(2, 6, 6)];
  for (const random of [0, .2, 1]) {
    const { shared, separate } = compare(people, { cashiers: 2, random });
    for (const visits of [shared, separate]) {
      assert.deepEqual(visits.map(v => v.lane), [0, 1, 1]);
      assert.deepEqual(visits.map(v => v.wait), [0, 0, 0]);
    }
  }
});

test("a slow basket can hold up a short line while a shared queue keeps moving", () => {
  const people = [person(0,0,10), person(1,0,3), person(2,1,1), person(3,2,2)];
  const { shared, separate } = compare(people, { cashiers: 2 });
  assert.deepEqual(shared.map(v => v.start), [0,0,3,4]);
  assert.deepEqual(separate.map(v => v.start), [0,0,10,3]);
  assert.deepEqual(shared.map(v => v.wait), [0,0,2,2]);
  assert.deepEqual(separate.map(v => v.wait), [0,0,9,1]);
  assert.equal(summarize(shared).mean, 1);
  assert.equal(summarize(separate).mean, 2.5);
});

test("ties are randomized and the optional random choice only applies to occupied lanes", () => {
  const people = [person(0,0,20), person(1,1,20), person(2,2,20,.9), person(3,3,20,.9,.1)];
  const run = random => compare(people, { cashiers: 2, random });
  assert.deepEqual(run(0).separate.map(v => v.lane), [0,1,1,0]);
  assert.deepEqual(run(.2).separate.map(v => v.lane), [0,1,1,1]);
  assert.deepEqual(run(1).shared, run(0).shared);
});

test("one cashier gives identical results even during an overloaded rush", () => {
  const settings = { ...defaults, cashiers: 1, minutes: 6, rate: 110, random: 1 };
  const { shared, separate } = compare(shoppers(settings, 123), settings);
  assert.deepEqual(shared, separate);
  assert.ok(shared.at(-1).start > hour);
  assert.ok(snapshot(shared, hour).waiting.length > 0);
  assert.deepEqual(snapshot(shared, shared.at(-1).end), { serving: [], waiting: [] });
});

test("snapshot moves shoppers at exact event boundaries and counts waits beyond 1 pm", () => {
  const { shared } = compare([person(0,3590,40), person(1,3599,10)], { cashiers: 1 });
  assert.deepEqual(snapshot(shared, 3589), { serving: [], waiting: [] });
  assert.deepEqual(snapshot(shared, 3599), { serving: [shared[0]], waiting: [shared[1]] });
  assert.deepEqual(snapshot(shared, 3630), { serving: [shared[1]], waiting: [] });
  assert.equal(summarize(shared).mean, 15.5);
});

test("joining inserts an average basket and keeps later arrivals and service times intact", () => {
  const people = [person(0,0,45), person(1,30,20), person(2,40,15)];
  const withMe = withVisitor(people, 30, 2, 2077);
  assert.equal(people.length, 3);
  assert.deepEqual(withMe.map(v => v.id), [0,1,"you",2]);
  assert.equal(withMe[2].service, 120);
  const { shared, separate } = compare(withMe, { cashiers: 1 });
  assert.deepEqual(shared, separate);
  assert.equal(shared[2].wait, 35);
  assert.equal(shared[3].start, 185);
});

test("both layouts conserve shoppers and never double-book a register", () => {
  for (const cashiers of [1,2,3,4,5]) {
    const settings = { ...defaults, cashiers, variation: 1, random: .2 };
    const people = shoppers(settings, cashiers);
    const pair = compare(people, settings);
    for (const visits of Object.values(pair)) {
      const free = Array(cashiers).fill(0);
      assert.equal(visits.length, people.length);
      for (const [i,v] of visits.entries()) {
        assert.equal(v.id, i);
        assert.equal(v.service, people[i].service);
        assert.equal(v.start, Math.max(v.arrival, free[v.lane]));
        assert.equal(v.end, v.start + v.service);
        assert.equal(v.wait, v.start - v.arrival);
        if (visits === pair.shared) assert.equal(v.start, Math.max(v.arrival, Math.min(...free)));
        free[v.lane] = v.end;
      }
    }
  }
});

test("zero waits, nearest-rank percentiles and empty stores", () => {
  const waits = [99,0,2,3,4,5,6,7,8,0];
  assert.deepEqual(summarize(waits.map(wait => ({ wait }))), { mean: 13.4, p90: 8, immediate: .2 });
  assert.equal(summarize([]), null);
  assert.throws(() => shoppers({ ...defaults, rate: 0 }, 5), RangeError);
  assert.throws(() => compare([], { cashiers: 0 }), RangeError);
});

test("the aggregate pools individual shoppers across paired, reproducible rushes", () => {
  const combined = { shared: [], separate: [] };
  for (const seed of [0x9e3779b1, 0x3c6ef362]) {
    const pair = compare(shoppers(defaults, seed), defaults);
    combined.shared.push(...pair.shared);
    combined.separate.push(...pair.separate);
  }
  assert.deepEqual(typical(defaults, 2), {
    count: combined.shared.length, shared: summarize(combined.shared), separate: summarize(combined.separate)
  });
  const one = typical({ ...defaults, cashiers: 1 });
  assert.deepEqual(one.shared, one.separate);
});
