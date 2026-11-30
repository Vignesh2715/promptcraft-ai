import type { Analysis } from "./analyze";
export type Technique = { name: string; why: string };

export function selectStrategy(a: Analysis) {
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
