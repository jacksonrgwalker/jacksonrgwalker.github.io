// Match the original notebook's NumPy RandomState: MT19937, 53-bit uniforms
// and successive pairs of polar normal draws. Old ?seed= links replay the path.
function randomState(seed) {
  const words = new Uint32Array(624);
  words[0] = seed;
  for (let i = 1; i < words.length; i++) {
    const x = words[i - 1];
    words[i] = Math.imul(1812433253, x ^ (x >>> 30)) + i;
  }

  let index = 0;
  function next() {
    const bits = (words[index] & 0x80000000) | (words[(index + 1) % 624] & 0x7fffffff);
    let x = words[(index + 397) % 624] ^ (bits >>> 1) ^ ((bits & 1) ? 0x9908b0df : 0);
    words[index] = x;
    index = (index + 1) % 624;
    x ^= x >>> 11;
    x ^= (x << 7) & 0x9d2c5680;
    x ^= (x << 15) & 0xefc60000;
    return (x ^ (x >>> 18)) >>> 0;
  }

  function uniform() {
    return ((next() >>> 5) * 67108864 + (next() >>> 6)) / 9007199254740992;
  }

  let spare;
  function normal() {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    let x, y, radius;
    do {
      x = 2 * uniform() - 1;
      y = 2 * uniform() - 1;
      radius = x * x + y * y;
    } while (radius >= 1 || radius === 0);
    const scale = Math.sqrt(-2 * Math.log(radius) / radius);
    spare = x * scale;
    return y * scale;
  }

  return { uniform, normal };
}

export function simulate({ seed, commonMean, commonVol, rareMean, rareVol }) {
  const random = randomState(seed);
  const states = new Uint8Array(1001);
  for (let day = 1; day < states.length; day++) {
    // The simulation starts in the common regime and makes 1,000 transitions.
    states[day] = Number(random.uniform() > (states[day - 1] ? 0.1 : 0.99));
  }

  // Keep the Python simulation's draw order, grouped by regime.
  const returns = new Float64Array(states.length);
  for (const state of [0, 1]) {
    const mean = state ? rareMean : commonMean;
    const vol = state ? rareVol : commonVol;
    for (let day = 0; day < states.length; day++) {
      if (states[day] === state) returns[day] = (mean + vol * random.normal()) / 100;
    }
  }
  return { states, returns };
}

export function priceIndex(returns) {
  let price = 100;
  return returns.map(value => price *= 1 + value);
}
