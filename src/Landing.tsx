// Marketing sections shown under the workspace until you build your first prompt.
const EXAMPLES: [string, string][] = [
  ["Learn a programming language", "Teach me Python from zero. I'm a complete beginner."],
  ["Explain a software project", "Explain an AI-generated full-stack project: its architecture, code, APIs, database and why each technology was chosen. I'm a fresher."],
  ["Build an AI application", "Help me build a full-stack AI application step by step."],
  ["Debug code", "Help me debug my React application."],
  ["Prepare for an interview", "Help me prepare for a technical interview."],
  ["Create a marketing strategy", "Create a marketing strategy for my small business."],
  ["Analyze a document", "Analyze this document and summarize the important information."],
  ["Generate research questions", "Write a research prompt about renewable energy."],
];
const STEPS: [string, string][] = [
  ["Describe your goal", "Write what you want in plain English."],
  ["We understand your needs", "PromptCraft detects your topic, task and level."],
  ["Generate your prompt", "A clear, structured prompt is written for you."],
  ["Improve and test it", "Refine it, score it, and try it on a real AI."],
  ["Save and reuse it", "Keep prompts, versions and templates in your library."],
];
const FEATURES: [string, string][] = [
  ["Smart prompt generation", "Turns a rough idea into labelled sections an AI can follow."],
  ["Niche and task detection", "Understands whether you are learning, building, debugging or planning."],
  ["Quality evaluation", "Scores 12 criteria so you know what to improve."],
  ["Refinement and versions", "Change a prompt in plain English and compare versions side by side."],
  ["Test playground", "Run your prompt on a real model and keep the results."],
  ["Library and templates", "Search, favorite and reuse prompts with fill-in blanks."],
];

export default function Landing({ onPick }: { onPick: (text: string) => void }) {
  const card = "rounded-xl border border-zinc-300 p-4 text-sm dark:border-zinc-700";
  const sub = "text-zinc-600 dark:text-zinc-400";
  return (<div className="space-y-12 pt-6">
    <section id="examples" className="space-y-3"><h2 className="text-xl font-semibold">Start from an example</h2>
      <div className="flex flex-wrap gap-2">{EXAMPLES.map(([title, text]) => <button key={title} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800" onClick={() => onPick(text)}>{title}</button>)}</div></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">How it works</h2>
      <ol className="grid gap-3 sm:grid-cols-5">{STEPS.map(([t, d], i) => <li key={t} className={card}><b>{i + 1}. {t}</b><p className={"mt-1 " + sub}>{d}</p></li>)}</ol></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Features</h2>
      <div className="grid gap-3 sm:grid-cols-3">{FEATURES.map(([t, d]) => <div key={t} className={card}><b>{t}</b><p className={"mt-1 " + sub}>{d}</p></div>)}</div></section>
    <section className="space-y-3 text-center"><h2 className="text-xl font-semibold">Start building better prompts.</h2>
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Start building better prompts</button></section>
  </div>);
}
