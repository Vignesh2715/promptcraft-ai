import { useEffect, useState } from "react";
import { req } from "../lib/api";
type H = { id: string; promptId: string; title: string; output: string; status: string; modelName: string; responseTimeMs: number | null; createdAt: string };

export default function History({ onOpen }: { onOpen: (id: string) => void }) {
  const [items, setItems] = useState<H[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { req<{ history: H[] }>("GET", "history").then(d => setItems(d.history)).catch(e => setErr(e.message)); }, []);
  return (<div className="space-y-3">
    <p className="text-sm text-zinc-600 dark:text-zinc-400">Your most recent test runs across all saved prompts.</p>
    {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{err}</p>}
    {items?.length === 0 && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">No test runs yet. Save a prompt, open it, and click Run test.</p>}
    {items?.map(h => <details key={h.id} className="rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
      <summary className="cursor-pointer"><b>{h.title}</b> <span className="text-xs text-zinc-500">{new Date(h.createdAt).toLocaleString()} · {h.modelName} · {h.status}{h.responseTimeMs ? ` · ${(h.responseTimeMs / 1000).toFixed(1)}s` : ""}</span></summary>
      <pre className={"mt-2 max-h-72 overflow-auto whitespace-pre-wrap " + (h.status === "ok" ? "" : "text-red-700 dark:text-red-300")}>{h.output}</pre>
      <button className="mt-2 text-xs font-semibold underline" onClick={() => onOpen(h.promptId)}>Open this prompt</button></details>)}
  </div>);
}
