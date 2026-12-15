import { createServerFn } from "@tanstack/react-start";
import type { Plan, Profile } from "../lib/data";

// Gemini 2.5 models are only served to accounts that used them before, so new keys get 404.
// Try the model set in GEMINI_MODEL first, then current models in order.
const MODELS = () => [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-3.8-flash"].filter(Boolean) as string[];
let workingModel: string | null = null;

type Ok<T> = { ok: true; data: T } | { ok: false; error: string };

async function gemini(prompt: string, json: boolean): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("NO_KEY");
  const list = workingModel ? [workingModel] : MODELS();
  let last: Error = new Error("AI_404");
  for (const model of list) {
    try {
      const text = await callModel(model, key, prompt, json);
      workingModel = model;
      return text;
    } catch (e) {
      last = e as Error;
      if (last.message !== "AI_404") throw last;
      if (workingModel) { workingModel = null; return gemini(prompt, json); }
    }
  }
  throw last;
}

async function callModel(model: string, key: string, prompt: string, json: boolean): Promise<string> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, ...(json ? { responseMimeType: "application/json" } : {}) },
    }),
  });
  if (r.status === 429) throw new Error("BUSY");
  if (!r.ok) {
    const body = await r.text();
    console.error("Gemini error", r.status, model, body.slice(0, 500));
    throw new Error(`AI_${r.status}`);
  }
  const j: any = await r.json();
  return (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
}

const friendly = (e: unknown) => {
  const m = (e as Error)?.message || "";
  if (m === "AI_400" || m === "AI_401" || m === "AI_403") return "The AI key was refused. Check that GEMINI_API_KEY is a valid key from Google AI Studio.";
  if (m === "AI_404") return "None of the Gemini models this app uses are available to this key. Set GEMINI_MODEL to a model listed in Google AI Studio.";
  if (m.startsWith("AI_")) return `The AI request failed (${m.slice(3)}). Please try again in a minute.`;
  if (m === "NO_KEY") return "The AI isn't connected yet. The app owner needs to add a GEMINI_API_KEY secret.";
  if (m === "BUSY") return "The AI is busy or the free limit was reached. Please wait a minute and try again.";
  return "The AI couldn't answer just now. Please try again.";
};

const PLAN_RULES = `You turn a business question about a table into a JSON plan. You never see the full data, only its columns.
Return ONLY JSON with this shape:
{"title": short title in the question's language,
 "kind": "aggregate" (a value per group), "single" (one number), "list" (show matching rows) or "unsupported",
 "filters": [{"column": exact column name, "op": "="|"!="|">"|"<"|">="|"<="|"contains", "value": string}],
 "group_by": exact column name or null,
 "time_bucket": "day"|"week"|"month"|"quarter"|"year" or null (only when group_by is a date column),
 "metric": {"column": exact number column name or null, "agg": "sum"|"avg"|"count"|"min"|"max"|"count_distinct"},
 "sort": "desc"|"asc"|"time",
 "limit": number or null,
 "chart": "bar"|"line"|"pie"|"none",
 "explanation": one plain sentence, in the question's language, saying how the answer is calculated,
 "message": only for unsupported: why, in the question's language}
Rules: use only the column names given, spelled exactly. Dates in filters are YYYY-MM-DD or YYYY-MM. Use "line" for trends over time, "pie" only for 6 or fewer parts of a whole, "bar" otherwise. For "which X is highest" use aggregate, sort desc, limit 10. If the question can't be answered from these columns, use unsupported.`;

export const planQuestion = createServerFn({ method: "POST" })
  .inputValidator((d: { question: string; profile: Profile }) => d)
  .handler(async ({ data }): Promise<Ok<Plan>> => {
    const q = String(data.question || "").slice(0, 500).trim();
    const prof = JSON.stringify(data.profile).slice(0, 20000);
    if (!q) return { ok: false, error: "Please type a question." };
    try {
      const text = await gemini(`${PLAN_RULES}\n\nTable columns:\n${prof}\n\nQuestion: ${q}`, true);
      return { ok: true, data: JSON.parse(text.replace(/^```(json)?|```$/g, "").trim()) as Plan };
    } catch (e) {
      return { ok: false, error: friendly(e) };
    }
  });

export const explainResult = createServerFn({ method: "POST" })
  .inputValidator((d: { question: string; explanation: string; headers: string[]; rows: (string | number)[][] }) => d)
  .handler(async ({ data }): Promise<Ok<string>> => {
    const table = [data.headers, ...(data.rows || []).slice(0, 30)].map((r) => r.join(" | ")).join("\n").slice(0, 6000);
    try {
      const text = await gemini(
        `Answer the question in 1 to 3 short sentences, in the same language as the question, for a busy business owner. Use only numbers that appear in the result table below, rounded sensibly. Don't invent causes or advice.\n\nQuestion: ${String(data.question).slice(0, 500)}\nHow it was calculated: ${String(data.explanation).slice(0, 300)}\nResult table:\n${table}`,
        false,
      );
      return { ok: true, data: text.trim() };
    } catch (e) {
      return { ok: false, error: friendly(e) };
    }
  });
