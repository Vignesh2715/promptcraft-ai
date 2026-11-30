import { useState } from "react";
type V = { n: number; text: string; note: string };

// Shows one version's lines; lines missing from the other version get highlighted.
function Pane({ text, other, cls }: { text: string; other: string; cls: string }) {
  const seen = new Set(other.split("\n"));
  return <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-300 p-2 text-xs dark:border-zinc-700">
    {text.split("\n").map((l, i) => <div key={i} className={seen.has(l) ? "" : cls}>{l || " "}</div>)}</pre>;
}

export default function Versions({ versions, onRestore, onSave, canSave }: { versions: V[]; onRestore: (t: string) => void; onSave: () => void; canSave: boolean }) {
  const [a, setA] = useState(1); const [b, setB] = useState(2);
  if (!versions.length) return null;
  const va = versions.find(v => v.n === a), vb = versions.find(v => v.n === b);
  const sel = "rounded border border-zinc-300 bg-transparent p-1 dark:border-zinc-700";
  return (<div className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700">
    <div className="flex items-center justify-between"><b>Version history</b>
      {canSave && <button className="underline" onClick={onSave}>Save current edits as new version</button>}</div>
    <ul className="space-y-1">{versions.map(v => <li key={v.n} className="flex justify-between gap-2"><span>v{v.n}: {v.note}</span>
      <button className="underline" onClick={() => onRestore(v.text)}>Restore</button></li>)}</ul>
    {versions.length > 1 && <>
      <div className="flex flex-wrap items-center gap-2">Compare
        <select className={sel} value={a} onChange={e => setA(+e.target.value)}>{versions.map(v => <option key={v.n} value={v.n}>v{v.n}</option>)}</select>with
        <select className={sel} value={b} onChange={e => setB(+e.target.value)}>{versions.map(v => <option key={v.n} value={v.n}>v{v.n}</option>)}</select>
        <span className="text-xs text-zinc-500">red = only in left, green = only in right</span></div>
      {va && vb && <div className="grid gap-2 sm:grid-cols-2"><Pane text={va.text} other={vb.text} cls="bg-red-100 dark:bg-red-950" /><Pane text={vb.text} other={va.text} cls="bg-green-100 dark:bg-green-950" /></div>}</>}
  </div>);
}
