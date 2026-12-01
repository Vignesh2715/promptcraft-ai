import { useState } from "react";
import { req } from "../lib/api";
import type { User } from "./Auth";

export default function Settings({ user, onGone }: { user: User; onGone: () => void }) {
  const [err, setErr] = useState("");
  const exportData = async () => {
    try {
      const r = await fetch("/api/auth/export"); if (!r.ok) throw new Error("Export failed");
      const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = "promptcraft-export.json"; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setErr((e as Error).message); }
  };
  const del = () => { if (window.confirm("Permanently delete your account, prompts, versions and test history? This cannot be undone.")) req("DELETE", "auth/me").then(onGone).catch(e => setErr(e.message)); };
  const box = "space-y-2 rounded-xl border border-zinc-300 p-4 text-sm dark:border-zinc-700";
  const btn = "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
  return (<div className="mx-auto max-w-xl space-y-4">
    {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{err}</p>}
    <div className={box}><b>Account</b><p>{user.name} · {user.email}</p></div>
    <div className={box}><b>Your data</b><p className="text-zinc-600 dark:text-zinc-400">Prompts, versions, test history and your templates are stored in the database. You can download or erase all of it.</p>
      <div className="flex flex-wrap gap-2"><button className={btn} onClick={exportData}>Download my data (JSON)</button>
        <button className={btn + " text-red-700 dark:text-red-300"} onClick={del}>Delete my account and data</button></div></div>
    <div className={box}><b>AI model</b><p className="text-zinc-600 dark:text-zinc-400">The model is set on the server with the AI_MODEL (and optional AI_FAST_MODEL) environment variables, so your API key and model choice are never exposed to the browser.</p></div>
  </div>);
}
