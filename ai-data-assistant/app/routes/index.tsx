import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "../components/ui/button";

export const Route = createFileRoute("/")({
  component: Index,
});

const steps = [
  ["Upload your spreadsheet", "Excel or CSV from your shop, accounting or CRM system."],
  ["Ask in plain words", "In English or Russian, for example: which product brought the most revenue last quarter?"],
  ["Get the answer", "A short answer, a chart and the table behind it, so you can check every number."],
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <span className="font-semibold">Ask your data</span>
          <Button asChild size="sm"><Link to="/app">Try it</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4">
        <section className="py-16 md:py-24 max-w-2xl">
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">Ask your spreadsheet a question. Get the answer in seconds.</h1>
          <p className="mt-4 text-lg text-muted-foreground">No formulas and no pivot tables. Upload a file, type your question, and see the answer with a chart.</p>
          <div className="mt-8 flex gap-3">
            <Button asChild size="lg"><Link to="/app">Try it with your file</Link></Button>
          </div>
        </section>
        <section className="grid gap-6 md:grid-cols-3 pb-16">
          {steps.map(([t, d], i) => (
            <div key={t} className="rounded-2xl border p-6">
              <span className="inline-grid place-items-center w-9 h-9 rounded-full bg-primary text-primary-foreground font-semibold">{i + 1}</span>
              <h2 className="mt-3 font-semibold text-lg">{t}</h2>
              <p className="mt-1 text-muted-foreground">{d}</p>
            </div>
          ))}
        </section>
        <section className="rounded-2xl bg-muted/50 p-6 mb-16">
          <h2 className="font-semibold text-lg">Your data stays with you</h2>
          <p className="mt-1 text-muted-foreground">Your file is read inside your browser. The AI only sees the column names, a few example values and your question, and every number in the answer is calculated from your full file.</p>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-muted-foreground">© 2026 Mohammad Hashim Halimi</div>
      </footer>
    </div>
  );
}
