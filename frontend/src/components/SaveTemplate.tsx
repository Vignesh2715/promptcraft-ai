import { useState } from "react";
import { req } from "../lib/api";
import { slotsToVariables } from "../lib/slots";

export default function SaveTemplate({ prompt, defaultName, category }: { prompt: string; defaultName: string; category: string }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState(defaultName); const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const content = slotsToVariables(prompt); const hasSlots = content !== prompt;
  const save = async () => {
    setBusy(true); setErr("");
    try { await req("POST", "templates", { name: name.trim(), description, category, templateContent: content }); setMsg("Template saved. Find it under Templates."); setOpen(false); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const field = "w-full rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700";
  return (<div className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
    <div className="flex items-center gap-3"><button className="rounded-lg border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800" onClick={() => { setOpen(!open); setMsg(""); }}>Save as template</button>
      {msg && <span className="text-zinc-600 dark:text-zinc-400">{msg}</span>}</div>
    {open && <div className="space-y-2">
      <input className={field} aria-label="Template name" placeholder="Template name" value={name} onChange={e => setName(e.target.value)} />
      <input className={field} aria-label="Template description" placeholder="Short description (optional)" value={description} onChange={e => setDescription(e.target.value)} />
      {hasSlots && <p className="text-xs text-zinc-500">Your [PASTE ...] slots become fill-in blanks like {"{{code}}"} that you complete on the Templates page.</p>}
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50" disabled={busy || !name.trim()} onClick={save}>{busy ? "Saving..." : "Save template"}</button></div>}
    {err && <p role="alert" className="text-red-700 dark:text-red-300">{err}</p>}
  </div>);
}
