import { useEffect, useState } from "react";
import { req } from "./lib/api";
import Auth, { type User } from "./pages/Auth";
import Library from "./pages/Library";
import Templates from "./pages/Templates";
import History from "./pages/History";
import Settings from "./pages/Settings";
import Landing from "./components/Landing";
import Compare from "./components/Compare";
import Feedback from "./components/Feedback";
import SaveTemplate from "./components/SaveTemplate";
import Versions from "./components/Versions";
import Playground from "./components/Playground";

type Gen = { polish?: { issues: string[]; skipped?: boolean }; blueprint?: string; classification: { domain: string; task: string; skill_level: string; goal: string; preferred_output: string[] }; needs_clarification: boolean;
  questions: { question: string; options: string[] }[]; assumptions: string[]; techniques: { name: string; why: string }[]; sections: { label: string; why: string }[]; prompt: string };
type Evalr = { overall: number; criteria: { name: string; score: number; note: string }[]; strengths: string[]; weaknesses: string[]; missing: string[]; improvements: string[] };

type ExplainResult = { items: { element: string; why: string; customize: string }[]; warnings: string[] };
async function api<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch("/api/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d as T;
}
const TECHS = ["Role prompting", "Contextual prompting", "Task decomposition", "Interaction rules", "Structured output", "Constraint-based prompting", "Verification"];
const DOMAINS = ["Education", "Programming", "Career", "Business", "Content & creativity", "Research & analysis", "Productivity", "Other"];
const STARTERS = ["Teach me Python from zero", "Help me debug my React app", "Explain an AI-generated full-stack project and its architecture", "Prepare me for a technical interview", "Create a marketing strategy for my small business", "Write a research prompt about renewable energy"];
const btn = "rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50";
const primary = btn + " bg-indigo-600 text-white hover:bg-indigo-500";
const ghost = btn + " border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800";
const chosen = btn + " border border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500";

export default function App() {
  const [input, setInput] = useState(""); const [advanced, setAdvanced] = useState(false);
  const [adv, setAdv] = useState({ persona: "", audience: "", constraints: "", format: "", success_criteria: "", interaction: "" });
  const [res, setRes] = useState<Gen | null>(null); const [prompt, setPrompt] = useState(""); const [hist, setHist] = useState<string[]>([]);
  const [ev, setEv] = useState<Evalr | null>(null); const [ref, setRef] = useState(""); const [note, setNote] = useState("");
  const [exp, setExp] = useState<ExplainResult | null>(null);
  const [versions, setVersions] = useState<{ n: number; text: string; note: string }[]>([]);
  const [user, setUser] = useState<User | null>(null); const [tab, setTab] = useState<"generator" | "library" | "templates" | "history" | "settings">("generator");
  const [savedId, setSavedId] = useState<string | null>(null); const [showAuth, setShowAuth] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({}); const [picked, setPicked] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState(""); const [askFirst, setAskFirst] = useState(false); const [material, setMaterial] = useState("");
  const [techs, setTechs] = useState<string[]>([]); const [examplesOpt, setExamplesOpt] = useState("auto"); const [quality, setQuality] = useState("thorough");
  const [domain, setDomain] = useState(""); const [customDomain, setCustomDomain] = useState(""); const [saveMsg, setSaveMsg] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => { req<User>("GET", "auth/me").then(setUser).catch(() => {}); }, []); // already signed in?
  const [err, setErr] = useState(""); const [copied, setCopied] = useState(false);

  const run = async (name: string, fn: () => Promise<void>) => { setBusy(name); setErr(""); try { await fn(); } catch (e) { const m = (e as Error).message; setErr(m); if (m === "Please sign in.") { setUser(null); setShowAuth(true); } } finally { setBusy(""); } };
  const buildExtras = () => [domain ? `domain: ${domain === "Other" ? customDomain.trim() : domain}` : "", ...(advanced ? Object.entries(adv).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`) : []), ...(advanced && askFirst ? ["ask_clarifying_questions: yes"] : [])]
    .filter(l => l && !l.endsWith(": ")).join("\n");
  const buildOptions = () => advanced ? { techniques: techs, examples: examplesOpt, quality } : undefined; // Advanced-mode choices
  const regenerate = () => run("gen", async () => {
    const r = await api<Gen>("generate", { input: input + confirmed, extras: buildExtras(), skipClarification: true, material, options: buildOptions() });
    if (!r.prompt) throw new Error("No prompt was returned. Please retry.");
    setRes(r); edit(r.prompt); addVersion(r.prompt, "Regenerated"); setNote("Regenerated from your original request.");
  });
  const generate = (text = input, skip = false, answers = confirmed) => run("gen", async () => {
    if (!user) { setShowAuth(true); throw new Error("Please sign in to build prompts."); }
    const extras = buildExtras();
    const r = await api<Gen>("generate", { input: text + answers, extras, skipClarification: skip, material, options: buildOptions() });
    setRes(r); setPrompt(r.prompt); setHist([]); setEv(null); setNote(""); setExp(null); setSavedId(null); setVersions(r.prompt ? [{ n: 1, text: r.prompt, note: "Generated" }] : []);
  });
  const edit = (p: string) => { setHist(h => [...h, prompt]); setPrompt(p); setEv(null); };
  const addVersion = (text: string, n: string) => setVersions(v => [...v, { n: v.length + 1, text, note: n }]);
  const refineWith = (instruction: string) => run("ref", async () => {
    const r = await api<{ prompt: string; change_summary: string }>("refine", { prompt, instruction: instruction.slice(0, 900) });
    edit(r.prompt); addVersion(r.prompt, r.change_summary); setNote(r.change_summary);
  });
  const categoryFor = (d: string) => { const s = d.toLowerCase(); return /program|software|code/.test(s) ? "Programming" : /educ|learn/.test(s) ? "Learning" : /career/.test(s) ? "Career" : /market/.test(s) ? "Marketing" : /business/.test(s) ? "Business" : /writ|content|creative/.test(s) ? "Writing" : /research|analy/.test(s) ? "Research" : /product/.test(s) ? "Productivity" : "Other"; };
  const save = () => run("save", async () => {
    if (!user) { setTab("library"); setErr("Sign in first, then come back to save."); return; }
    const c = res!.classification;
    const body = { title: input.trim().slice(0, 60) || "Untitled prompt", originalInput: input, content: prompt, niche: c.domain, taskType: c.task, skillLevel: c.skill_level, category: categoryFor(c.domain), changeDescription: versions[versions.length - 1]?.note ?? "Saved" };
    const saved = await req<{ id: string }>(savedId ? "PUT" : "POST", savedId ? "prompts/" + savedId : "prompts", body);
    setSavedId(saved.id); setSaveMsg("Saved!"); setTimeout(() => setSaveMsg(""), 1500);
  });
  const openSaved = (id: string) => run("open", async () => {
    const d = await req<{ prompt: { id: string; originalInput: string; content: string; niche: string; taskType: string; skillLevel: string }; versions: { versionNumber: number; content: string; changeDescription: string }[] }>("GET", "prompts/" + id);
    const p = d.prompt; setInput(p.originalInput); setPrompt(p.content); setSavedId(p.id); setHist([]); setEv(null); setExp(null); setNote("");
    setRes({ classification: { domain: p.niche, task: p.taskType, skill_level: p.skillLevel, goal: "", preferred_output: [] }, needs_clarification: false, questions: [], assumptions: [], techniques: [], sections: [], prompt: p.content });
    setVersions(d.versions.map(v => ({ n: v.versionNumber, text: v.content, note: v.changeDescription }))); setTab("generator");
  });
  const useTemplate = (content: string) => {
    setInput(""); setPrompt(content); setSavedId(null); setHist([]); setEv(null); setExp(null); setNote("");
    setRes({ classification: { domain: "Template", task: "From template", skill_level: "Not stated", goal: "", preferred_output: [] }, needs_clarification: false, questions: [], assumptions: [], techniques: [], sections: [], prompt: content });
    setVersions([{ n: 1, text: content, note: "From template" }]); setTab("generator");
  };
  const exportAs = (ext: "md" | "txt") => {
    const name = (input.trim().slice(0, 40).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "prompt").toLowerCase();
    const body = ext === "md" ? `# ${input.trim().slice(0, 80) || "Prompt"}\n\n${prompt}\n` : prompt;
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" })); const a = document.createElement("a");
    a.href = url; a.download = `${name}.${ext}`; a.click(); URL.revokeObjectURL(url);
  };
  const submitAnswers = () => {
    const a = res!.questions.map(q => ({ q: q.question, a: typed[q.question]?.trim() || picked[q.question] })).filter(x => x.a).map(x => `\n(${x.q} ${x.a})`).join("");
    setConfirmed(a); setTyped({}); setPicked({}); generate(input, true, a); // the goal box is NOT changed; answers travel separately
  };
    const copy = async () => { try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setErr("Copy failed. Select the text and copy manually."); } };

  return (<div className="min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4"><b className="text-lg">PromptCraft AI</b>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <nav className="flex gap-3">{(["generator", "library", "templates", "history", "settings"] as const).map(t => <button key={t} className={tab === t ? "font-semibold underline" : ""} onClick={() => setTab(t)}>{{ generator: "Prompt Generator", library: "Library", templates: "Templates", history: "History", settings: "Settings" }[t]}</button>)}</nav>
        <label className="flex items-center gap-2"><input type="checkbox" checked={advanced} onChange={e => setAdvanced(e.target.checked)} />Advanced mode</label>
        {user && <button className="underline" onClick={() => req("POST", "auth/logout").then(() => { setUser(null); setSavedId(null); })}>Sign out ({user.name})</button>}</div></header>
    <main className="mx-auto max-w-5xl space-y-6 px-4 pb-16">
      {tab === "library" && (user ? <Library onOpen={openSaved} /> : <Auth onDone={setUser} />)}
      {tab === "templates" && (user ? <Templates onUse={useTemplate} /> : <Auth onDone={setUser} />)}
      {tab === "history" && (user ? <History onOpen={openSaved} /> : <Auth onDone={setUser} />)}
      {tab === "settings" && (user ? <Settings user={user} onGone={() => { setUser(null); setSavedId(null); setTab("generator"); }} /> : <Auth onDone={setUser} />)}
      {tab === "generator" && <>
      <section className="py-6 text-center"><h1 className="text-3xl font-bold sm:text-5xl">Turn your ideas into powerful AI prompts.</h1>
        <p className="mx-auto mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">Tell us what you want to accomplish. PromptCraft transforms your idea into a clear, structured, optimized prompt for better AI results.</p>
        <a href="#examples" className="mt-3 inline-block text-sm underline">Explore examples</a></section>
      <section className="space-y-3">
        <textarea aria-label="Your goal" value={input} onChange={e => setInput(e.target.value)} rows={4} placeholder="Describe what you want in plain English..." className="w-full rounded-xl border border-zinc-300 bg-transparent p-3 dark:border-zinc-700" />
        <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-zinc-500">Category (optional):</span>
          {DOMAINS.map(d => <button key={d} aria-pressed={domain === d} className={"rounded-full border px-3 py-1 text-xs " + (domain === d ? "border-indigo-500 bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800")} onClick={() => setDomain(domain === d ? "" : d)}>{d}</button>)}
          {domain === "Other" && <input aria-label="Your own niche" placeholder="Type your own niche" value={customDomain} onChange={e => setCustomDomain(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent p-1 text-xs dark:border-zinc-700" />}</div>
        <div className="flex flex-wrap gap-2">{STARTERS.map(s => <button key={s} className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800" onClick={() => setInput(s)}>{s}</button>)}</div>
        {advanced && <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" checked={askFirst} onChange={e => setAskFirst(e.target.checked)} />Ask me clarifying questions before building the prompt</label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-3"><span className="text-xs text-zinc-500">Always use these techniques:</span>
            {TECHS.map(n => <button key={n} aria-pressed={techs.includes(n)} className={"rounded-full border px-3 py-1 text-xs " + (techs.includes(n) ? "border-indigo-500 bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800")} onClick={() => setTechs(techs.includes(n) ? techs.filter(x => x !== n) : [...techs, n])}>{n}</button>)}</div>
          <select aria-label="Examples in the prompt" value={examplesOpt} onChange={e => setExamplesOpt(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700"><option value="auto">Examples: let PromptCraft decide</option><option value="yes">Examples: always include</option><option value="no">Examples: never include</option></select>
          <select aria-label="Quality check" value={quality} onChange={e => setQuality(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700"><option value="thorough">Quality check: thorough (3 AI calls)</option><option value="fast">Quality check: fast (2 AI calls)</option></select>
          <select aria-label="Interaction style" value={adv.interaction} onChange={e => setAdv({ ...adv, interaction: e.target.value })} className="rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700"><option value="">Prompt's interaction style: let PromptCraft decide</option><option value="teach step by step and wait for my reply">In the prompt: teach step by step</option><option value="answer completely in one response">In the prompt: one complete answer</option><option value="ask me questions before answering">In the prompt: AI asks me questions first</option></select>{(["persona", "audience", "constraints", "format", "success_criteria"] as const).map(k => <input key={k} placeholder={k.replace("_", " ")} value={adv[k]} onChange={e => setAdv({ ...adv, [k]: e.target.value })} className="rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700" />)}</div>}
        <details className="rounded-lg border border-zinc-300 p-2 text-sm dark:border-zinc-700"><summary className="cursor-pointer">Add your own material (optional): a document, code or data for the AI to work on</summary>
          <textarea aria-label="Your material" rows={6} maxLength={7000} value={material} onChange={e => setMaterial(e.target.value)} placeholder="Paste text here. It is added to the prompt exactly as you wrote it, marked as data, and never rewritten by the AI." className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent p-2 font-mono text-xs dark:border-zinc-700" />
          <p className="text-xs text-zinc-500">{material.length} / 7000 characters. For longer text, paste only the part the AI needs.</p></details>
        <button className={primary} disabled={!!busy || input.trim().length < 3} onClick={() => { setConfirmed(""); setPicked({}); setTyped({}); generate(input, false, ""); }}>{busy === "gen" ? "Crafting your prompt..." : "Build my prompt"}</button>
      </section>
      {err && <div role="alert" className="rounded-lg border border-red-400 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{err}</div>}
      {showAuth && !user && <Auth onDone={u => { setUser(u); setShowAuth(false); setErr(""); }} />}
      {res?.needs_clarification && <section className="space-y-3 rounded-xl border border-zinc-300 p-4 dark:border-zinc-700"><b>A quick question first</b>
        {res.questions.map(q => <div key={q.question} className="space-y-2"><p className="text-sm">{q.question}</p>
          {q.options.length > 0 && <div className="flex flex-wrap gap-2">{q.options.map(o => <button key={o} aria-pressed={picked[q.question] === o} className={picked[q.question] === o ? chosen : ghost} onClick={() => { setPicked({ ...picked, [q.question]: picked[q.question] === o ? "" : o }); setTyped({ ...typed, [q.question]: "" }); }}>{o}</button>)}</div>}
          <textarea aria-label={"Answer: " + q.question} rows={2} placeholder={q.options.length ? "...or type your own answer" : "Type your answer (or paste text here)"} value={typed[q.question] ?? ""} onChange={e => { setTyped({ ...typed, [q.question]: e.target.value }); if (e.target.value) setPicked({ ...picked, [q.question]: "" }); }} className="w-full rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700" /></div>)}
        <div className="flex items-center gap-4"><button className={primary} disabled={!!busy || !res.questions.some(q => typed[q.question]?.trim() || picked[q.question])} onClick={submitAnswers}>Continue</button>
        <button className="text-sm underline" onClick={() => generate(input, true)}>Skip, use sensible assumptions</button></div></section>}
      {res && !res.needs_clarification && <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex flex-wrap gap-2 text-xs">{[res.classification.domain, res.classification.task, res.classification.skill_level, res.blueprint ? "Blueprint: " + res.blueprint : ""].filter(Boolean).map(t => <span key={t} className="rounded-full bg-indigo-100 px-2 py-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{t}</span>)}</div>
          <textarea aria-label="Generated prompt" value={prompt} onChange={e => setPrompt(e.target.value)} rows={18} className="w-full rounded-xl border border-zinc-300 bg-transparent p-3 font-mono text-sm dark:border-zinc-700" />
          <div className="flex flex-wrap gap-2">
            <button className={primary} onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
            <button className={ghost} disabled={!hist.length} onClick={() => { setPrompt(hist[hist.length - 1]); setHist(h => h.slice(0, -1)); setEv(null); }}>Undo</button>
            <button className={ghost} disabled={!!busy || input.trim().length < 3} onClick={regenerate}>{busy === "gen" ? "Regenerating..." : "Regenerate"}</button>
            <button className={ghost} disabled={!!busy} onClick={() => run("eval", async () => setEv(await api<Evalr>("evaluate", { prompt })))}>{busy === "eval" ? "Scoring..." : "Evaluate quality"}</button>
            <button className={ghost} disabled={!!busy} onClick={() => run("exp", async () => setExp(await api<ExplainResult>("explain", { prompt })))}>{busy === "exp" ? "Explaining..." : "Explain why it works"}</button>
            <button className={ghost} disabled={!!busy || !prompt} onClick={save}>{saveMsg || (savedId ? "Save changes" : "Save to library")}</button>
            <button className={ghost} disabled={!prompt} onClick={() => exportAs("md")}>Export .md</button>
            <button className={ghost} disabled={!prompt} onClick={() => exportAs("txt")}>Export .txt</button>
          </div>
          <div className="flex gap-2"><input aria-label="Refine" value={ref} onChange={e => setRef(e.target.value)} placeholder='Refine: "make it easier for a beginner", "add examples"...' className="flex-1 rounded-lg border border-zinc-300 bg-transparent p-2 text-sm dark:border-zinc-700" />
            <button className={ghost} disabled={!!busy || ref.trim().length < 2} onClick={() => run("ref", async () => { const r = await api<{ prompt: string; change_summary: string }>("refine", { prompt, instruction: ref }); edit(r.prompt); addVersion(r.prompt, r.change_summary); setNote(r.change_summary); setRef(""); })}>{busy === "ref" ? "Refining..." : "Refine"}</button></div>
          {note && <p className="text-sm text-zinc-600 dark:text-zinc-400">Changed: {note}</p>}
          {exp && <div className="space-y-2 rounded-xl border border-zinc-300 p-3 text-sm dark:border-zinc-700"><b>Why this prompt is effective</b>{exp.warnings.length > 0 && <div className="rounded-lg bg-amber-100 p-2 text-amber-900 dark:bg-amber-950 dark:text-amber-200"><b>Check these first:</b><ul className="list-disc pl-5">{exp.warnings.map(w => <li key={w}>{w}</li>)}</ul></div>}{exp.items.map(x => <p key={x.element}><b>{x.element}:</b> {x.why} <i className="text-zinc-500">Customize: {x.customize}</i></p>)}</div>}
          <SaveTemplate prompt={prompt} defaultName={input.trim().slice(0, 60)} category={categoryFor(res.classification.domain)} />
          <Feedback key={res.prompt} prompt={prompt} originalInput={input + confirmed} promptId={savedId} blueprint={res.blueprint} />
          <Versions versions={versions} onRestore={edit} onSave={() => addVersion(prompt, "Manual edit")} canSave={!!prompt && !versions.some(v => v.text === prompt)} />
          <Playground key={savedId ?? "new"} savedId={savedId} prompt={prompt} versionN={versions.find(v => v.text === prompt)?.n} onRefine={refineWith} busy={!!busy} />
          <Compare original={input + confirmed} prompt={prompt} material={material} />
        </div>
        <aside className="space-y-4 text-sm">
          {prompt !== res.prompt && res.sections.length > 0 && <p className="rounded-lg bg-amber-100 p-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">These notes describe the originally generated version. Click "Explain why it works" for the current prompt.</p>}
          <div><b>Why this prompt works</b>{res.sections.map(s => <p key={s.label} className="mt-1"><b>{s.label}:</b> {s.why}</p>)}</div>
          <div><b>Techniques used</b>{res.techniques.map(t => <p key={t.name} className="mt-1"><b>{t.name}:</b> {t.why}</p>)}</div>
          {res.assumptions.length > 0 && <div><b>Assumptions made</b><ul className="list-disc pl-5">{res.assumptions.map(a => <li key={a}>{a}</li>)}</ul></div>}
          {res.polish && !res.polish.skipped && <div><b>Quality check</b>{res.polish.issues.length > 0 ? <><p>Fixed before showing you:</p><ul className="list-disc pl-5">{res.polish.issues.map(i => <li key={i}>{i}</li>)}</ul></> : <p>Passed with no changes needed.</p>}</div>}
          {ev && <div className="rounded-xl border border-zinc-300 p-3 dark:border-zinc-700"><b>Quality estimate: {ev.overall}/100</b>
            <p className="text-xs text-zinc-500">Rubric 0-4 per criterion. An estimate of prompt quality, not a guarantee of AI output accuracy.</p>
            {ev.criteria.map(c => <p key={c.name} title={c.note}>{c.name}: {c.score}/4</p>)}
            <b className="mt-2 block">Improve</b><ul className="list-disc pl-5">{ev.improvements.map(i => <li key={i}>{i}</li>)}</ul>
            <button className={ghost + " mt-2"} disabled={!!busy} onClick={() => run("ref", async () => { const r = await api<{ prompt: string; change_summary: string }>("refine", { prompt, instruction: ("Apply these improvements: " + ev.improvements.join("; ")).slice(0, 900) }); edit(r.prompt); addVersion(r.prompt, r.change_summary); setNote(r.change_summary); })}>Apply suggestions (one pass)</button></div>}
        </aside></section>}
      {!res && <Landing onPick={t => { setInput(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}</>}
    </main></div>);
}
