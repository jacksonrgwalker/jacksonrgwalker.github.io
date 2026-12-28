const studio = document.querySelector(".sq-studio");
const settings = document.querySelector("#pen-settings");
const ranges = settings.querySelectorAll("input[type=range]");
const picker = document.querySelector("#photo-file");
const drawing = document.querySelector("#drawing");
const photo = document.querySelector("#original");
const sample = photo.src;
const useGus = document.querySelector("#use-gus");
const showDrawing = document.querySelector("#show-drawing");
const showOriginal = document.querySelector("#show-original");
const zoom = document.querySelector("#enlarge");
const dialog = document.querySelector("#large-preview");
const saveSvg = document.querySelector("#save-svg");
const savePng = document.querySelector("#save-png");
const status = document.querySelector("#photo-status");
const error = document.querySelector("#photo-error");

function preview(original) {
  showDrawing.setAttribute("aria-pressed", String(!original));
  showOriginal.setAttribute("aria-pressed", String(original));
  drawing.hidden = original || !drawing.src;
  photo.hidden = !original;
}

function displayValues() {
  for (const input of ranges) {
    const value = input.value + (input.dataset.unit || "");
    settings.querySelector(`output[for="${input.id}"]`).value = value;
    input.setAttribute("aria-valuetext", value);
    input.style.setProperty("--fill", 100 * (input.valueAsNumber - input.min) / (input.max - input.min) + "%");
  }
}

// Keep at most one render in flight and coalesce slider events. Only a
// change of photo requires a new buffer to cross the worker boundary.
const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
let pending, working = false, ready = false, loading = false;

function setActionsDisabled(disabled) {
  saveSvg.disabled = savePng.disabled = zoom.disabled = disabled;
}

function render() {
  working = true;
  worker.postMessage(pending, pending.image ? [pending.image.data.buffer] : []);
  pending = null;
}

function update(image) {
  displayValues();
  if (!ready) return;
  preview(false);
  setActionsDisabled(true);
  pending = {
    image: image || pending?.image,
    settings: Object.fromEntries([...ranges].map(input => [input.name, input.valueAsNumber])),
    ink: settings.elements.ink.value
  };
  if (!working) render();
}

worker.onmessage = ({ data: blob }) => {
  working = false;
  if (!pending?.image) {
    const old = drawing.src;
    drawing.src = URL.createObjectURL(blob);
    if (old) URL.revokeObjectURL(old);
    drawing.hidden = !photo.hidden;
  }
  if (pending) render();
};
drawing.onload = () => {
  if (working || loading) return;
  status.textContent = "";
  setActionsDisabled(false);
};
worker.onerror = drawing.onerror = () => {
  working = false;
  status.textContent = "";
  error.textContent = "The drawing couldn’t be rendered. Reload the page to try again.";
};

let selection = 0;
async function loadPhoto(file) {
  const id = ++selection;
  loading = true;
  setActionsDisabled(true);
  status.textContent = file ? "Drawing your photo…" : "Drawing Gus…";
  error.textContent = "";
  const image = new Image();
  const url = file ? URL.createObjectURL(file) : sample;
  try {
    if (file && (!file.type.startsWith("image/") || file.type === "image/svg+xml")) {
      throw new Error("Unsupported image format");
    }
    image.src = url;
    await image.decode();
    if (selection !== id) return;

    // Bound canvas memory even for high-resolution phone photos.
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);

    if (photo.src !== sample) URL.revokeObjectURL(photo.src);
    photo.src = url;
    photo.alt = file ? "Your original photo" : "Gus asleep with his head on a pillow";
    drawing.alt = file ? "Your photo drawn in wavy lines" : "Gus drawn in wavy lines";
    useGus.hidden = !file;
    loading = false;
    ready = true;
    update(pixels);
  } catch {
    if (selection !== id) return;
    loading = false;
    status.textContent = "";
    // Keep the last successful drawing available after a bad selection.
    setActionsDisabled(working || !drawing.complete || !drawing.naturalWidth);
    error.textContent = file ? "That file couldn’t be read. Try a JPEG, PNG or WebP photo." : "Gus couldn’t load. Choose a photo to get started.";
  } finally {
    if (file && photo.src !== url) URL.revokeObjectURL(url);
  }
}

document.querySelector("#choose-photo").onclick = () => picker.click();
picker.onchange = () => {
  if (picker.files.length) loadPhoto(picker.files[0]);
  picker.value = "";
};
studio.ondragover = event => {
  event.preventDefault();
  studio.classList.add("dragging");
};
studio.ondragleave = event => {
  if (!studio.contains(event.relatedTarget)) studio.classList.remove("dragging");
};
studio.ondrop = event => {
  event.preventDefault();
  studio.classList.remove("dragging");
  if (event.dataTransfer.files.length) loadPhoto(event.dataTransfer.files[0]);
};
useGus.onclick = () => loadPhoto();
showDrawing.onclick = () => preview(false);
showOriginal.onclick = () => preview(true);
settings.oninput = () => update();
document.querySelector("#reset-pen").onclick = () => {
  settings.reset();
  update();
};

const enlarged = dialog.querySelector("img");
enlarged.onload = () => {
  const viewport = enlarged.parentElement;
  viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
};
zoom.onclick = () => {
  const source = drawing.hidden ? photo : drawing;
  enlarged.src = source.src;
  enlarged.alt = source.alt;
  dialog.showModal();
};
dialog.querySelector("button").onclick = () => dialog.close();
dialog.onclose = () => enlarged.removeAttribute("src");

function download(url, extension) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "squiggledraw." + extension;
  link.click();
}
saveSvg.onclick = () => download(drawing.src, "svg");
savePng.onclick = () => {
  const canvas = document.createElement("canvas");
  canvas.width = drawing.naturalWidth * 3;
  canvas.height = drawing.naturalHeight * 3;
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(drawing, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => {
    if (!blob) {
      error.textContent = "Couldn’t save the PNG. Try downloading the SVG instead.";
      return;
    }
    const url = URL.createObjectURL(blob);
    download(url, "png");
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
};

studio.hidden = false;
document.querySelector(".sq-upload").hidden = false;
displayValues();
loadPhoto();
