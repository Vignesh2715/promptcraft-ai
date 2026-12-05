import { useEffect, useState } from "react";
type Run = { id: string | number; v?: number; output: string; model: string; status: "ok" | "error"; ms?: number; error?: string };

export default function Playground({ prompt, versionN, onRefine, busy, savedId }: { savedId: string | null; prompt: string; versionN?: number; onRefine: (instruction: string) => void; busy: boolean }) {
  const [input, setInput] = useState(""); const [fb, setFb] = useState("");
  const [runs, setRuns] = useState<Run[]>([]); const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<(string | number)[]>([]); // up to two answers picked for side-by-side view
  const toggle = (id: string | number) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id]);
  // For a saved prompt, load its stored test history from the database.
  useEffect(() => {
    if (!savedId) return;
    fetch(`/api/prompts/${savedId}/tests`).then(r => r.json()).then(d => setRuns((d.tests ?? []).map((t: any) => ({ id: t.id, v: t.versionNumber ?? undefined, output: t.status === "ok" ? t.output : "", model: t.modelName, status: t.status, ms: t.responseTimeMs ?? undefined, error: t.status === "ok" ? undefined : t.output })))).catch(() => {});
  }, [savedId]);

  // Sends the prompt to the real AI through OUR server (the API key never reaches the browser).
  // Every attempt is recorded, including failures, so nothing is ever shown as "tested" when it was not.
  const test = async () => {
    setLoading(true); const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      const r = await fetch(savedId ? `/api/prompts/${savedId}/test` : "/api/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, input }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Test failed");
      setRuns(x => [{ id, v: d.versionNumber ?? versionN, output: d.output, model: d.model, status: "ok", ms: d.ms }, ...x]);
    } catch (e) { setRuns(x => [{ id, v: versionN, output: "", model: "-", status: "error", error: (e as Error).message }, ...x]); }
    finally { setLoading(false); }
  };
  const field = "w-full rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700";
  const btn = "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (<div className="space-y-3 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
    <b>Test playground</b>
    <p className="text-xs text-zinc-500">{savedId ? "Results are saved with this prompt." : "Save the prompt to the library first if you want to keep test history."}</p>
    <textarea className={field} rows={2} value={input} onChange={e => setInput(e.target.value)} placeholder="Optional: extra input to send with the prompt (for example, your code or document text)" />
    <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50" disabled={loading || !prompt} onClick={test}>{loading ? "Running..." : "Run test"}</button>
    {runs.map(r => <div key={r.id} className="space-y-1 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
      {r.status === "ok" && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} />Select to compare</label>}
      <p className="text-xs text-zinc-500">{r.v ? `Version v${r.v}` : "Unsaved edits"} · {r.model} · {r.status}{r.ms ? ` · ${(r.ms / 1000).toFixed(1)}s` : ""}</p>
      {r.error ? <p role="alert" className="text-red-700 dark:text-red-300">{r.error}</p> : <pre className="max-h-72 overflow-auto whitespace-pre-wrap">{r.output}</pre>}</div>)}
    {sel.length === 2 && <div className="space-y-2"><b>Side-by-side answers</b>
      <div className="grid gap-2 sm:grid-cols-2">{runs.filter(r => sel.includes(r.id)).map(r => <div key={r.id}><p className="text-xs font-semibold">{(r.v ? `v${r.v}` : "Unsaved edits") + " · " + r.model}</p><pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-300 p-2 text-xs dark:border-zinc-700">{r.output}</pre></div>)}</div></div>}
    {runs.some(r => r.status === "ok") && <div className="flex gap-2"><input className={field} value={fb} onChange={e => setFb(e.target.value)} placeholder='What was wrong with the answer? e.g. "too technical"' />
      <button className={btn} disabled={busy || fb.trim().length < 2} onClick={() => { onRefine(`The AI answer had this problem: ${fb}. Improve the prompt so the answer fixes it.`); setFb(""); }}>Refine from feedback</button></div>}
  </div>);
}
