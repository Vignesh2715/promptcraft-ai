import { z } from "zod";
import { complete } from "./provider";
import { DATA_RULE, askJson, S, L, A, text, asObj } from "../lib/shared";

const AnalysisSchema = z.object({
  classification: z.preprocess(asObj, z.object({ domain: S, task: S, skill_level: S.transform(v => v.trim() || "Not stated"), goal: S, preferred_output: L })),
  context: z.preprocess(asObj, z.object({ background: S, constraints: L, preferences: L, tech_stack: L })),
  missing: A(z.preprocess(v => typeof v === "string" ? { question: v } : v, z.object({ question: S, options: L.transform(o => o.slice(0, 4)), importance: z.enum(["critical", "optional"]).catch("optional") })))
    .transform(v => v.filter(m => m.question)),
});
export type Analysis = z.output<typeof AnalysisSchema>;

const SYS = `Analyze the user's request. Return classification (domain, task, skill_level, goal, preferred_output), extracted context (background, constraints, preferences, tech_stack) and a list of missing details.
Never invent specifics (target role, tech stack, company, timeline, numbers). A detail is "critical" if the prompt needs it to be specific and the user did not state it; otherwise it is "optional". Typical essentials: interview or career prep: target role and level, tech stack, time until the interview, weakest areas; learning: current level only (skip it if stated, e.g. "from scratch"); building a project: what it should do, tech stack, existing code or from scratch; debugging: language or framework and the expected behaviour (the code and error are pasted into the prompt later, so do not ask for them); system design: expected scale and key features; business or marketing: business type, audience, budget; writing: audience, tone, length. Mark at most 3 details critical (the most important) and the rest optional. Never ask about anything the user already stated. If <extras> contains a "domain:" line, the user picked that category: use it as the domain unless the request clearly contradicts it. For each question give 2-4 short answer options when the answer can be a choice; if it must be free text (a name, or pasted content), leave options empty. If <extras> contains "ask_clarifying_questions: yes", the user wants to be asked: include 2 useful questions about their goal, level or preferences as missing details with importance "critical", even if you could proceed. If <extras> says the user supplied material, they already have it: never ask for it. If skill level is not stated, use "Not stated" (it is usually optional, unless the task is teaching).
${DATA_RULE} Schema: {"classification":{...},"context":{"background","constraints":[],"preferences":[],"tech_stack":[]},"missing":[{"question","options":[],"importance"}]}`;

// Uses the cheap/fast model: this step only needs understanding, not long writing.
export async function analyze(input: string, extras: string) {
  return askJson(SYS, `<user_request>${input}</user_request>\n<extras>${extras}</extras>`, AnalysisSchema, 1200, true);
}

// Plain code, no AI: easy to test. Max 2 questions; the user can always skip.
export function decideClarification(a: Analysis, skip: boolean) {
  const critical = a.missing.filter(m => m.importance === "critical");
  return { needs: !skip && critical.length > 0, questions: critical.slice(0, 3).map(({ question, options }) => ({ question, options })) };
}
