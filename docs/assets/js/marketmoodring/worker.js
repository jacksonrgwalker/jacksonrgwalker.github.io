import { simulate, priceIndex } from "./simulation.js";
import { hiddenMarkov } from "./markov.js";
import { wasserstein } from "./wasserstein.js";

const visible = 500;

// Label by frequency across the entire fit so the comparison never uses the
// simulated labels to choose the models' predictions or their colors.
function ranked(path, k) {
  const counts = new Array(k).fill(0);
  for (const state of path) {
    if (state >= 0) counts[state]++;
  }
  const order = counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a]);
  return path.slice(-visible).map(state => order.indexOf(state));
}

self.onmessage = ({ data }) => {
  const { regimes, longerHMM, longerWKM } = data;
  const { states, returns } = simulate(data);
  const shown = returns.slice(-visible);
  self.postMessage({
    revision: data.revision,
    regimes,
    returns: shown,
    prices: priceIndex(shown),
    states: states.slice(-visible),
    markov: ranked(hiddenMarkov(returns, regimes, longerHMM ? 500 : 200), regimes),
    wasserstein: ranked(wasserstein(returns, regimes, longerWKM ? 100 : 50), regimes),
  });
};
