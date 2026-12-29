import { createDrawing, toSVG } from "./drawing.js";

let source;
self.onmessage = ({ data: { image, settings, ink } }) => {
  if (image) source = image;
  const svg = toSVG(createDrawing(source, settings), ink);
  self.postMessage(new Blob([svg], { type: "image/svg+xml" }));
};
