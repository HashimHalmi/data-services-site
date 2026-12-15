import { fmt } from "../lib/data";

export function ResultTable({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/60">
          <tr>{headers.map((h) => <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.slice(0, 50).map((r, i) => (
            <tr key={i} className="border-t">
              {r.map((c, j) => <td key={j} className="px-3 py-2 whitespace-nowrap">{typeof c === "number" ? fmt(c) : c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 50 && <p className="px-3 py-2 text-xs text-muted-foreground">Showing 50 of {rows.length} rows.</p>}
    </div>
  );
}
