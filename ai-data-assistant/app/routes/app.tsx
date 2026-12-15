import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Button } from "../components/ui/button";
import { Answer, type Turn } from "../components/Answer";
import { ResultTable } from "../components/ResultTable";
import { checkPlan, execute, iso, profile, readFile, suggestions, type Dataset, type Plan } from "../lib/data";
import { sampleData } from "../lib/sample";
import { explainResult, planQuestion } from "../server/ai";

export const Route = createFileRoute("/app")({
  head: () => ({ meta: [{ title: "Ask your data" }] }),
  component: AppPage,
});

function AppPage() {
  const [ds, setDs] = useState<Dataset | null>(null);
  const [sheets, setSheets] = useState<Dataset[]>([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(1);

  const open = async (f: File) => {
    setErr(""); setLoading(true);
    try { const all = await readFile(f); setSheets(all); setDs(all[0]); setTurns([]); }
    catch (e) { setErr((e as Error).message); }
    finally { setLoading(false); }
  };

  const ask = async (question: string) => {
    if (!ds || !question.trim()) return;
    const id = nextId.current++;
    const update = (p: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
    setTurns((ts) => [{ id, question, status: "thinking" }, ...ts]);
    setQ("");
    const r = await planQuestion({ data: { question, profile: profile(ds) } });
    if (!r.ok) return update({ status: "error", error: r.error });
    const plan = r.data as Plan;
    if (plan.kind === "unsupported") return update({ status: "error", error: plan.message || "This question can't be answered from the columns in this file." });
    const bad = checkPlan(plan, ds);
    if (bad) return update({ status: "error", error: `${bad}. Try asking with the exact column name.` });
    const result = execute(plan, ds);
    update({ status: "done", plan, result });
    const ex = await explainResult({ data: { question, explanation: plan.explanation, headers: result.headers, rows: result.rows } });
    if (ex.ok) update({ text: ex.data });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-semibold">Ask your data</Link>
          {ds && <Button variant="outline" size="sm" onClick={() => { setDs(null); setTurns([]); }}>Use another file</Button>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        {!ds ? (
          <div className="space-y-4">
            <h1 className="text-3xl font-bold">Upload a spreadsheet</h1>
            <p className="text-muted-foreground">Excel (.xlsx, .xls) or CSV, up to 30 MB. The file is read in your browser. Only column names, a few example values and your question are sent to the AI.</p>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) open(f); }}
              className="block cursor-pointer rounded-2xl border-2 border-dashed border-primary/50 bg-muted/30 p-10 text-center hover:bg-muted/60"
            >
              <span className="block text-lg font-semibold">{loading ? "Reading your file…" : "Choose or drop a file"}</span>
              <input type="file" accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); e.target.value = ""; }} />
            </label>
            <button className="underline text-sm" onClick={() => { setErr(""); setSheets([]); setDs(sampleData()); setTurns([]); }}>No file to hand? Use made-up sample shop data</button>
            {err && <p className="rounded-lg bg-red-50 text-red-900 px-4 py-3">{err}</p>}
          </div>
        ) : (
          <>
            <section className="space-y-3">
              <h1 className="text-2xl font-bold">{ds.name}</h1>
              {sheets.length > 1 && (
                <label className="flex flex-wrap items-center gap-2 text-sm">
                  Sheet:
                  <select className="rounded-md border bg-background px-3 py-2 text-base" value={sheets.indexOf(ds)} onChange={(e) => { setDs(sheets[+e.target.value]); setTurns([]); }}>
                    {sheets.map((s, i) => <option key={s.name} value={i}>{s.name.replace(/^.*\(sheet (.*)\)$/, "$1")} ({s.rows.length} rows)</option>)}
                  </select>
                </label>
              )}
              <p className="text-sm text-muted-foreground">{ds.rows.length.toLocaleString("en-US")} rows · {ds.columns.length} columns: {ds.columns.map((c) => `${c.name} (${c.type})`).join(", ")}</p>
              <details>
                <summary className="cursor-pointer text-sm">Preview the first rows</summary>
                <div className="mt-2">
                  <ResultTable headers={ds.columns.map((c) => c.name)} rows={ds.rows.slice(0, 5).map((r) => ds.columns.map((c) => { const v = r[c.name]; return v == null ? "" : v instanceof Date ? iso(v) : (v as string | number); }))} />
                </div>
              </details>
            </section>
            <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="Ask a question, for example: which store sold the most?" className="flex-1 rounded-lg border bg-background px-4 py-3 text-base" />
              <Button type="submit" size="lg" disabled={!q.trim()}>Ask</Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {suggestions(ds).map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border px-3 py-1.5 text-sm hover:bg-muted">{s}</button>)}
            </div>
            <div className="space-y-4">{turns.map((t) => <Answer key={t.id} t={t} />)}</div>
          </>
        )}
      </main>
    </div>
  );
}
