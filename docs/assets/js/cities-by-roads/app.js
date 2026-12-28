import { coordinates, loadRoads, samples, searchPlaces } from "./roads.js";
import { renderCanvas, toSVG } from "./drawing.js";

const byId = id => document.getElementById(id);
const studio = document.querySelector(".road-studio");
const query = byId("place");
const matches = byId("matches");
const error = byId("road-error");
const status = byId("road-status");
const title = byId("road-title");
const weight = byId("road-weight");
const print = byId("road-print");
const dialog = byId("road-dialog");
const png = byId("road-png");
const svg = byId("road-svg");
const enlarge = byId("road-enlarge");

let view, drawing, controller, frame;
let choices = [];
let preferredWidth = 10000;

function style(size) {
  const theme = studio.querySelector("[name=map-theme]:checked");
  return {
    title: title.value, weight: Number(weight.value), ink: theme.value,
    paper: theme.dataset.paper, size,
    credit: "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors"
  };
}

function restyle() {
  studio.querySelector("output").value = Number(weight.value).toFixed(1) + "×";
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (drawing) renderCanvas(print, drawing, style(1200));
  });
}

function showMatches(places) {
  choices = places;
  matches.replaceChildren(...places.map(place => new Option(place.label)));
  matches.hidden = places.length < 2;
}

async function getDrawing(view, signal) {
  const sample = samples.find(s => s.file === view.file && s.widthMeters === view.widthMeters);
  if (!sample) return loadRoads(view, signal);
  const url = new URL("../../data/cities-by-roads/" + sample.file + ".json", import.meta.url);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Missing sample");
  return response.json();
}

// A new search, location choice or width change supersedes any pending request.
async function draw(place, widthMeters, queryText) {
  controller?.abort();
  const request = new AbortController();
  controller = request;
  const { signal } = request;
  const timer = setTimeout(() => request.abort("timeout"), 25000);
  error.textContent = "";
  png.disabled = svg.disabled = enlarge.disabled = true;
  status.textContent = place ? "Drawing streets…" : "Finding a place…";
  try {
    if (!place) {
      const point = coordinates(queryText);
      if (point) place = point;
      else {
        const results = await searchPlaces(queryText, signal);
        signal.throwIfAborted();
        if (!results.length) {
          error.textContent = "No places found. Add a state or country, or enter latitude and longitude.";
          return;
        }
        showMatches(results);
        place = results[0];
      }
    }
    if (place !== view) title.value = place.title;
    view = { ...place, widthMeters };
    studio.querySelector('[name=map-width][value="' + widthMeters + '"]').checked = true;
    for (const button of studio.querySelectorAll(".road-examples button")) {
      button.setAttribute("aria-pressed", String(view.file === button.dataset.file));
    }
    drawing = null;
    const context = print.getContext("2d");
    context.resetTransform();
    context.clearRect(0, 0, print.width, print.height);
    print.setAttribute("aria-label", "Road network around " + (view.label || view.title));
    status.textContent = "Drawing streets…";
    const result = await getDrawing(view, signal);
    signal.throwIfAborted();
    if (!result.roadCount) {
      error.textContent = "No mapped roads here. Try a wider view or a nearby location.";
      return;
    }
    drawing = result;
    restyle();
  } catch (reason) {
    if (request !== controller) return;
    request.abort();
    if (reason instanceof RangeError) error.textContent = reason.message;
    else if (!place) error.textContent = "Place search is unavailable. Try coordinates or an example city.";
    else error.textContent = "Couldn’t load the streets. Try searching again or choosing an example city.";
  } finally {
    clearTimeout(timer);
    if (request === controller) {
      status.textContent = drawing ? "" : "Map unavailable";
      png.disabled = svg.disabled = enlarge.disabled = !drawing;
    }
  }
}

function useExample(sample) {
  query.value = "";
  showMatches([]);
  draw(sample, sample.widthMeters);
}

byId("place-search").addEventListener("submit", event => {
  event.preventDefault();
  const text = query.value.trim();
  if (!text) return query.focus();
  const sample = samples.find(s => s.title.toLowerCase() === text.toLowerCase());
  if (sample) return useExample(sample);
  showMatches([]);
  draw(null, preferredWidth, text);
});

matches.addEventListener("change", () => draw(choices[matches.selectedIndex], preferredWidth));
for (const sample of samples) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.file = sample.file;
  button.textContent = sample.title;
  button.addEventListener("click", () => useExample(sample));
  studio.querySelector(".road-examples").append(button);
}

studio.addEventListener("change", ({ target }) => {
  if (target.name === "map-width") {
    preferredWidth = Number(target.value);
    draw(view, preferredWidth);
  }
  if (target.name === "map-theme") restyle();
});
title.addEventListener("input", restyle);
weight.addEventListener("input", restyle);
byId("road-reset").addEventListener("click", () => {
  title.value = view.title;
  weight.value = 1;
  studio.querySelector("[name=map-theme]").checked = true;
  restyle();
});

enlarge.addEventListener("click", () => {
  renderCanvas(dialog.querySelector("canvas"), drawing, style(2000));
  dialog.showModal();
  const pane = dialog.querySelector("div");
  pane.scrollLeft = (pane.scrollWidth - pane.clientWidth) / 2;
  pane.scrollTop = 0;
});
dialog.querySelector("button").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});

function save(blob, filename) {
  if (!blob) {
    error.textContent = "The image couldn’t be saved. Try a smaller size.";
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function filename() {
  const name = Array.from(title.value.trim()).slice(0, 48).join("").toLowerCase();
  return name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "cities-by-roads";
}

png.addEventListener("click", () => {
  const size = Number(byId("road-size").value);
  const name = filename() + "-" + size + ".png";
  renderCanvas(document.createElement("canvas"), drawing, style(size)).toBlob(blob => save(blob, name));
});
svg.addEventListener("click", () => {
  const data = toSVG(drawing, style(1200));
  save(new Blob([data], { type: "image/svg+xml" }), filename() + ".svg");
});

studio.hidden = false;
useExample(samples[0]);
