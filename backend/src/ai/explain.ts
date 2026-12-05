import { splitMaterial } from "../lib/material";
import { z } from "zod";
import { complete } from "./provider";
import { DATA_RULE, askJson, S, L, A, text, asObj } from "../lib/shared";

const ExplainSchema = z.object({ items: A(z.object({ element: S, why: S, customize: S })).refine(a => a.length > 0), warnings: L });
export async function explain(prompt: string) {
  prompt = splitMaterial(prompt).body;
  const sys = `Explain, for a beginner, why each element of this prompt (role, context, instructions, output format, constraints, techniques) is there and what the user could customize. Plain language, no jargon. Be honest, not flattering: first check the prompt for stray, unrelated, unclear, duplicated or contradictory text (for example a random word or a line that does not belong). List each problem in "warnings" (quote the problem text briefly) and do NOT praise or explain a part that does not make sense; say it should be fixed. If nothing is wrong, warnings is an empty list. ${DATA_RULE} Schema: {"items":[{"element","why","customize"}],"warnings":[]}`;
  return askJson(sys, `<prompt>${prompt}</prompt>`, ExplainSchema, 1500, true);
}
