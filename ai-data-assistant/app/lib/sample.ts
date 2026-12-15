import { buildDataset, type Dataset } from "./data";

export function sampleData(): Dataset {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const prods: [string, string, number][] = [
    ["Coffee beans", "Grocery", 9.5], ["Green tea", "Grocery", 6], ["Desk lamp", "Home", 24],
    ["Notebook", "Office", 3.5], ["Headphones", "Electronics", 45], ["Phone case", "Electronics", 12],
  ];
  const stores = ["City Center", "Mall", "Online"];
  const rows: string[][] = [["date", "store", "product", "category", "units", "unit_price", "revenue"]];
  for (let m = 0; m < 18; m++)
    for (let d = 1; d <= 28; d += 3)
      for (const st of stores) {
        const p = prods[Math.floor(rnd() * prods.length)];
        const u = Math.max(1, Math.round((6 + m * 0.45 + (st === "Online" ? 4 : 0) + (m % 12 >= 10 ? 5 : 0)) * (0.6 + rnd() * 0.8)));
        rows.push([
          `${2025 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
          st, p[0], p[1], String(u), String(p[2]), (u * p[2]).toFixed(2),
        ]);
      }
  return buildDataset(rows, "Sample shop sales (made up)");
}
