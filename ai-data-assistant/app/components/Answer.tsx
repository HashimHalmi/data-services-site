import { ResultChart } from "./ResultChart";
import { ResultTable } from "./ResultTable";
import type { Plan, Result } from "../lib/data";

export type Turn = { id: number; question: string; status: "thinking" | "done" | "error"; plan?: Plan; result?: Result; text?: string; error?: string };

export function Answer({ t }: { t: Turn }) {
  return (
    <div className="rounded-2xl border bg-card p-5 space-y-4">
      <p className="font-medium">{t.question}</p>
      {t.status === "thinking" && <p className="text-muted-foreground animate-pulse">Working it out…</p>}
      {t.status === "error" && <p className="rounded-lg bg-red-50 text-red-900 px-4 py-3">{t.error}</p>}
      {t.status === "done" && t.result && t.plan && (
        <>
          <div>
            <h3 className="text-lg font-semibold">{t.plan.title}</h3>
            {t.text && <p className="mt-1">{t.text}</p>}
          </div>
          <ResultChart kind={t.plan.chart} data={t.result.chart} />
          <ResultTable headers={t.result.headers} rows={t.result.rows} />
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">How this was calculated</summary>
            <p className="mt-2">{t.plan.explanation}</p>
            {t.plan.filters?.length > 0 && <p className="mt-1">Filters: {t.plan.filters.map((f) => `${f.column} ${f.op} ${f.value}`).join(", ")}</p>}
          </details>
        </>
      )}
    </div>
  );
}
