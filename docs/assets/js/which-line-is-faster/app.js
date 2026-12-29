import { compare, defaults, hour, shoppers, summarize, typical, withVisitor } from "./simulation.js";
import { createStore } from "./store.js";

const byId = id => document.getElementById(id);
const stores = { shared: createStore("shared"), separate: createStore("separate") };
const settings = { ...defaults };
const form = byId("store-settings");
const toggle = byId("run-clock");
const timeline = byId("rush-time");
const clock = byId("store-clock");
const join = byId("join");
const note = byId("rush-note");
const speed = byId("speed");
const newRush = byId("new-rush");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let seed = 2077;
let pair, finish, visitorTime;
let visitSummary;
let time = 1200;
let playing = false;
let animation, lastFrame;
let resultsTimer;

function duration(seconds) {
  const s = Math.round(seconds);
  if (seconds > 0 && s === 0) return "<1s";
  if (s >= hour) {
    const mins = Math.round(s / 60);
    return Math.floor(mins / 60) + "h " + String(mins % 60).padStart(2, "0") + "m";
  }
  return s < 60 ? s + "s" : Math.floor(s / 60) + "m " + String(s % 60).padStart(2, "0") + "s";
}

function clockText(t) {
  const h = Math.floor(t / hour);
  return (h % 12 || 12) + ":" + String(Math.floor(t / 60) % 60).padStart(2, "0") +
    (h % 24 < 12 ? " pm" : " am");
}

function paint(animate = false) {
  const motion = animate && !reducedMotion.matches && Number(speed.value) <= 60;
  for (const [kind, store] of Object.entries(stores)) {
    store.paint(pair[kind], time, settings.cashiers, motion);
  }
  const label = clockText(time);
  if (clock.value !== label) clock.value = label;
  timeline.value = Math.floor(time);
  timeline.setAttribute("aria-valuetext", label);
  timeline.style.setProperty("--filled", 100 * time / finish + "%");
  join.disabled = visitorTime == null && time >= hour;
  let description;
  if (visitSummary) {
    const hint = time < visitorTime ? "Your shopper hasn’t arrived yet."
      : time >= visitSummary.done ? "You’ve finished in both stores."
      : "Look for your yellow marker.";
    description = visitSummary.text + " " + hint;
  } else {
    description = time >= finish ? "Everyone has checked out. Replay this rush or try a new one."
      : time >= hour ? "Arrivals stopped at 1 pm. The cashiers are finishing the last baskets."
      : pair.shared.length + " shoppers arrive between noon and 1 pm. Wait time ends when checkout starts.";
  }
  if (description !== note.textContent) note.textContent = description;
}

function updateButton() {
  const label = playing ? "Pause" : time >= finish ? "Replay" : "Play";
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  const path = playing ? "M5 4h5v16H5zM14 4h5v16h-5z"
    : time >= finish ? "M4 4v6h6L7.8 7.8A6 6 0 1 1 6 14H3a9 9 0 1 0 2.6-8.4Z"
    : "M6 3v18l15-9Z";
  toggle.querySelector("path").setAttribute("d", path);
}

function tick(stamp) {
  const elapsed = stamp - lastFrame;
  if (elapsed >= 40) {
    lastFrame = stamp;
    time = Math.min(finish, time + Math.min(elapsed, 200) * Number(speed.value) / 1000);
    paint(true);
    if (time >= finish) return pause();
  }
  animation = requestAnimationFrame(tick);
}

function pause() {
  playing = false;
  cancelAnimationFrame(animation);
  updateButton();
}

function play() {
  if (time >= finish) {
    time = 0;
    paint();
  }
  playing = true;
  lastFrame = performance.now();
  updateButton();
  animation = requestAnimationFrame(tick);
}

function simulate() {
  let people = shoppers(settings, seed);
  if (visitorTime != null) people = withVisitor(people, visitorTime, settings.minutes, seed);
  pair = compare(people, settings);
  finish = Math.ceil(Math.max(hour, ...pair.shared.map(v => v.end), ...pair.separate.map(v => v.end)));
  timeline.max = finish;
  time = Math.min(time, finish);
  for (const [kind,store] of Object.entries(stores)) {
    const visitor = pair[kind].find(v => v.id === "you");
    store.metric.textContent = visitor ? "Your wait" : "Avg. wait this hour";
    const seconds = visitor ? visitor.wait : summarize(pair[kind])?.mean;
    store.value.textContent = seconds == null ? "—" : duration(seconds);
  }
  join.querySelector("span").textContent = visitorTime == null ? "Join both lines" : "Leave both lines";
  join.classList.toggle("joined", visitorTime != null);
  visitSummary = null;
  if (visitorTime != null) {
    const [one, many] = [pair.shared, pair.separate].map(visits => visits.find(v => v.id === "you"));
    const delta = Math.round(many.wait) - Math.round(one.wait);
    const result = delta === 0 ? "your wait is the same in both stores."
      : "you save " + duration(Math.abs(delta)) + (delta > 0 ? " in the shared line." : " in separate lines.");
    visitSummary = {
      done: Math.max(one.end, many.end),
      text: "Arriving at " + clockText(visitorTime) + ", " + result
    };
  }
  paint();
  updateButton();
}

function updateSummary() {
  const { shared, separate, count } = typical(settings);
  const delta = Math.round(separate.mean) - Math.round(shared.mean);
  byId("takeaway").textContent = delta === 0
    ? "Both layouts have the same average wait to the nearest second."
    : (delta > 0 ? "One shared line saves " : "Separate lines save ") + duration(Math.abs(delta)) + " per shopper on average.";
  byId("sample").textContent = count.toLocaleString("en-US") + " shoppers in each layout, using your store settings. The clock above shows one example rush.";
  for (const [i,summary] of [shared,separate].entries()) {
    byId("average").cells[i+1].textContent = duration(summary.mean);
    byId("long-wait").cells[i+1].textContent = duration(summary.p90);
    byId("no-wait").cells[i+1].textContent = (summary.immediate * 100).toFixed(1) + "%";
  }
}

function applySettings() {
  for (const [key,value] of Object.entries(settings)) {
    const input = byId(key);
    input.value = value;
    if (input.type !== "range") continue;
    const text = value + (key === "minutes" ? " min" : "");
    form.querySelector('output[for="' + key + '"]').value = text;
    input.setAttribute("aria-valuetext", text);
    input.style.setProperty("--filled", 100 * (value - input.min) / (input.max - input.min) + "%");
  }
  byId("random").disabled = settings.cashiers === 1;
  const capacity = settings.cashiers * 60 / settings.minutes;
  byId("capacity").textContent = settings.rate > capacity
    ? "At this pace, shoppers arrive faster than the store can serve them. Capacity is about " +
      Math.round(capacity) + " shoppers per hour."
    : settings.cashiers === 1 ? "With one cashier, both layouts use the same line." : "";
  simulate();
  clearTimeout(resultsTimer);
  resultsTimer = setTimeout(updateSummary, 80);
}

toggle.addEventListener("click", () => playing ? pause() : play());
timeline.addEventListener("input", () => {
  time = Number(timeline.value);
  pause();
  paint();
});
join.addEventListener("click", () => {
  pause();
  visitorTime = visitorTime == null ? time : null;
  simulate();
});
newRush.addEventListener("click", () => {
  seed = (seed + 0x9e3779b1) >>> 0;
  visitorTime = null;
  time = 1200;
  simulate();
});
form.addEventListener("input", event => {
  const input = event.target;
  settings[input.id] = Number(input.value);
  if (time >= hour && visitorTime == null) time = 1200;
  applySettings();
});
form.addEventListener("reset", event => {
  event.preventDefault();
  Object.assign(settings, defaults);
  seed = 2077;
  visitorTime = null;
  speed.value = 30;
  time = 1200;
  pause();
  applySettings();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) pause();
});

applySettings();
byId("line-lab").hidden = false;
newRush.hidden = false;
if (!reducedMotion.matches && !document.hidden) play();
