import { useState } from "react";
import { req } from "../lib/api";

type Side = { output: string; scores: Record<string, number>; total: number };
type Result = { model: string; ms: number; winner: "crafted" | "original" | "tie"; reason: string; original: Side; crafted: Side };
const CRITERIA = ["relevance", "completeness", "actionability", "accuracy", "clarity"];
const VERDICT = { crafted: "The crafted prompt produced the better answer.", original: "Your original request produced the better answer.", tie: "Both answers were about equally good." };

export default function Compare({ original, prompt, material = "" }: { original: string; prompt: string; material?: string }) {
  const [res, setRes] = useState<Result | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const run = async () => {
    setBusy(true); setErr("");
    try { setRes(await req<Result>("POST", "compare", { original, prompt, material })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const ok = original.trim().length >= 3 && prompt.trim().length > 0;
  return (<div className="space-y-3 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
    <b>Does the crafted prompt beat your original request?</b>
    <p className="text-xs text-zinc-500">Runs both on the AI, then a blind judge scores the two answers. Uses 3 AI calls, so wait a moment between tries.</p>
    <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50" disabled={busy || !ok} onClick={run}>{busy ? "Comparing (this takes a little while)..." : "Compare with my original request"}</button>
    {!ok && <p className="text-xs text-zinc-500">Type your request in the goal box first, so there is something to compare against.</p>}
    {err && <p role="alert" className="text-red-700 dark:text-red-300">{err}</p>}
    {res && <div className="space-y-3">
      <p className="rounded-lg bg-indigo-100 p-2 font-medium text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">{VERDICT[res.winner]}</p>
      {res.reason && <p>{res.reason}</p>}
      <table className="w-full text-left text-xs"><thead><tr><th className="py-1">Criterion (1-5)</th><th>Original</th><th>Crafted</th></tr></thead>
        <tbody>{CRITERIA.map(c => <tr key={c}><td className="py-1 capitalize">{c}</td><td>{res.original.scores[c]}</td><td>{res.crafted.scores[c]}</td></tr>)}
          <tr className="font-semibold"><td className="py-1">Total (out of 25)</td><td>{res.original.total}</td><td>{res.crafted.total}</td></tr></tbody></table>
      <details><summary className="cursor-pointer">Answer to your original request</summary><pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap">{res.original.output}</pre></details>
      <details><summary className="cursor-pointer">Answer to the crafted prompt</summary><pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap">{res.crafted.output}</pre></details>
      <p className="text-xs text-zinc-500">Scored by an AI judge ({res.model}) in {(res.ms / 1000).toFixed(0)}s. Treat it as a useful signal, not proof: judges can be wrong, so read both answers yourself.</p></div>}
  </div>);
}
