import { useState } from "react";
import { req } from "../lib/api";
export type User = { id: string; name: string; email: string };

export default function Auth({ onDone }: { onDone: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", email: "", password: "" }); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr("");
    try { onDone(await req<User>("POST", "auth/" + mode, mode === "login" ? { email: f.email, password: f.password } : f)); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const field = "w-full rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700";
  return (<div className="mx-auto max-w-sm space-y-3 rounded-xl border border-zinc-300 p-5 dark:border-zinc-700">
    <b>{mode === "login" ? "Sign in to use your library" : "Create your account"}</b>
    {mode === "register" && <input className={field} placeholder="Name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />}
    <input className={field} type="email" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
    <input className={field} type="password" placeholder="Password (8+ characters)" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
    {err && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{err}</p>}
    <button className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50" disabled={busy} onClick={submit}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
    <button className="text-sm underline" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}</button>
  </div>);
}
