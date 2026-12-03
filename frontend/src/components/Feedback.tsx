import { useState } from "react";
import { req } from "../lib/api";

export default function Feedback({ prompt, originalInput, promptId, blueprint }: { prompt: string; originalInput: string; promptId: string | null; blueprint?: string }) {
  const [rating, setRating] = useState<1 | -1 | null>(null); const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle"); const [err, setErr] = useState("");
  const send = async () => {
    if (!rating) return; setState("sending"); setErr("");
    try { await req("POST", "feedback", { rating, comment, prompt, originalInput, blueprint: blueprint ?? "", promptId }); setState("sent"); }
    catch (e) { setErr((e as Error).message); setState("idle"); }
  };
  if (state === "sent") return <p className="text-sm text-zinc-600 dark:text-zinc-400">Thanks for the feedback!</p>;
  const pick = (r: 1 | -1) => "rounded-lg border px-3 py-1 text-sm " + (rating === r ? "border-indigo-600 bg-indigo-600 text-white" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800");
  return (<div className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
    <div className="flex items-center gap-2"><span>Was this prompt useful?</span>
      <button aria-label="Thumbs up" aria-pressed={rating === 1} className={pick(1)} onClick={() => setRating(1)}>👍</button>
      <button aria-label="Thumbs down" aria-pressed={rating === -1} className={pick(-1)} onClick={() => setRating(-1)}>👎</button></div>
    {rating && <div className="space-y-2">
      <textarea aria-label="Feedback comment" rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder={rating === -1 ? "What was wrong? (optional)" : "What worked well? (optional)"} className="w-full rounded-lg border border-zinc-300 bg-transparent p-2 dark:border-zinc-700" />
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50" disabled={state === "sending"} onClick={send}>{state === "sending" ? "Sending..." : "Send feedback"}</button></div>}
    {err && <p role="alert" className="text-red-700 dark:text-red-300">{err}</p>}
  </div>);
}
