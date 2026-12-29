# jwalk.io

This repository holds the source for [jwalk.io](https://jwalk.io), the personal website of Jackson Walker, a data scientist and AI engineer. The site collects puzzle games, pen plotter drawings, and experiments with simulations, machine learning and running data.

**The code is on the [`gh-pages` branch](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/tree/gh-pages).** This branch holds only this page.

## Where to look

| Path on `gh-pages` | What it holds |
| --- | --- |
| [`docs/`](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/tree/gh-pages/docs) | The Jekyll site: pages, layouts, styles and browser code |
| [`docs/projects/`](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/tree/gh-pages/docs/projects) | One page per project |
| [`resume/`](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/tree/gh-pages/resume) | Résumé content in JSON and the script that builds the PDF |
| [`tests/`](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/tree/gh-pages/tests) | Tests for the interactive projects and the résumé build |

A few projects to start with:

- [SquiggleDraw](https://jwalk.io/projects/PySquiggleDraw) turns a photo into wavy lines a pen plotter can draw.
- [Cities by Roads](https://jwalk.io/projects/cities-by-roads) draws a city using only its streets.
- [Which Line Is Faster?](https://jwalk.io/projects/which-line-is-faster) runs the same grocery rush through two checkout layouts.

## Run it locally

```sh
git clone --branch gh-pages https://github.com/jacksonrgwalker/jacksonrgwalker.github.io.git
```

Then follow the [setup guide](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/blob/gh-pages/README.md#local-jekyll-setup) on `gh-pages`. Pushes to that branch publish the site through GitHub Actions.
