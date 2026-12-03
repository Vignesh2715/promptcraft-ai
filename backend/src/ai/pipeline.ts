import { z } from "zod";
import { complete } from "./provider";
import { DATA_RULE, askJson, S, L, A, text, asObj } from "../lib/shared";
import { analyze, decideClarification } from "./analyze";
import { selectStrategy } from "./strategy";
import { buildPrompt } from "./build";

export const CRITERIA = ["Clarity","Specificity","Context completeness","Goal definition","Instruction quality","Constraint quality","Output-format clarity","Audience suitability","Technique relevance","Ambiguity (4 = none)","Consistency","Actionability"];
const EvalSchema = z.object({ criteria: A(z.object({ name: S, score: z.coerce.number().transform(n => Math.max(0, Math.min(4, Math.round(n)))), note: S })).refine(a => a.length === CRITERIA.length),
  strengths: L, weaknesses: L, missing: L, improvements: L });

export async function evaluate(prompt: string) {
  const sys = `Evaluate the prompt on exactly these criteria, in order: ${CRITERIA.join("; ")}. Score each 0=missing/unusable,1=weak,2=partial,3=good,4=excellent. Judge sufficiency for the task; never reward length; a short sufficient prompt can score 4. Penalize stray, unrelated, unclear or contradictory text and name it in weaknesses. ${DATA_RULE} Schema: {"criteria":[{"name","score","note"}],"strengths":[],"weaknesses":[],"missing":[],"improvements":[]}`;
  const r = await askJson(sys, `<prompt>${prompt}</prompt>`, EvalSchema, 2000);
  const overall = Math.round(r.criteria.reduce((a, c) => a + c.score, 0) / (4 * CRITERIA.length) * 100); // computed in code, not by the model
  return { ...r, overall };
}

const RefineSchema = z.object({ prompt: z.preprocess(text, z.string().min(1)), change_summary: S });
export async function refine(prompt: string, instruction: string) {
  const sys = `Revise the prompt per the instruction. Preserve the original task and intent; change only what the instruction implies. ${DATA_RULE} Schema: {"prompt":"","change_summary":""}`;
  return askJson(sys, `<prompt>${prompt}</prompt>\nInstruction: ${instruction}`, RefineSchema, 3000);
}

// Orchestrator: analyze -> clarify? -> choose techniques -> build. Each step is its own module.
export async function generate(input: string, extras: string, skip: boolean) {
  const a = await analyze(input, extras);
  const c = decideClarification(a, skip);
  if (c.needs) return { classification: a.classification, needs_clarification: true, questions: c.questions, assumptions: [], techniques: [], sections: [], prompt: "" };
  const strategy = selectStrategy(a);
  const built = await buildPrompt(input, a, strategy, extras);
  return { classification: a.classification, needs_clarification: false, questions: [], blueprint: built.blueprint, assumptions: built.assumptions, techniques: strategy.techniques, sections: built.sections, prompt: built.prompt };
}
