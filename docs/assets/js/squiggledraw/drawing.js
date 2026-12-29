// As in PySquiggleDraw, stretch the contrast before averaging blocks so
// highlights and shadows survive when we reduce a photo to a few rows.
function darkness({ data, width, height }, contrast) {
  const pixels = new Uint8Array(width * height);
  const counts = new Uint32Array(256);
  for (let i = 0, p = 0; i < pixels.length; i++, p += 4) {
    const light = .2126 * data[p] + .7152 * data[p + 1] + .0722 * data[p + 2];
    // Treat transparent areas as white paper.
    pixels[i] = Math.round((255 - light) * data[p + 3] / 255);
    counts[pixels[i]]++;
  }

  if (contrast) {
    const cutoff = pixels.length * contrast / 100;
    let low = 0, high = 255;
    for (let n = 0; n + counts[low] <= cutoff; low++) n += counts[low];
    for (let n = 0; n + counts[high] <= cutoff; high--) n += counts[high];
    if (low < high) {
      for (let i = 0; i < pixels.length; i++) {
        pixels[i] = Math.round(255 * (Math.max(low, Math.min(high, pixels[i])) - low) / (high - low));
      }
    }
  }
  return pixels;
}

const round = value => Math.round(value * 100) / 100;

export function createDrawing(image, { lines = 112, contrast = 4, amplitude = 45, frequency = 5, stroke = .35 } = {}) {
  const pixels = darkness(image, contrast);
  const ratio = image.width / image.height;
  // Work in points, fitting the original proportions on US Letter in
  // either orientation, then trim any extra paper beyond a half-inch margin.
  const w = Math.min(ratio > 1 ? 720 : 540, (ratio > 1 ? 540 : 720) * ratio);
  const h = w / ratio;
  const margin = 36;
  const pitch = h / lines;
  // Limit the number of curves for panoramic photos and dense settings.
  const columns = Math.max(1, Math.min(180, Math.round(lines * ratio)));
  const paths = [];
  for (let row = 0; row < lines; row++) {
    const top = Math.floor(row * image.height / lines);
    const bottom = Math.max(top + 1, Math.floor((row + 1) * image.height / lines));
    const y = round(margin + (row + .5) * pitch);
    let path = `M${margin} ${y}`;
    let sign = 1;
    for (let col = 0; col < columns; col++) {
      const left = Math.floor(col * image.width / columns);
      const right = Math.max(left + 1, Math.floor((col + 1) * image.width / columns));
      let sum = 0;
      for (let j = top; j < bottom; j++) {
        for (let i = left; i < right; i++) sum += pixels[j * image.width + i];
      }
      const tone = sum / (255 * (bottom - top) * (right - left));
      const waves = Math.floor(frequency * tone ** (1 / 1.2));
      if (!waves) {
        path += `H${round(margin + (col + 1) * w / columns)}`;
        continue;
      }

      // One cubic per half sine wave. At t=.5 the curve reaches 3/4
      // of the control height. Alternate direction across cell boundaries.
      const height = pitch * amplitude / 100 * tone * 4 / 3;
      const step = w / (columns * waves);
      for (let n = 0; n < waves; n++) {
        const x = margin + col * w / columns + n * step;
        const control = round(y + sign * height);
        path += `C${round(x + .405 * step)} ${control} ${round(x + .595 * step)} ${control} ${round(x + step)} ${y}`;
        sign = -sign;
      }
    }
    paths.push(path);
  }
  return { width: round(w + margin * 2), height: round(h + margin * 2), paths, stroke };
}

export function toSVG({ width, height, paths, stroke }, ink = "#191916") {
  // The file contains only open paths. No embedded image, background,
  // scripts, source filename or metadata from the user's photo.
  const pen = Number((stroke * 72 / 25.4).toFixed(4));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}pt" height="${height}pt" viewBox="0 0 ${width} ${height}">
<g fill="none" stroke="${ink}" stroke-width="${pen}" stroke-linejoin="round" stroke-linecap="round">
${paths.map(path => `<path d="${path}"/>`).join("\n")}
</g>
</svg>`;
}
