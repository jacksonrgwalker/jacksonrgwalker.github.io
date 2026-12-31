# jwalk.io

This repository holds the source for [jwalk.io](https://jwalk.io), the personal website of Jackson Walker, an AI engineer. The site collects puzzle games, pen plotter drawings, and experiments with simulations and machine learning.

## Where to look

| Path | What it holds |
| --- | --- |
| [`docs/`](docs/) | The Jekyll site: pages, layouts, styles and browser code |
| [`docs/projects/`](docs/projects/) | One page per project |
| [`resume/`](resume/) | Résumé content in JSON and the script that builds the PDF |
| [`tests/`](tests/) | Tests for the interactive projects and the résumé build |

A few projects to start with:

- [SquiggleDraw](https://jwalk.io/projects/PySquiggleDraw) turns a photo into wavy lines a pen plotter can draw.
- [Cities by Roads](https://jwalk.io/projects/cities-by-roads) draws a city using only its streets.
- [Which Line Is Faster?](https://jwalk.io/projects/which-line-is-faster) runs the same grocery rush through two checkout layouts.

## Run it locally

```sh
git clone https://github.com/jacksonrgwalker/jacksonrgwalker.github.io.git
```

Then follow the [setup guide](#local-jekyll-setup) below. Pushes to `main` publish the site through GitHub Actions. The JavaScript tests in `tests/` run first, and a failing test stops the publish. Run them all with `node --test tests/*.test.mjs`.

## Update the résumé

Edit [resume/resume.json](resume/resume.json) on **`main`**, the branch that publishes this site. Commit and push the change. [Publish jwalk.io](.github/workflows/pages.yml) deploys the [PDF](https://jwalk.io/resume) and [machine-readable JSON](https://jwalk.io/resume.json) together. The JSON endpoint exposes the entire source, including fields that the PDF template does not display.

To preview a change or serve a fresh clone locally, install [uv](https://docs.astral.sh/uv/) and LibreOffice Writer. The [résumé guide](resume/README.md) lists the Ubuntu packages and font used in production. Run this from the repository root before starting Jekyll.

```sh
uv run --locked resume/build.py
```

The build writes the website copies to `docs/resume.json` and `docs/assets/pdf/Jackson Walker's Resume.pdf`. It also creates DOCX, Markdown and plain text exports beside the source. Git ignores these generated files.

## Local Jekyll setup

This site uses Jekyll from the `docs/` directory, not the repo root.

### Normal workflow

Run these commands from a fresh shell:

```sh
chruby ruby-3.2.0
chruby

cd docs
bundle install
bundle exec jekyll serve
```

Notes:

- Do not use the system Ruby for this project.
- If `chruby` shows `* ruby-3.2.0`, the right Ruby is active.
- `bundle install` must be run from `docs/` because `docs/Gemfile` is the project's Gemfile.
- Gems install locally under `docs/vendor/bundle` because of `docs/.bundle/config`.

### If `chruby` is not loaded yet

If the `chruby` command is missing in a new shell, load it first:

```sh
source /opt/homebrew/opt/chruby/share/chruby/chruby.sh
```

## SSL / OpenSSL fix

At one point the local Ruby stopped working and `bundle install` failed with an OpenSSL error. The problem was not Bundler itself: the custom `ruby-3.2.0` install had been built against an older Homebrew OpenSSL library that no longer existed.

The failure looked like this:

```text
Could not load OpenSSL.
You must recompile Ruby with OpenSSL support.
```

We fixed it by reinstalling `ruby-3.2.0` and explicitly linking it against Homebrew `openssl@3`.

```sh
sudo xcodebuild -license accept
brew install chruby ruby-install openssl@3
ruby-install ruby 3.2.0 -- --with-openssl-dir="$(brew --prefix openssl@3)"
```

After that, switch back to the custom Ruby and continue with the normal workflow:

```sh
chruby ruby-3.2.0
cd docs
bundle install
bundle exec jekyll serve
```

## Walking logo

`docs/_includes/walker.html` holds the standing pose. `docs/assets/js/walker.js` moves the figure through five poses measured from the original drawings in `docs/assets/img/logo`. It walks one stride when a page opens and keeps walking while the pointer is over it. It stands still for visitors who prefer reduced motion.

If you change the poses or outlines, copy the new standing pose into the include. The test fails when the two differ.

```sh
node --test tests/walker.test.mjs
```

## Market Mood Ring

Open `/projects/marketmoodring.html` on the Jekyll server. The simulation and both models run in a browser worker with no separate build or API. The simulator preserves the original NumPy seed sequence. The browser uses deterministic model initialization and computes Wasserstein distances directly on sorted ten-day samples, so fitted labels can differ from the Python research code.

Run the simulation and model tests from the repository root with Node.js 22.7 or newer.

```sh
node --test tests/marketmoodring.test.mjs
```

## SquiggleDraw

Open `/projects/PySquiggleDraw.html` on the Jekyll server. Choose a photo or try the example of Gus, adjust the drawing, and download an SVG for plotting or a PNG for sharing. The browser handles image decoding, drawing, and export locally. No image service or API key is needed.

The renderer in `docs/assets/js/squiggledraw/drawing.js` adapts [the original Python algorithm](https://github.com/jacksonrgwalker/PySquiggleDraw). It represents each half-wave with a Bézier curve and keeps each row as a single open path for pen plotting.

Run the renderer tests from the repository root with Node.js 22.7 or newer.

```sh
node --test tests/squiggledraw.test.mjs
```

## Cities by Roads

Open `/projects/cities-by-roads.html` on the Jekyll server. The original December 2019 Jupyter notebook contained 13 U.S. city maps. The page pairs a resized San Diego print from that notebook with an excerpt from the [January 2022 website version](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/blob/d97bd298d06efe4feea9c6c730ca062dc1ffdc0a/static/projects/Cities%20By%20Roads.html). The interactive map uses the 2022 coordinates. The print controls, drawing and downloads run locally.

Submitted place names go to [Photon](https://github.com/komoot/photon). Entering decimal latitude and longitude skips that lookup. Custom maps request vector tiles from [OpenFreeMap](https://openfreemap.org/), with up to four concurrent requests and 25 tiles per view. Road coverage varies by zoom level and location. The three example views load directly from `docs/assets/data/cities-by-roads`. These drawings use data from [© OpenStreetMap contributors under the ODbL](https://www.openstreetmap.org/copyright) via OpenFreeMap and [© OpenMapTiles](https://openmaptiles.org/). Keep the attribution on exported prints.

Run the offline tests from the repository root with Node.js 22.7 or newer.

```sh
node --test tests/cities-by-roads*.test.mjs
```

The tile decoder in `docs/assets/js/cities-by-roads/mvt.min.js` bundles `@mapbox/vector-tile@2.0.4`, `@mapbox/point-geometry@1.1.0` and `pbf@4.0.1` using esbuild 0.25.12 with `--bundle --format=esm --minify`. Package links and licenses are in `mvt-licenses.txt`. The only entry point is

```js
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
export function streets(bytes) {
  return new VectorTile(new Pbf(bytes)).layers.transportation;
}
```

## Which Line Is Faster?

Open `/projects/which-line-is-faster.html` on the Jekyll server. The browser simulates a grocery rush with a shared queue and a line at each register. Join both stores at the current time, scrub through the rush, or change the store settings. Reset restores the original example at 12:20 pm.

The model in `docs/assets/js/which-line-is-faster/simulation.js` builds on the August 2023 queueing notebook and March 2025 SimPy checkout experiment. Every comparison reuses the same arrival times and baskets across both layouts. Arrivals stop after one hour, and all remaining shoppers finish. The summary pools individual waits over 100 seeded pairs of rushes. Changing the example with **New rush** leaves this reference sample unchanged.

Run the simulation tests from the repository root with Node.js 22.7 or newer.

```sh
node --test tests/which-line-is-faster.test.mjs
```
