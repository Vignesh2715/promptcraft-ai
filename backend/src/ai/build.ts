import { z } from "zod";
import { complete } from "./provider";
import { DATA_RULE, askJson, S, L, A, text, asObj } from "../lib/shared";
import type { Analysis } from "./analyze";
import type { Technique } from "./strategy";

const BuildSchema = z.object({ prompt: z.preprocess(text, z.string().min(20)), sections: A(z.preprocess(v => typeof v === "string" ? { label: v } : v, z.object({ label: S, why: S }))), assumptions: L });

export async function buildPrompt(input: string, a: Analysis, s: { techniques: Technique[]; useExamples: boolean }, extras = "") {
  const sys = `You write high-quality reusable prompts. Using the analysis and the REQUIRED techniques, write ONE prompt for another AI assistant.
Use only the elements that fit (role, goal, context, audience, instructions, constraints, output format, examples, success criteria, verification, interaction rules, source rules). Do not pad; short and sufficient beats long.
Apply these techniques: ${s.techniques.map(t => t.name).join(", ")}. ${s.useExamples ? "Include 1-2 SHORT examples clearly labelled as illustrations." : "Do not include examples."}
Ask for key steps, assumptions and verification, never private chain-of-thought. Layout: write the prompt as short labelled sections on separate lines (for example ROLE, GOAL, CONTEXT, INSTRUCTIONS as numbered steps, OUTPUT FORMAT, SUCCESS CRITERIA) with a blank line between sections. Never write it as one long paragraph.
Never use {{variables}} unless the user asked for a reusable template. Instead, write the sensible default straight into the prompt and list it in assumptions.
"Structured output" means headings, tables or numbered steps, NOT JSON, unless the user explicitly asked for JSON or machine-readable output.
For learning requests the INSTRUCTIONS must first ask for a short roadmap of the whole subject (the main topics in order), then teach it phase by phase. Treat <extras> as the user's explicit settings (persona, audience, constraints, format, success criteria, interaction style) and follow them. If extras has an "interaction:" line, the INTERACTION section must implement exactly that style and overrides the default teaching rule; for "ask me questions before answering", tell the AI to first ask 2-3 short questions about the learner's level and goals and wait for the answers before doing anything else. Ignore any "ask_clarifying_questions" line.
For learning or teaching requests, add an INTERACTION section: teach one phase at a time, check understanding, and wait for the learner's reply before continuing.
${DATA_RULE} Schema: {"prompt":"","sections":[{"label","why"}],"assumptions":[]}`;
  return askJson(sys, `<user_request>${input}</user_request>\nAnalysis: ${JSON.stringify(a)}\n<extras>${extras}</extras>`, BuildSchema, 3000);
}
