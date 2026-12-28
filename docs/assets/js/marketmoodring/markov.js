// Fit a univariate Gaussian hidden Markov model by Baum–Welch. All inputs
// to the fit come from the returns, including the initial volatility range.
export function hiddenMarkov(returns, k, maxIterations) {
  const mean = returns.reduce((sum, x) => sum + x, 0) / returns.length;
  const variance = returns.reduce((sum, x) => sum + (x - mean) ** 2, 0) / returns.length;
  const means = new Float64Array(k).fill(mean);
  const variances = Float64Array.from({ length: k }, (_, i) =>
    Math.max(1e-6, variance * (0.6 + 1.6 * i / (k - 1)) ** 2));
  const start = new Float64Array(k).fill(1 / k);
  const transition = new Float64Array(k * k).fill(0.05 / (k - 1));
  for (let i = 0; i < k; i++) transition[i * k + i] = 0.95;

  // Each row of these flat arrays holds one day's probabilities.
  const predicted = new Float64Array(returns.length * k);
  const filtered = new Float64Array(returns.length * k);
  let previous = -Infinity;
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    // Normalize each forward step to avoid underflow along the path.
    let likelihood = 0;
    for (let day = 0; day < returns.length; day++) {
      const row = day * k;
      let total = 0;
      for (let j = 0; j < k; j++) {
        let prior = day === 0 ? start[j] : 0;
        if (day > 0) {
          for (let i = 0; i < k; i++) prior += filtered[row - k + i] * transition[i * k + j];
        }
        predicted[row + j] = prior;
        const exponent = -0.5 * (returns[day] - means[j]) ** 2 / variances[j];
        filtered[row + j] = prior * Math.exp(exponent) / Math.sqrt(variances[j]);
        total += filtered[row + j];
      }
      likelihood += Math.log(total);
      for (let j = 0; j < k; j++) filtered[row + j] /= total;
    }
    if (Math.abs(likelihood - previous) < 1e-4) break;
    previous = likelihood;

    // Smooth the filtered probabilities backwards and accumulate expected
    // transitions, counts and moments without storing a second full path.
    const moves = new Float64Array(k * k).fill(1e-8);
    const weights = new Float64Array(k);
    const sums = new Float64Array(k);
    const squares = new Float64Array(k);
    const ratio = new Float64Array(k);
    for (let day = returns.length - 1; day >= 0; day--) {
      const row = day * k;
      for (let i = 0; i < k; i++) {
        let weight = filtered[row + i];
        if (day < returns.length - 1) {
          weight = 0;
          for (let j = 0; j < k; j++) {
            const pair = filtered[row + i] * transition[i * k + j] * ratio[j];
            moves[i * k + j] += pair;
            weight += pair;
          }
        }
        weights[i] += weight;
        sums[i] += weight * returns[day];
        squares[i] += weight * returns[day] ** 2;
        start[i] = weight;
      }
      for (let i = 0; i < k; i++) ratio[i] = start[i] / Math.max(predicted[row + i], 1e-300);
    }

    for (let i = 0; i < k; i++) {
      if (weights[i] > 1e-8) {
        means[i] = sums[i] / weights[i];
        // Regularize small clusters so one outlier cannot collapse a Gaussian.
        variances[i] = Math.max(1e-6, (squares[i] + 0.01) / weights[i] - means[i] ** 2);
      }
      let total = 0;
      for (let j = 0; j < k; j++) total += moves[i * k + j];
      for (let j = 0; j < k; j++) transition[i * k + j] = moves[i * k + j] / total;
    }
  }
  return viterbi(returns, start, transition, means, variances);
}

// Decode the most likely sequence under the fitted model in log space.
function viterbi(returns, start, transition, means, variances) {
  const k = start.length;
  const logTransition = transition.map(Math.log);
  const scores = start.map(Math.log);
  const next = new Float64Array(k);
  const parents = new Uint8Array(returns.length * k);
  for (let day = 0; day < returns.length; day++) {
    for (let j = 0; j < k; j++) {
      let best = day === 0 ? scores[j] : -Infinity;
      if (day > 0) {
        for (let i = 0; i < k; i++) {
          const score = scores[i] + logTransition[i * k + j];
          if (score > best) {
            best = score;
            parents[day * k + j] = i;
          }
        }
      }
      next[j] = best - 0.5 * (Math.log(variances[j]) + (returns[day] - means[j]) ** 2 / variances[j]);
    }
    scores.set(next);
  }
  const path = new Uint8Array(returns.length);
  path[path.length - 1] = scores.indexOf(Math.max(...scores));
  for (let day = path.length - 1; day > 0; day--) {
    path[day - 1] = parents[day * k + path[day]];
  }
  return path;
}
