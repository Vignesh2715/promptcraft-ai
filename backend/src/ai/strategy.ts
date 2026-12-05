import type { Analysis } from "./analyze";
export type Technique = { name: string; why: string };

function baseStrategy(a: Analysis) {
  const text = `${a.classification.domain} ${a.classification.task} ${a.classification.goal}`.toLowerCase();
  const has = (...w: string[]) => w.some(x => text.includes(x));
  const t: Technique[] = [{ name: "Role prompting", why: "A fitting expert persona focuses the answer on the right knowledge and tone." }];
  if (a.context.background || a.context.tech_stack.length || a.classification.skill_level !== "Not stated")
    t.push({ name: "Contextual prompting", why: "Your background and skill level stop the AI from guessing what you already know." });
  const complex = has("learn", "teach", "build", "project", "roadmap", "plan", "architecture", "strategy", "course");
  if (complex) t.push({ name: "Task decomposition", why: "Big goals work better as ordered stages than as one giant request." });
  if (has("learn", "teach", "tutor", "course", "explain", "understand"))
    t.push({ name: "Interaction rules", why: "Learning works best one step at a time, with the AI checking your understanding before moving on." });
  if (a.classification.preferred_output.length) t.push({ name: "Structured output", why: "Asking for tables, steps or sections makes the answer easier to use and check." });
  if (a.context.constraints.length) t.push({ name: "Constraint-based prompting", why: "Your limits (length, tools, time...) become explicit rules." });
  if (has("code", "debug", "program", "software", "api", "data", "research", "analy", "math"))
    t.push({ name: "Verification", why: "Asking the AI to check code, facts or calculations catches mistakes." });
  const useExamples = has("write", "draft", "email", "resume", "extract", "classify", "convert", "json", "format", "caption", "post");
  t.push(useExamples
    ? { name: "Few-shot prompting", why: "A short example shows the exact style or format you expect." }
    : { name: "Zero-shot prompting", why: "The task is clear enough that examples would only add noise." });
  return { techniques: t, useExamples };
}

// What the user can set in Advanced mode.
export type GenerateOptions = { techniques: string[]; examples: "auto" | "yes" | "no"; quality: "thorough" | "fast" };
export const DEFAULT_OPTIONS: GenerateOptions = { techniques: [], examples: "auto", quality: "thorough" };

const WHY: Record<string, string> = {
  "Role prompting": "A fitting expert persona focuses the answer on the right knowledge and tone.",
  "Contextual prompting": "Your background and skill level stop the AI from guessing what you already know.",
  "Task decomposition": "Big goals work better as ordered stages than as one giant request.",
  "Interaction rules": "Learning works best one step at a time, with the AI checking your understanding before moving on.",
  "Structured output": "Asking for tables, steps or sections makes the answer easier to use and check.",
  "Constraint-based prompting": "Your limits (length, tools, time...) become explicit rules.",
  "Verification": "Asking the AI to check code, facts or calculations catches mistakes.",
  "Few-shot prompting": "A short example shows the exact style or format you expect.",
  "Zero-shot prompting": "The task is clear enough that examples would only add noise.",
};

// The automatic choice first, then the user's choices on top of it.
export function selectStrategy(a: Analysis, o: GenerateOptions = DEFAULT_OPTIONS) {
  const base = baseStrategy(a);
  let t = base.techniques.filter(x => x.name !== "Few-shot prompting" && x.name !== "Zero-shot prompting");
  for (const name of o.techniques) if (WHY[name] && name !== "Few-shot prompting" && name !== "Zero-shot prompting" && !t.some(x => x.name === name)) t.push({ name, why: "You chose this technique. " + WHY[name] });
  let useExamples = base.useExamples;
  if (o.examples === "yes" || (o.examples === "auto" && o.techniques.includes("Few-shot prompting"))) useExamples = true;
  if (o.examples === "no") useExamples = false;
  const chosen = o.examples !== "auto" ? "You chose this setting. " : "";
  t = [...t, useExamples ? { name: "Few-shot prompting", why: chosen + WHY["Few-shot prompting"] } : { name: "Zero-shot prompting", why: chosen + WHY["Zero-shot prompting"] }];
  return { techniques: t, useExamples };
}
