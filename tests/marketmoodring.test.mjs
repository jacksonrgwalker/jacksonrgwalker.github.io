import test from "node:test";
import assert from "node:assert/strict";
import { priceIndex, simulate } from "../docs/assets/js/marketmoodring/simulation.js";
import { hiddenMarkov } from "../docs/assets/js/marketmoodring/markov.js";
import { wasserstein } from "../docs/assets/js/marketmoodring/wasserstein.js";

const settings = { commonMean: 0.8, commonVol: 3, rareMean: -0.5, rareVol: 8 };

test("old NumPy seeds reproduce the last 500 days, rebased to 100", () => {
  // (seed, visible rare days, final return, final price) from the Python simulation.
  for (const [seed, count, last, end] of [
    [0, 56, 0.0105853052714036, 1479.9329398536531],
    [42, 29, 0.004388565081392053, 8158.693897507684],
    [144, 96, 0.02862338543159689, 310.9336484943919],
    [2024, 0, 0.002760778716019722, 4392.038287028734],
    [4294967295, 20, 0.06850912355493448, 2200.806311214378],
  ]) {
    const { states, returns } = simulate({ seed, ...settings });
    assert.equal(returns.length, 1001);
    assert.equal(states[0], 0);
    assert.equal(states.slice(-500).filter(Boolean).length, count);
    assert.ok(Math.abs(returns.at(-1) - last) < 1e-12);
    assert.ok(Math.abs(priceIndex(returns.slice(-500)).at(-1) - end) < 1e-8);
  }
});

test("changing parameters preserves the underlying draws and only affects the selected regime", () => {
  const original = simulate({ seed: 144, ...settings });
  const changed = simulate({ seed: 144, ...settings, rareMean: 0.5, rareVol: 4 });
  assert.deepEqual(changed.states, original.states);
  original.returns.forEach((value, i) => {
    const expected = original.states[i] ? 0.005 + (value + 0.005) / 2 : value;
    assert.ok(Math.abs(changed.returns[i] - expected) < 1e-12);
  });
});

test("both models detect a temporary rise in volatility from returns alone", () => {
  const returns = Float64Array.from({ length: 300 }, (_, i) =>
    (i >= 100 && i < 200 ? 0.12 : 0.01) * (i % 2 ? 1 : -1));
  const rolling = wasserstein(returns, 2, 50);
  assert.ok(rolling.slice(0, 9).every(x => x === -1));
  assert.ok(rolling[9] >= 0);
  for (const path of [hiddenMarkov(returns, 2, 200), rolling]) {
    assert.notEqual(path[50], path[150]);
    assert.ok(path.slice(9, 100).every(x => x === path[50]));
    assert.ok(path.slice(109, 200).every(x => x === path[150]));
    assert.ok(path.slice(209).every(x => x === path[50]));
  }
});

test("identical regime parameters and extra states produce reproducible, aligned paths", () => {
  const { returns } = simulate({ seed: 0, commonMean: -2, commonVol: 10, rareMean: -2, rareVol: 10 });
  assert.ok(priceIndex(returns.slice(-500)).every(x => x > 0 && Number.isFinite(x)));
  for (const k of [2, 3, 4, 5]) {
    for (const [model, cap] of [[hiddenMarkov, 500], [wasserstein, 100]]) {
      const path = model(returns, k, cap);
      assert.equal(path.length, returns.length);
      assert.ok(path.slice(-500).every(x => x >= 0 && x < k));
      assert.deepEqual(path, model(returns, k, cap));
    }
  }
});
