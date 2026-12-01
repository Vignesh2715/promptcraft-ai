import { z } from "zod";
import { complete } from "./provider";
import { DATA_RULE, askJson, S, L, A, text, asObj } from "../lib/shared";

const ExplainSchema = z.object({ items: A(z.object({ element: S, why: S, customize: S })).refine(a => a.length > 0) });
export async function explain(prompt: string) {
  const sys = `Explain, for a beginner, why each element of this prompt (role, context, instructions, output format, constraints, techniques) is there and what the user could customize. Plain language, no jargon. ${DATA_RULE} Schema: {"items":[{"element","why","customize"}]}`;
  return askJson(sys, `<prompt>${prompt}</prompt>`, ExplainSchema, 1500, true);
}
