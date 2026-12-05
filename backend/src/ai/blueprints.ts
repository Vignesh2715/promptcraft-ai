// A "blueprint" is a proven structure for one kind of task. It is chosen by plain rules (no AI call),
// then handed to the prompt writer so a debugging prompt looks different from a learning or business prompt.
import type { Analysis } from "./analyze";
export type Blueprint = { name: string; sections: string[]; rules: string[] };

const BLUEPRINTS = {
  debug: { name: "Debugging", sections: ["ROLE", "SYMPTOM", "CONTEXT", "INPUT", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "INPUT must have slots for the code, the exact error message, steps to reproduce, expected vs actual behaviour, and the environment or versions.",
    "Tell the AI to rank 2-3 likely causes, identify the root cause (not just a patch), give the smallest fix as a diff, and explain how to verify it.",
    "Forbid rewriting unrelated code or inventing APIs. If essential information is missing, the AI may ask at most 3 short questions first."] },
  review: { name: "Code review", sections: ["ROLE", "CONTEXT", "INPUT", "REVIEW CRITERIA", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "INPUT must have a slot for the code or diff and a line on what it is meant to do.",
    "Review for correctness, security, performance, readability and tests, in that order of importance.",
    "OUTPUT FORMAT: findings grouped by severity (blocker, important, minor), each with the location, why it matters and a concrete fix; then what is done well; then missing tests."] },
  learn: { name: "Learning", sections: ["ROLE", "GOAL", "CONTEXT", "INSTRUCTIONS", "INTERACTION", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "INSTRUCTIONS: first a short roadmap of the whole subject (main topics in order), then teach phase by phase with simple explanations, a worked example and a small exercise per phase.",
    "Match the learner's stated level and use everyday analogies for beginners.",
    "INTERACTION: one phase at a time; check understanding with a question and wait for the reply before moving on."] },
  design: { name: "System design", sections: ["ROLE", "GOAL", "CONTEXT", "REQUIREMENTS", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "REQUIREMENTS: separate functional from non-functional (scale, latency, availability, consistency, cost) and state the assumed numbers.",
    "INSTRUCTIONS: components, data model, APIs, the main request flow, then trade-offs for each key decision, failure modes and how it scales.",
    "OUTPUT FORMAT: headings, a text or Mermaid diagram, and a trade-off table. Forbid generic buzzwords without a reason."] },
  build: { name: "Build a feature or project", sections: ["ROLE", "GOAL", "CONTEXT", "REQUIREMENTS", "INSTRUCTIONS", "OUTPUT FORMAT", "ACCEPTANCE CRITERIA", "VERIFICATION"], rules: [
    "CONTEXT must state the stack and versions, and have an INPUT slot such as [PASTE YOUR EXISTING CODE OR STRUCTURE HERE] when the user has existing code.",
    "INSTRUCTIONS: list assumptions, plan briefly, then build the smallest working version first, then extend. Work file by file.",
    "OUTPUT FORMAT: file tree, complete code per file, how to run it, and tests. ACCEPTANCE CRITERIA must be testable. Cover edge cases, error handling and security basics. Forbid invented libraries or APIs."] },
  career: { name: "Career", sections: ["ROLE", "GOAL", "CONTEXT", "INPUT", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "INPUT must have slots for the user's real background and, if relevant, the job description.",
    "Use the stated target role, level, tech stack, timeline and weak areas. Where one is not stated, add an INPUT slot such as [YOUR TARGET ROLE AND LEVEL], [YOUR TECH STACK], [TIME UNTIL THE INTERVIEW] or [YOUR WEAKEST AREAS] instead of guessing.",
    "For interview prep, the roadmap, the practice questions and the success criteria must cover exactly the same areas (include databases for backend or full-stack roles). Give a plan that fits the stated timeline, then practice questions with model answers that explain trade-offs, and a live-coding strategy.",
    "Never invent experience, employers or numbers. Keep depth controlled: for example 3 questions per area, concise code, trade-offs over buzzwords."] },
  business: { name: "Business strategy", sections: ["ROLE", "GOAL", "CONTEXT", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "CONTEXT: the business, audience, budget and timeline (state sensible assumptions if unknown).",
    "INSTRUCTIONS: analyse the situation first, then give a prioritised plan with actions, owners or channels, expected results and how to measure them, plus the top risks.",
    "OUTPUT FORMAT: a table for the plan. Avoid generic advice; every recommendation must tie to the given context."] },
  research: { name: "Research and analysis", sections: ["ROLE", "GOAL", "CONTEXT", "INPUT", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "INPUT must have a slot for any document or data to analyse; the AI must use only that material and say so when something is not in it.",
    "Separate facts from inference, state uncertainty, never fabricate sources or numbers, and finish with the key findings and open questions."] },
  write: { name: "Writing", sections: ["ROLE", "GOAL", "AUDIENCE AND TONE", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "State the audience, tone, length and structure explicitly, and what the reader should do or feel at the end.",
    "Ask the AI to write the draft, then check it against the brief and fix any gaps before presenting it."] },
  general: { name: "General", sections: ["ROLE", "GOAL", "CONTEXT", "INSTRUCTIONS", "OUTPUT FORMAT", "SUCCESS CRITERIA"], rules: [
    "Make the deliverable concrete and the success criteria testable."] },
} satisfies Record<string, Blueprint>;

// Order matters: the first match wins ("learn system design" is a learning task, not a design task).
export function selectBlueprint(a: Analysis): Blueprint {
  const text = `${a.classification.domain} ${a.classification.task} ${a.classification.goal}`.toLowerCase();
  const has = (...w: string[]) => w.some(x => text.includes(x));
  if (has("debug", "bug", "error", "exception", "crash", "not working", "fix my")) return BLUEPRINTS.debug;
  if (has("code review", "review my", "refactor")) return BLUEPRINTS.review;
  if (has("learn", "teach", "tutor", "course", "explain", "understand", "study")) return BLUEPRINTS.learn;
  if (has("system design", "architecture", "scalab", "database design", "schema design")) return BLUEPRINTS.design;
  if (has("build", "implement", "develop", "code", "program", "app", "api", "website", "backend", "frontend", "full-stack", "feature", "project", "software")) return BLUEPRINTS.build;
  if (has("interview", "resume", "career", "job", "portfolio")) return BLUEPRINTS.career;
  if (has("strategy", "marketing", "business", "market", "sales", "customer", "pricing", "startup")) return BLUEPRINTS.business;
  if (has("research", "analy", "summar", "compare", "report", "document", "literature")) return BLUEPRINTS.research;
  if (has("write", "blog", "post", "email", "copy", "script", "story", "content", "essay")) return BLUEPRINTS.write;
  return BLUEPRINTS.general;
}
