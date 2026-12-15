# Ask your data

A web app where you upload an Excel or CSV file, ask a question in plain words (English or Russian), and get a short answer, a chart and the table behind it.

## How it works

1. The file is read in the browser (CSV directly, Excel with SheetJS loaded from its official CDN).
2. The server sends Gemini only the column names, a few example values per column and the question.
3. Gemini returns a JSON "plan" (filters, grouping, metric, chart type).
4. The browser checks the plan against the real columns and runs it on the full data, so every number comes from a real calculation.
5. A second Gemini call writes a 1–3 sentence answer using only the numbers in the result table.

## Project layout

- `app/routes/index.tsx` – landing page
- `app/routes/app.tsx` – upload, questions and answers
- `app/server/ai.ts` – server functions that call the Gemini API
- `app/lib/data.ts` – file reading, column types, profiles and plan execution
- `app/lib/sample.ts` – made-up sample shop data for testing
- `app/components/` – answer card, chart and table

Built with TanStack Start, React, TypeScript, Tailwind CSS and Recharts. Deploys to Cloudflare Workers.

## Run locally

Needs Node.js 22.12 or newer.

```sh
npm install
echo "GEMINI_API_KEY=your-key-here" > .dev.vars
npm run dev
```

Set `GEMINI_API_KEY` as an environment variable or secret wherever you host it. Never commit it. Optional: `GEMINI_MODEL`. Without it, the app tries `gemini-3.5-flash-lite`, then `gemini-flash-latest`, then `gemini-3.8-flash`.

Without a key, uploading and previewing files works, and questions show that the AI isn't connected yet.

## Privacy note

On Gemini's free tier, Google may use what is sent to improve its products and human reviewers may read it. Use the paid tier before real customers upload their data.

## Roadmap

- Logins and per-user daily question limits (Supabase)
- Admin panel: users, usage, estimated AI cost, errors
- Payments
