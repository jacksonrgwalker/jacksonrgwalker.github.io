const width = 10;

// In one dimension, optimal transport pairs sorted samples. For equal-size
// empirical windows this cost is proportional to the cubed W3 distance.
function cost(window, center) {
  let sum = 0;
  for (let i = 0; i < width; i++) {
    const delta = Math.abs(window[i] - center[i]);
    sum += delta * delta * delta;
  }
  return sum;
}

function nearest(window, centers) {
  let best = 0;
  let distance = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const value = cost(window, centers[i]);
    if (value < distance) {
      distance = value;
      best = i;
    }
  }
  return best;
}

// Minimize sum |x - q|³ at each quantile q using Newton's method.
function barycenter(cluster, previous) {
  return previous.map((x, rank) => {
    for (let step = 0; step < 20; step++) {
      let slope = 0;
      let curvature = 0;
      for (const window of cluster) {
        const delta = x - window[rank];
        slope += delta * Math.abs(delta);
        curvature += 2 * Math.abs(delta);
      }
      if (!curvature || Math.abs(slope) < 1e-9 * curvature) break;
      x -= slope / curvature;
    }
    return x;
  });
}

export function wasserstein(returns, k, maxIterations) {
  const windows = Array.from({ length: returns.length - width + 1 },
    (_, i) => returns.slice(i, i + width).sort());
  // Fit on every second window and classify every day after warmup.
  const samples = windows.filter((_, i) => i % 2 === 0);
  const bySpread = samples.slice().sort((a, b) =>
    (a[width - 1] - a[0]) - (b[width - 1] - b[0]));
  const centers = Array.from({ length: k }, (_, i) =>
    bySpread[Math.floor((i + 0.5) * samples.length / k)]);
  const labels = new Int8Array(samples.length).fill(-1);
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const clusters = Array.from({ length: k }, () => []);
    let changed = false;
    samples.forEach((sample, i) => {
      const label = nearest(sample, centers);
      if (labels[i] !== label) changed = true;
      labels[i] = label;
      clusters[label].push(sample);
    });
    if (!changed) break;
    clusters.forEach((cluster, i) => {
      if (cluster.length) centers[i] = barycenter(cluster, centers[i]);
    });
  }
  const path = new Int8Array(returns.length).fill(-1);
  windows.forEach((window, i) => {
    path[i + width - 1] = nearest(window, centers);
  });
  return path;
}
