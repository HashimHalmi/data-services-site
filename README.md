# Data services site

Business website for my freelance data analysis services: analysis reports, dashboards and forecast models.

It includes a free data check: visitors upload an Excel (.xlsx, .xls) or CSV file and get a quality score, findings and a monthly chart. Everything runs in the visitor's browser; no file is uploaded.

## Settings

At the top of the last `<script>` in `index.html`:

- `EMAIL` and `TELEGRAM`: shown as direct contact links
- `FORM_ID`: a Formspree form id, so the contact form sends messages to your inbox and Formspree dashboard

## Third-party code

`vendor/xlsx.full.min.js` is SheetJS Community Edition 0.18.5 (Apache 2.0, see `vendor/SHEETJS-LICENSE`), used to read Excel files.

## AI data assistant

The `ai-data-assistant/` folder holds the code of a separate web app: upload an Excel or CSV file, ask a question in plain words, and get an answer with a chart. It is a full-stack TanStack Start app, so it isn't served by GitHub Pages. See its own README to run it.
