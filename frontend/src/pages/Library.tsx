import { useEffect, useState } from "react";
import { req } from "../lib/api";
type SP = { id: string; title: string; description: string; category: string; tags: string[]; isFavorite: boolean; content: string };
const CATS = ["Learning", "Programming", "Project Building", "Debugging", "Business", "Marketing", "Writing", "Research", "Career", "Productivity", "Data Analysis", "Other"];

export default function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [fav, setFav] = useState(false);
  const [items, setItems] = useState<SP[] | null>(null); const [ed, setEd] = useState<{ id: string; title: string; description: string; tags: string; category: string } | null>(null); const [err, setErr] = useState("");
  const load = () => {
    const p = new URLSearchParams(); if (q) p.set("q", q); if (cat) p.set("category", cat); if (fav) p.set("favorite", "1");
    req<{ prompts: SP[] }>("GET", "prompts?" + p).then(d => { setItems(d.prompts); setErr(""); }).catch(e => setErr(e.message));
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q, cat, fav]); // wait 250ms after typing
  const act = (fn: () => Promise<unknown>) => fn().then(load).catch(e => setErr(e.message));
  const inp = "rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700";
  return (<div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <input className={inp + " flex-1"} placeholder="Search title, text or tags..." value={q} onChange={e => setQ(e.target.value)} />
      <select className={inp} value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{CATS.map(c => <option key={c}>{c}</option>)}</select>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={fav} onChange={e => setFav(e.target.checked)} />Favorites</label></div>
    {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{err}</p>}
    {items && items.length === 0 && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">{q || cat || fav ? "No prompts match your filters." : "No saved prompts yet. Build one in the Prompt Generator and click Save to library."}</p>}
    <div className="grid gap-3 sm:grid-cols-2">{items?.map(p => <div key={p.id} className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
      <div className="flex items-start justify-between gap-2"><b>{p.title}</b>
        <button aria-label="Toggle favorite" onClick={() => act(() => req("PUT", "prompts/" + p.id, { isFavorite: !p.isFavorite }))}>{p.isFavorite ? "★" : "☆"}</button></div>
      <p className="text-xs text-zinc-500">{p.category}{p.tags.length ? " · " + p.tags.join(", ") : ""}</p>
      <p className="line-clamp-3 text-zinc-600 dark:text-zinc-400">{p.content}</p>
      <div className="flex gap-3 text-xs"><button className="font-semibold underline" onClick={() => onOpen(p.id)}>Open</button>
        <button className="underline" onClick={() => setEd({ id: p.id, title: p.title, description: p.description, tags: p.tags.join(", "), category: p.category })}>Edit</button>
        <button className="underline" onClick={() => act(() => req("POST", `prompts/${p.id}/duplicate`))}>Duplicate</button>
        <button className="underline" onClick={() => window.confirm("Delete this prompt and its versions?") && act(() => req("DELETE", "prompts/" + p.id))}>Delete</button></div>
      {ed?.id === p.id && <div className="space-y-2">
        <input className={inp + " w-full"} aria-label="Title" value={ed.title} onChange={e => setEd({ ...ed, title: e.target.value })} />
        <input className={inp + " w-full"} aria-label="Description" placeholder="Description" value={ed.description} onChange={e => setEd({ ...ed, description: e.target.value })} />
        <input className={inp + " w-full"} aria-label="Tags" placeholder="Tags, separated by commas" value={ed.tags} onChange={e => setEd({ ...ed, tags: e.target.value })} />
        <select className={inp + " w-full"} aria-label="Category" value={ed.category} onChange={e => setEd({ ...ed, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
        <div className="flex gap-3 text-xs"><button className="font-semibold underline" disabled={!ed.title.trim()} onClick={() => act(() => req("PUT", "prompts/" + p.id, { title: ed.title.trim(), description: ed.description, category: ed.category, tags: ed.tags.split(",").map(s => s.trim()).filter(Boolean).slice(0, 10) }).then(() => setEd(null)))}>Save</button>
          <button className="underline" onClick={() => setEd(null)}>Cancel</button></div></div>}
    </div>)}</div></div>);
}
