# AI Engineer résumé

[resume.json](resume.json) on `main` is the source of truth. The dated files in the personal archive are snapshots. Push changes to publish the [PDF](https://jwalk.io/resume) and [JSON](https://jwalk.io/resume.json) together. The JSON is a byte-for-byte copy of this file. Keep private notes out of every field, including custom fields omitted from the PDF.

## Edit the content

- Follow the [JSON Resume schema](https://jsonresume.org/schema). The layout uses `basics`, `work`, `projects`, `skills` and `education`. Keep the most recent entries first. Additional sections need a rendering rule in [build.py](build.py).
- Each `work` entry represents one employer. Its dates cover the full tenure. Use `YYYY-MM` and omit `endDate` for the current employer. Use the latest title for `position`.
- List promotions in `custom.promotionDates` as `YYYY-MM` dates, or omit it. Set `custom.projectsSummary` at the top level for the line above the projects. An education entry shows its `startDate` when it has one. Other renderers may ignore the custom fields.
- Each work highlight becomes a bullet. The renderer supports `**bold**` and `[label](https://example.org/)` in highlights. For each project, describe the product in `description` and the engineering work in `highlights`.
- Keep [layout.docx](template/layout.docx) empty. It supplies page settings and named styles, including the Heading 1 divider. Use LibreOffice Writer to edit its styles.
- Validation uses the local [JSON Resume 1.11.0 schema](schema/schema.json), distributed under the [upstream MIT license](schema/LICENSE). Keep the schema snapshot and the renderer in sync if upgrading.

## Preview and test

Install uv and LibreOffice Writer. On Ubuntu 24.04, the site build uses `libreoffice-writer-nogui` and `fonts-liberation` so Writer can use Liberation Sans for the template's Arial styles. The standard macOS LibreOffice app also works for local previews. Set `SOFFICE` to the executable path if Writer is installed in a nonstandard location.

From the repository root, run the build and regression test.

```sh
uv run --locked resume/build.py
python3 tests/test_resume.py
```

Open the PDF under `docs/assets/pdf/`. Review wrapping and spacing when the text or fonts change. For a one-off editable copy, open the generated `Jackson Walker Resume.docx` in LibreOffice Writer. A rebuild replaces local exports. The PDF contains selectable text and ordinary document metadata. It does not contain a copy of the source JSON.

## Private application copies

Use a separate campaign ID for each posting, including different roles at the same company. First rebuild the current public PDF as above, or pass an approved untagged PDF with `--pdf PATH`.

```sh
uv run --locked resume/application.py
```

Save the returned `campaign` beside the posting in the private application tracker. Use the PDF under `output/pdf/<campaign>/` for the attachment and the `form` links for fields or written answers. To refresh that application's PDF, rerun the command with `--id <campaign>`. Keep the mapping and private exports out of the published site. The generator changes only link targets for the homepage and three games.

To review visits in GA4, open a free-form exploration with **Page location** as the row and **Views** as the value. Filter Page location for `utm_campaign=<campaign>`. The URL includes `utm_source=resume` or `utm_source=form` and `utm_content` names the destination. Game links record a page view on jwalk.io before forwarding to the game. Copy links without opening them to avoid counting your own visits.

These visits can include scanners or forwarded links. Analytics blockers can prevent measurement. A visit cannot establish who clicked, whether a PDF was opened without a click, or whether someone played a game.

## Publishing

The [Pages workflow](../.github/workflows/pages.yml) runs on pushes to `main`. Keep **Settings → Pages → Source** set to **GitHub Actions**.

1. An Ubuntu 24.04 runner builds the résumé and site in one job. On a PDF cache miss, it installs headless LibreOffice Writer and the fonts, then runs the Python build with locked dependencies. The build checks that the export is one tagged page, has the same text in reading order, and preserves the links.
2. With identical résumé files and workflow settings, the job can reuse the PDF and copy the current commit's JSON directly. After Jekyll runs, the workflow checks both files byte for byte and verifies that `/resume` still points to the PDF.
3. If validation or rendering fails, the last successful site stays live. Read the failed step in [Actions](https://github.com/jacksonrgwalker/jacksonrgwalker.github.io/actions), correct the source and push again. For a transient runner error, rerun the failed job.

A failed build also holds back any other site changes in that push. No action writes a commit to the branch.
