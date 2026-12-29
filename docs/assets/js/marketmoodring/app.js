import { render } from "./chart.js";

const form = document.querySelector("#settings");
const seed = form.elements.seed;
const message = document.querySelector("#mood-error");
const results = document.querySelector(".results");
const ranges = form.querySelectorAll("input[type=range]");
const query = new URLSearchParams(location.search);
const defaults = new FormData(form);

// Accept only settings that could also be entered in the controls.
for (const input of form.querySelectorAll("input")) {
  if (!query.has(input.name)) continue;
  const value = query.get(input.name);
  if (input.type === "checkbox") input.checked = value === "1";
  else if (input.type === "radio") {
    if (value === input.value) input.checked = true;
  } else {
    input.value = value;
    if (value.trim() === "" || input.valueAsNumber !== Number(value) || !input.validity.valid) {
      input.value = input.defaultValue;
    }
  }
}

function updateRanges() {
  ranges.forEach(input => {
    const value = input.valueAsNumber;
    const signed = input.name.endsWith("Mean");
    form.querySelector('output[for="' + input.id + '"]').textContent =
      (signed && value > 0 ? "+" : "") + value.toFixed(signed ? 1 : 2) + "%";
    input.setAttribute("aria-valuetext", value + "%");
    input.style.setProperty("--fill", 100 * (value - input.min) / (input.max - input.min) + "%");
  });
}

// Keep the models loaded while adjusting sliders. Discard any response
// that was already in flight when the user requested a different fit.
const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
let revision = 0;
worker.onmessage = ({ data }) => {
  if (data.revision !== revision) return;
  render(data);
  results.setAttribute("aria-busy", "false");
};
worker.onerror = () => {
  message.textContent = "The simulation couldn’t update. Reload the page to try again.";
  results.setAttribute("aria-busy", "false");
};

let timer;
function run() {
  if (!form.reportValidity()) return;
  clearTimeout(timer);
  timer = null;
  const url = new URL(location.href);
  const settings = {};
  for (const input of form.querySelectorAll("input")) url.searchParams.delete(input.name);
  for (const [key, value] of new FormData(form)) {
    settings[key] = Number(value);
    if (value !== defaults.get(key)) url.searchParams.set(key, value);
  }
  if (url.href !== location.href) history.replaceState(null, "", url);
  message.textContent = "";
  results.setAttribute("aria-busy", "true");
  worker.postMessage({ ...settings, revision: ++revision });
}

form.addEventListener("input", event => {
  updateRanges();
  clearTimeout(timer);
  if (form.checkValidity()) timer = setTimeout(run, event.target === seed ? 350 : 90);
});
form.addEventListener("submit", event => {
  event.preventDefault();
  run();
});
seed.addEventListener("blur", () => {
  if (!seed.validity.valid) {
    seed.value = new URLSearchParams(location.search).get("seed") || seed.defaultValue;
    run();
    message.textContent = "Enter a whole seed from 0 to 4,294,967,295. The last valid seed has been restored.";
  }
});
document.querySelector("#reset-settings").addEventListener("click", () => {
  form.reset();
  updateRanges();
  run();
});
document.querySelector("#generate").addEventListener("click", () => {
  seed.value = Math.floor(Math.random() * 100000);
  run();
});

let notice;
document.querySelector("#share").addEventListener("click", async () => {
  if (timer) run();
  try {
    await navigator.clipboard.writeText(location.href);
    const status = document.querySelector("#share-status");
    status.textContent = "Link copied";
    clearTimeout(notice);
    notice = setTimeout(() => { status.textContent = ""; }, 2000);
  } catch {
    window.prompt("Copy this simulation link", location.href);
  }
});

updateRanges();
run();
