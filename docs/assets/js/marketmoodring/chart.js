const timeline = document.querySelector(".timeline");
const price = document.querySelector("#price");
const strips = document.querySelectorAll(".strip");
const scores = document.querySelectorAll(".score");
const inspect = document.querySelector("#inspect");
const cursor = document.querySelector("#cursor");
const reading = document.querySelector("#reading");
const theme = getComputedStyle(timeline);
const colors = [theme.getPropertyValue("--common"), theme.getPropertyValue("--rare"),
  "#8060bc", "#d79a09", "#4384ce"];
const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 2 });

let data;
let paths;
let heights;

// Draw a continuous run at a time so adjacent days don't leave hairline gaps.
function runs(states, draw) {
  let start = 0;
  for (let i = 1; i <= states.length; i++) {
    if (states[i] !== states[start]) {
      draw(states[start], start / states.length, i / states.length);
      start = i;
    }
  }
}

function drawRing() {
  const ring = document.querySelector("#mood-ring");
  ring.replaceChildren();
  paths.forEach((states, i) => {
    runs(states, (state, start, end) => {
      const arc = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      const attrs = {
        cx: 50, cy: 50, r: 44 - 14 * i, fill: "none", stroke: colors[state],
        "stroke-width": 11, pathLength: 1, "stroke-dashoffset": -start,
        "stroke-dasharray": [end - start, 1].join(" "),
      };
      for (const [key, value] of Object.entries(attrs)) arc.setAttribute(key, value);
      ring.append(arc);
    });
  });
}

function canvasContext(canvas) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  return context;
}

function ticks(low, high) {
  const decades = (high - low) / Math.LN10;
  if (decades < 0.55) {
    return Array.from({ length: 5 }, (_, i) =>
      Number(Math.exp(low + (high - low) * i / 4).toPrecision(2)));
  }
  // Use fewer intermediate grid lines as the price spans more decades.
  let steps = [1, 1.5, 2, 3, 4, 5, 6, 8];
  if (decades > 3) steps = [1];
  else if (decades > 2) steps = [1, 3];
  else if (decades > 1.25) steps = [1, 2, 5];
  else if (decades > 0.9) steps = [1, 1.5, 2, 3, 5, 7];
  const values = [];
  for (let power = Math.floor(low / Math.LN10); power <= high / Math.LN10; power++) {
    for (const step of steps) {
      const value = step * 10 ** power;
      if (Math.log(value) >= low && Math.log(value) <= high) values.push(value);
    }
  }
  return values;
}

function draw() {
  if (!data) return;
  const ctx = canvasContext(price);
  const width = inspect.clientWidth;
  const left = price.clientWidth - width;
  const height = price.clientHeight - 29;
  const n = data.prices.length;
  const x = i => left + (i + 0.5) * width / n;
  const logPrices = data.prices.map(Math.log);
  const low = Math.min(...logPrices);
  const high = Math.max(...logPrices);
  const y = value => height * (0.94 - 0.88 * (value - low) / (high - low));
  heights = logPrices.map(y);

  ctx.fillStyle = "#def2eb";
  ctx.fillRect(left, 0, width, height);
  runs(data.states, (state, start, end) => {
    if (state === 1) {
      ctx.fillStyle = "#ffd6c6";
      ctx.fillRect(left + start * width, 0, (end - start) * width, height);
    }
  });
  ctx.font = '500 ' + (width < 400 ? 11 : 13) + 'px "DM Sans", sans-serif';
  ctx.fillStyle = "#62635c";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(25, 25, 22, .16)";
  for (const tick of ticks(low, high)) {
    const top = y(Math.log(tick));
    const label = tick < 0.001 ? Number(tick.toPrecision(2)).toExponential() : compact.format(tick);
    ctx.fillText(label, left - 8, top, left - 8);
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left + width, top);
    ctx.stroke();
  }
  for (const day of (width < 330 ? [1, 125, 250, 375, 500] : [1, 100, 200, 300, 400, 500])) {
    ctx.textAlign = day === 1 ? "left" : day === n ? "right" : "center";
    ctx.fillText(day === 1 ? "Day 1" : day, x(day - 1), height + 18);
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.strokeStyle = "#192724";
  ctx.lineWidth = width < 450 ? 1.6 : 2.15;
  ctx.lineJoin = "round";
  heights.forEach((top, i) => ctx.lineTo(x(i), top));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left + width - 3.5, heights[n - 1], 3.5, 0, 2 * Math.PI);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();

  strips.forEach((strip, index) => {
    const bar = canvasContext(strip);
    bar.fillStyle = colors[0];
    bar.fillRect(0, 0, width, strip.clientHeight);
    runs(paths[index], (state, start, end) => {
      if (state) {
        bar.fillStyle = colors[state];
        bar.fillRect(start * width, 0, (end - start) * width, strip.clientHeight);
      }
    });
  });
  if (!cursor.hidden) showDay(Number(inspect.getAttribute("aria-valuenow")));
}

function score(states, index) {
  const target = scores[index];
  if (index === 0) {
    const rare = states.filter(s => s === 1).length;
    target.textContent = rare + (rare === 1 ? " rare day" : " rare days");
  } else if (data.regimes === 2) {
    const hits = states.filter((s, i) => s === 1 && data.states[i] === 1).length;
    const alarms = states.filter((s, i) => s === 1 && data.states[i] === 0).length;
    target.textContent = hits + (hits === 1 ? " hit" : " hits") + " · " +
      alarms + (alarms === 1 ? " false alarm" : " false alarms");
  } else {
    target.textContent = "Days";
    for (let i = 0; i < data.regimes; i++) {
      const item = document.createElement("span");
      item.style.setProperty("--accent", colors[i]);
      item.textContent = states.filter(s => s === i).length;
      item.title = "State " + (i + 1) + ", " + item.textContent + " days";
      target.append(item);
    }
  }
}

function showDay(day) {
  if (!data) return;
  day = Math.max(1, Math.min(day, data.prices.length));
  const i = day - 1;
  const value = data.returns[i] * 100;
  const labels = paths.map((states, j) => j && data.regimes > 2
    ? "State " + (states[i] + 1) : ["Common", "Rare"][states[i]]);
  const rows = [
    ["Price", data.prices[i] < 0.1 ? data.prices[i].toPrecision(3) : format.format(data.prices[i])],
    ["Return", (value > 0 ? "+" : "") + value.toFixed(2) + "%"],
    ["Actual", labels[0]], ["Markov", labels[1]], ["Wasserstein", labels[2]],
  ];
  const heading = "Day " + day;
  reading.innerHTML = "<strong>" + heading + "</strong>" +
    rows.map(([key, text]) => "<div>" + key + "<b>" + text + "</b></div>").join("");
  inspect.setAttribute("aria-valuenow", day);
  inspect.setAttribute("aria-valuetext", heading + ", " + rows.map(row => row.join(" ")).join(", "));
  cursor.hidden = false;
  const pos = (i + 0.5) / data.prices.length;
  cursor.style.left = pos * 100 + "%";
  cursor.style.setProperty("--point", heights[i] + "px");
  cursor.classList.toggle("flip", pos > 0.5);
}

function point(event) {
  if (!data) return;
  const box = inspect.getBoundingClientRect();
  showDay(1 + Math.floor((event.clientX - box.left) / box.width * data.prices.length));
}
inspect.addEventListener("pointerdown", point);
inspect.addEventListener("pointermove", point);
document.addEventListener("pointerdown", event => {
  if (!inspect.contains(event.target)) cursor.hidden = true;
});
inspect.addEventListener("pointerleave", event => {
  if (event.pointerType !== "touch") cursor.hidden = true;
});
inspect.addEventListener("blur", () => { cursor.hidden = true; });
inspect.addEventListener("focus", () => showDay(Number(inspect.getAttribute("aria-valuenow"))));
inspect.addEventListener("keydown", event => {
  const day = Number(inspect.getAttribute("aria-valuenow"));
  const keys = { ArrowRight: day + 1, ArrowLeft: day - 1, ArrowUp: day + 1, ArrowDown: day - 1,
    PageUp: day + 10, PageDown: day - 10, Home: 1, End: 500 };
  if (event.key === "Escape") cursor.hidden = true;
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault();
    showDay(keys[event.key]);
  }
});
new ResizeObserver(() => requestAnimationFrame(draw)).observe(timeline);
document.fonts.ready.then(draw);

export function render(result) {
  data = result;
  paths = [data.states, data.markov, data.wasserstein];
  paths.forEach(score);
  document.querySelector("#summary").textContent = "Last 500 days. " +
    Array.from(scores, el => {
      const details = el.childElementCount
        ? Array.from(el.children, item => item.title).join(". ") : el.textContent;
      return el.previousElementSibling.textContent + ", " + details;
    }).join(". ");
  drawRing();
  draw();
}
