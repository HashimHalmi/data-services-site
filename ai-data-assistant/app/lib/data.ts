export type ColType = "number" | "date" | "text";
export type Column = { name: string; type: ColType };
export type Cell = string | number | Date | null;
export type Dataset = { name: string; columns: Column[]; rows: Record<string, Cell>[] };

const NA = /^(na|n\/a|null|nan|none|-|—|#n\/a)$/i;

export function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  let s = String(v ?? "").replace(/[\s $€£₸%]/g, "");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
}

export function toDate(v: unknown): Date | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{4})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, 1);
  return null;
}

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function parseCSV(text: string): string[][] {
  text = text.replace(/^\ufeff/, "");
  const nl = text.indexOf("\n");
  const first = nl > 0 ? text.slice(0, nl) : text;
  const dl = [",", ";", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"' && cur === "") q = true;
    else if (c === dl) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = ""; rows.push(row); row = [];
      if (rows.length > 300000) break;
    } else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

export function buildDataset(raw: unknown[][], name: string): Dataset {
  const rows = raw
    .map((r) => r.map((c) => (c instanceof Date ? iso(c) : c == null ? "" : String(c).trim())))
    .filter((r) => r.some((c) => c !== ""));
  if (rows.length < 3) throw new Error("This file has fewer than two rows of data under the header.");
  const width = Math.max(...rows.slice(0, 50).map((r) => r.length));
  let h = rows.findIndex((r) => r.filter((c) => c !== "").length >= Math.max(2, width / 2));
  if (h < 0) h = 0;
  const seen = new Map<string, number>();
  const head = rows[h].map((x, i) => {
    let n = x || `Column ${i + 1}`;
    const k = seen.get(n) ?? 0; seen.set(n, k + 1);
    if (k) n = `${n} (${k + 1})`;
    return n;
  });
  if (head.length < 2) throw new Error("I found only one column. Try saving the file from Excel as CSV UTF-8, or upload the Excel file itself.");
  const body = rows.slice(h + 1);
  const columns: Column[] = head.map((name, j) => {
    const sample = body.map((r) => r[j] ?? "").filter((v) => v !== "" && !NA.test(v)).slice(0, 2000);
    if (sample.length && sample.filter((v) => !isNaN(toNum(v))).length >= 0.95 * sample.length) return { name, type: "number" };
    if (sample.length && sample.filter((v) => toDate(v)).length >= 0.9 * sample.length) return { name, type: "date" };
    return { name, type: "text" };
  });
  const out = body.map((r) => {
    const o: Record<string, Cell> = {};
    columns.forEach((c, j) => {
      const v = r[j] ?? "";
      if (v === "" || NA.test(v)) o[c.name] = null;
      else if (c.type === "number") { const n = toNum(v); o[c.name] = isNaN(n) ? null : n; }
      else if (c.type === "date") o[c.name] = toDate(v);
      else o[c.name] = v;
    });
    return o;
  });
  return { name, columns, rows: out };
}

const SHEETJS = "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";

// Returns every sheet that holds a table, biggest first.
export async function readFile(file: File): Promise<Dataset[]> {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (file.size > 30e6) throw new Error("This file is larger than 30 MB. Please upload a smaller file.");
  if (["csv", "tsv", "txt"].includes(ext)) return [buildDataset(parseCSV(await file.text()), file.name)];
  if (!["xlsx", "xls", "xlsm", "ods"].includes(ext)) throw new Error(`Files ending in .${ext} aren't supported. Upload an Excel (.xlsx, .xls) or CSV file.`);
  let XLSX: any;
  try { XLSX = await import(/* @vite-ignore */ SHEETJS); }
  catch { throw new Error("The Excel reader didn't load. Check your connection and try again, or upload a CSV file."); }
  let wb: any;
  try { wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array", cellDates: true }); }
  catch { throw new Error("This Excel file couldn't be opened. It may be password-protected or damaged."); }
  let lastErr: Error | null = null;
  const out: Dataset[] = [];
  for (const sn of wb.SheetNames) {
    const raw = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" }) as unknown[][];
    try { out.push(buildDataset(raw, wb.SheetNames.length > 1 ? `${file.name} (sheet ${sn})` : file.name)); }
    catch (e) { lastErr = e as Error; }
  }
  if (!out.length) throw lastErr ?? new Error("I couldn't find a table in this workbook.");
  return out.sort((a, b) => b.rows.length * b.columns.length - a.rows.length * a.columns.length);
}

export type Profile = {
  rowCount: number;
  columns: { name: string; type: ColType; examples: string[]; values?: string[]; min?: string; max?: string }[];
};

export function profile(ds: Dataset): Profile {
  return {
    rowCount: ds.rows.length,
    columns: ds.columns.map((c) => {
      const vals = ds.rows.map((r) => r[c.name]).filter((v) => v != null) as Exclude<Cell, null>[];
      const show = (v: Exclude<Cell, null>) => (v instanceof Date ? iso(v) : String(v));
      const p: Profile["columns"][number] = { name: c.name, type: c.type, examples: [...new Set(vals.slice(0, 50).map(show))].slice(0, 4) };
      if (c.type === "text") {
        const u = new Set(vals.map(String));
        if (u.size <= 40) p.values = [...u].slice(0, 40);
      } else if (vals.length) {
        const s = [...vals].sort((a, b) => +a - +b);
        p.min = show(s[0]); p.max = show(s[s.length - 1]);
      }
      return p;
    }),
  };
}

export type Plan = {
  title: string;
  kind: "aggregate" | "single" | "list" | "unsupported";
  filters: { column: string; op: "=" | "!=" | ">" | "<" | ">=" | "<=" | "contains"; value: string }[];
  group_by: string | null;
  time_bucket: "day" | "week" | "month" | "quarter" | "year" | null;
  metric: { column: string | null; agg: "sum" | "avg" | "count" | "min" | "max" | "count_distinct" };
  sort: "desc" | "asc" | "time";
  limit: number | null;
  chart: "bar" | "line" | "pie" | "none";
  explanation: string;
  message?: string;
};

export type Result = { headers: string[]; rows: (string | number)[][]; chart: { label: string; value: number }[]; single?: number };

const bucket = (d: Date, b: Plan["time_bucket"]) => {
  if (b === "year") return String(d.getFullYear());
  if (b === "quarter") return `${d.getFullYear()} Q${Math.floor(d.getMonth() / 3) + 1}`;
  if (b === "day") return iso(d);
  if (b === "week") { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `Week of ${iso(m)}`; }
  return iso(d).slice(0, 7);
};

export function checkPlan(p: Plan, ds: Dataset): string | null {
  const names = new Set(ds.columns.map((c) => c.name));
  for (const f of p.filters || []) if (!names.has(f.column)) return `The plan used a column that doesn't exist: ${f.column}`;
  if (p.group_by && !names.has(p.group_by)) return `The plan used a column that doesn't exist: ${p.group_by}`;
  if (p.metric?.column && !names.has(p.metric.column)) return `The plan used a column that doesn't exist: ${p.metric.column}`;
  const mc = ds.columns.find((c) => c.name === p.metric?.column);
  if (mc && mc.type !== "number" && !["count", "count_distinct"].includes(p.metric.agg)) return `${mc.name} isn't a number column, so it can't be added up.`;
  return null;
}

export function execute(p: Plan, ds: Dataset): Result {
  const col = (n: string) => ds.columns.find((c) => c.name === n)!;
  let rows = ds.rows;
  for (const f of p.filters || []) {
    const c = col(f.column);
    rows = rows.filter((r) => {
      const v = r[f.column];
      if (v == null) return f.op === "!=";
      if (c.type === "number") {
        const a = v as number, b = toNum(f.value);
        return f.op === "=" ? a === b : f.op === "!=" ? a !== b : f.op === ">" ? a > b : f.op === "<" ? a < b : f.op === ">=" ? a >= b : f.op === "<=" ? a <= b : String(a).includes(f.value);
      }
      if (c.type === "date") {
        const a = iso(v as Date), b = f.value.slice(0, 10);
        return f.op === "=" ? a.startsWith(f.value) : f.op === "!=" ? !a.startsWith(f.value) : f.op === ">" ? a > b : f.op === "<" ? a < b : f.op === ">=" ? a >= b : f.op === "<=" ? a <= b : a.includes(f.value);
      }
      const a = String(v).toLowerCase(), b = f.value.toLowerCase();
      return f.op === "=" ? a === b : f.op === "!=" ? a !== b : f.op === "contains" ? a.includes(b) : f.op === ">" ? a > b : f.op === "<" ? a < b : f.op === ">=" ? a >= b : a <= b;
    });
  }
  const m = p.metric || { column: null, agg: "count" };
  const agg = (rs: Record<string, Cell>[]) => {
    if (m.agg === "count" || !m.column) return rs.length;
    const vals = rs.map((r) => r[m.column!]).filter((v) => v != null);
    if (m.agg === "count_distinct") return new Set(vals.map((v) => (v instanceof Date ? iso(v) : String(v)))).size;
    const nums = vals.map(Number).filter((x) => !isNaN(x));
    if (!nums.length) return 0;
    if (m.agg === "sum") return nums.reduce((a, b) => a + b, 0);
    if (m.agg === "avg") return nums.reduce((a, b) => a + b, 0) / nums.length;
    if (m.agg === "min") return Math.min(...nums);
    return Math.max(...nums);
  };
  const mLabel = m.agg === "count" || !m.column ? "Rows" : `${{ sum: "Total", avg: "Average", min: "Lowest", max: "Highest", count_distinct: "Distinct", count: "Count" }[m.agg]} ${m.column}`;
  if (p.kind === "list") {
    let rs = [...rows];
    if (m.column && col(m.column)?.type === "number") rs.sort((a, b) => (p.sort === "asc" ? 1 : -1) * (((a[m.column!] as number) ?? 0) - ((b[m.column!] as number) ?? 0)));
    rs = rs.slice(0, Math.min(p.limit || 20, 100));
    const headers = ds.columns.map((c) => c.name);
    return { headers, rows: rs.map((r) => headers.map((h) => { const v = r[h]; return v == null ? "" : v instanceof Date ? iso(v) : (v as string | number); })), chart: [] };
  }
  if (p.kind === "single" || !p.group_by) {
    const v = agg(rows);
    return { headers: [mLabel], rows: [[v]], chart: [], single: v };
  }
  const g = col(p.group_by);
  const groups = new Map<string, Record<string, Cell>[]>();
  for (const r of rows) {
    const v = r[g.name];
    const k = v == null ? "(empty)" : g.type === "date" ? bucket(v as Date, p.time_bucket || "month") : String(v);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  let list = [...groups.entries()].map(([k, rs]) => ({ label: k, value: agg(rs) }));
  if (p.sort === "time" || g.type === "date") list.sort((a, b) => (a.label < b.label ? -1 : 1));
  else list.sort((a, b) => (p.sort === "asc" ? a.value - b.value : b.value - a.value));
  if (p.limit) list = list.slice(0, Math.min(p.limit, 200));
  return { headers: [g.name, mLabel], rows: list.map((x) => [x.label, x.value]), chart: list.slice(0, 60) };
}

export const fmt = (n: number) =>
  Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function suggestions(ds: Dataset): string[] {
  const num = ds.columns.filter((c) => c.type === "number");
  const date = ds.columns.find((c) => c.type === "date");
  const cats = ds.columns.filter((c) => c.type === "text" && new Set(ds.rows.slice(0, 2000).map((r) => r[c.name])).size <= 30);
  const main = ["revenue", "sales", "amount", "total", "profit", "units", "qty", "quantity"].map((w) => num.find((c) => c.name.toLowerCase().includes(w))).find(Boolean) || num[0];
  const s: string[] = [];
  if (main && cats[0]) s.push(`Which ${cats[0].name} has the highest total ${main.name}?`);
  if (main && date) s.push(`Show total ${main.name} by month`);
  if (main && cats[1]) s.push(`Total ${main.name} by ${cats[1].name}`);
  if (main) s.push(`What is the average ${main.name}?`);
  s.push("How many rows are there?");
  return s.slice(0, 4);
}
