import { useEffect, useState } from "react";
import { req } from "../lib/api";
type T = { id: string; userId: string | null; name: string; description: string; category: string; templateContent: string; variables: string[] };

export default function Templates({ onUse }: { onUse: (content: string) => void }) {
  const [items, setItems] = useState<T[] | null>(null); const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null); const [vals, setVals] = useState<Record<string, string>>({});
  const [form, setForm] = useState<{ name: string; description: string; templateContent: string } | null>(null);
  const load = () => req<{ templates: T[] }>("GET", "templates").then(d => setItems(d.templates)).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  // Replace each {{name}} with what you typed; unfilled ones stay visible so you can finish them later.
  const fill = (t: T) => t.templateContent.replace(/\{\{(\w+)\}\}/g, (m, k) => vals[k]?.trim() || m);
  const inp = "w-full rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700";
  const btn = "rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (<div className="space-y-4">
    <div className="flex items-center justify-between"><p className="text-sm text-zinc-600 dark:text-zinc-400">Reusable prompts with blanks like {"{{topic}}"}. Fill the blanks, then open it in the workspace.</p>
      <button className={btn} onClick={() => setForm(form ? null : { name: "", description: "", templateContent: "" })}>{form ? "Cancel" : "New template"}</button></div>
    {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{err}</p>}
    {form && <div className="space-y-2 rounded-xl border border-zinc-300 p-3 dark:border-zinc-700">
      <input className={inp} placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
      <input className={inp} placeholder="Short description (optional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
      <textarea className={inp} rows={5} placeholder="Template text. Use {{variable_name}} for blanks." value={form.templateContent} onChange={e => setForm({ ...form, templateContent: e.target.value })} />
      <button className={btn} disabled={!form.name.trim() || !form.templateContent.trim()} onClick={() => req("POST", "templates", form).then(() => { setForm(null); load(); }).catch(e => setErr(e.message))}>Save template</button></div>}
    <div className="grid gap-3 sm:grid-cols-2">{items?.map(t => <div key={t.id} className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
      <div className="flex justify-between gap-2"><b>{t.name}</b><span className="text-xs text-zinc-500">{t.userId ? "Yours" : t.category}</span></div>
      <p className="text-zinc-600 dark:text-zinc-400">{t.description}</p>
      <div className="flex gap-2"><button className={btn} onClick={() => { setOpen(open === t.id ? null : t.id); setVals({}); }}>{open === t.id ? "Close" : "Use"}</button>
        {t.userId && <button className={btn} onClick={() => window.confirm("Delete this template?") && req("DELETE", "templates/" + t.id).then(load).catch(e => setErr(e.message))}>Delete</button>}</div>
      {open === t.id && <div className="space-y-2">
        {t.variables.map(v => <input key={v} className={inp} placeholder={v.replace(/_/g, " ")} value={vals[v] ?? ""} onChange={e => setVals({ ...vals, [v]: e.target.value })} />)}
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-2 text-xs dark:bg-zinc-900">{fill(t)}</pre>
        <button className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500" onClick={() => onUse(fill(t))}>Open in workspace</button></div>}
    </div>)}</div></div>);
}
