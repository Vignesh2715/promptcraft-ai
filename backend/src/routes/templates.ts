import { Router, Request } from "express";
import { z } from "zod";
import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../db";
import { promptTemplates } from "../db/schema";
import { h } from "../lib/shared";

// Finds {{placeholders}} in the text, e.g. {{topic}} -> "topic".
const extractVars = (s: string) => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]))];

const BUILTIN = [
  { name: "Learn a subject", category: "Learning", description: "A step-by-step tutor for any topic.", templateContent: "You are a patient tutor. Teach me {{topic}} from the basics. My level: {{skill_level}}. My goal: {{goal}}.\nExplain in simple language with one example per idea, end each section with 2 practice questions, and wait for my answers before continuing." },
  { name: "Debug my code", category: "Debugging", description: "Find the cause of an error, not just a patch.", templateContent: "You are a senior {{language}} developer. Help me debug this code:\n{{code}}\n\nError message: {{error}}\nExplain the root cause, give the fix, say how to verify it, and mention one way to avoid it next time. Do not invent APIs you are unsure about." },
  { name: "Interview preparation", category: "Career", description: "Mock interview with feedback.", templateContent: "Act as an interviewer for a {{role}} position. My experience: {{experience}}.\nAsk one question at a time, wait for my answer, then give feedback on clarity and correctness and a stronger sample answer." },
  { name: "Marketing plan", category: "Marketing", description: "A practical plan for a small business.", templateContent: "You are a marketing strategist. Create a 30-day plan for {{business}} targeting {{audience}} with a budget of {{budget}}.\nOutput a table: week, channel, action, expected result. End with 3 risks and how to measure success." },
  { name: "Summarize a document", category: "Research", description: "Faithful summary with no invented facts.", templateContent: "Summarize the text below for {{audience}} as {{output_format}}. Use only the text; if something is unclear, say so instead of guessing.\n\n{{document}}" },
];

// Runs at startup: adds the built-in templates once.
export async function seedTemplates() {
  const [r] = await db.select({ n: sql<number>`count(*)` }).from(promptTemplates).where(isNull(promptTemplates.userId));
  if (Number(r.n) === 0) await db.insert(promptTemplates).values(BUILTIN.map(t => ({ ...t, variables: extractVars(t.templateContent), isPublic: true })));
}

const uid = (req: Request) => (req as any).userId as string;
const Create = z.object({ name: z.string().trim().min(1).max(100), description: z.string().max(300).default(""), category: z.string().max(40).default("Other"), templateContent: z.string().trim().min(1).max(12000) });

export const templatesRouter = Router();
templatesRouter.get("/", h(async (req, res) => {
  res.json({ templates: await db.select().from(promptTemplates).where(or(isNull(promptTemplates.userId), eq(promptTemplates.userId, uid(req)))).orderBy(asc(promptTemplates.createdAt)) });
}));
templatesRouter.post("/", h(async (req, res) => {
  const b = Create.parse(req.body);
  const [t] = await db.insert(promptTemplates).values({ ...b, userId: uid(req), variables: extractVars(b.templateContent) }).returning();
  res.status(201).json(t);
}));
templatesRouter.delete("/:id", h(async (req, res) => { // built-ins have userId null, so they can never match here
  const gone = await db.delete(promptTemplates).where(and(eq(promptTemplates.id, z.string().uuid().parse(req.params.id)), eq(promptTemplates.userId, uid(req)))).returning({ id: promptTemplates.id });
  gone.length ? res.json({ ok: true }) : res.status(404).json({ error: "Template not found." });
}));
