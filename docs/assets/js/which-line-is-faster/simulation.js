// All times are seconds after noon. An hour of arrivals, then everyone finishes.
export const hour = 3600;
export const defaults = { cashiers: 3, rate: 55, minutes: 3, variation: 0.5, random: 0 };

function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  };
}

// Generate every shopper's basket and line-choice draws before routing anyone.
// A lognormal duration keeps checkout times positive at high variability.
export function shoppers({ rate, minutes, variation }, seed) {
  if (!(rate > 0 && rate <= 1000 && minutes > 0 && minutes <= 60 &&
        variation >= 0 && variation <= 1)) throw new RangeError("Invalid shopper settings");
  const next = generator(seed);
  const sigma = Math.sqrt(Math.log1p(variation ** 2));
  const people = [];
  let arrival = 0;
  while ((arrival += -Math.log(next()) * hour / rate) < hour) {
    const z = Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next());
    people.push({
      id: people.length, arrival,
      service: minutes * 60 * Math.exp(sigma * z - sigma ** 2 / 2),
      choice: next(), mistake: next()
    });
  }
  return people;
}

export function withVisitor(people, arrival, minutes, seed) {
  const next = generator(seed ^ 0x61c88647);
  const visitor = { id: "you", arrival, service: minutes * 60, choice: next(), mistake: next() };
  return [...people, visitor].sort((a, b) => a.arrival - b.arrival);
}

// Keeping an ordered list of finish times per lane lets an arriving shopper
// count everyone still there, including the person at the till.
function schedule(people, cashiers, random, shared) {
  const lanes = Array.from({ length: cashiers }, () => ({ ends: [], first: 0 }));
  return people.map(person => {
    const { arrival, service, choice, mistake } = person;
    let best = Infinity;
    const options = [];
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i];
      while (lane.first < lane.ends.length && lane.ends[lane.first] <= arrival) lane.first++;
      const count = lane.ends.length - lane.first;
      // Shared FIFO takes the next opening. Separate lines use visible length,
      // with optional random selection when all registers are occupied.
      let score = count;
      if (shared) score = Math.max(arrival, lane.ends.at(-1) ?? 0);
      else if (count && mistake < random) score = 1;
      if (score < best) {
        best = score;
        options.length = 0;
      }
      if (score === best) options.push(i);
    }
    const lane = options[Math.floor(choice * options.length)];
    const ends = lanes[lane].ends;
    const start = Math.max(arrival, ends.at(-1) ?? 0);
    const end = start + service;
    ends.push(end);
    return { ...person, lane, start, end, wait: start - arrival };
  });
}

export function compare(people, { cashiers, random = 0 }) {
  if (!Number.isInteger(cashiers) || cashiers < 1 || cashiers > 10 ||
      !(random >= 0 && random <= 1)) throw new RangeError("Invalid line settings");
  return {
    shared: schedule(people, cashiers, random, true),
    separate: schedule(people, cashiers, random, false)
  };
}

export function snapshot(visits, time) {
  const serving = [], waiting = [];
  for (const visit of visits) {
    if (visit.arrival > time) break;
    if (time >= visit.end) continue;
    if (time >= visit.start) serving.push(visit);
    else waiting.push(visit);
  }
  return { serving, waiting };
}

export function summarize(visits) {
  if (!visits.length) return null;
  const waits = visits.map(v => v.wait).sort((a, b) => a - b);
  return {
    mean: waits.reduce((total, t) => total + t, 0) / waits.length,
    p90: waits[Math.ceil(waits.length * .9) - 1],
    immediate: waits.filter(t => t === 0).length / waits.length
  };
}

// Pool per-shopper waits over paired trials. Each trial starts empty and
// includes people still waiting at the end of the arrival window.
export function typical(settings, trials = 100) {
  const shared = [], separate = [];
  for (let i = 0; i < trials; i++) {
    const people = shoppers(settings, Math.imul(i + 1, 0x9e3779b1));
    const pair = compare(people, settings);
    shared.push(...pair.shared);
    separate.push(...pair.separate);
  }
  return { shared: summarize(shared), separate: summarize(separate), count: shared.length };
}
