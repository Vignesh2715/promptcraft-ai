import { Router, Request } from "express";
import { z } from "zod";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "../db";
import { prompts, promptVersions, promptTests } from "../db/schema";
import { AIError, complete, modelName, provider } from "../ai/provider";
import { h } from "../lib/shared";

const CATEGORIES = ["Learning", "Programming", "Project Building", "Debugging", "Business", "Marketing", "Writing", "Research", "Career", "Productivity", "Data Analysis", "Other"] as const;
const Fields = z.object({ title: z.string().trim().min(1).max(120), description: z.string().max(500), originalInput: z.string().max(4000), content: z.string().trim().min(1).max(12000),
  niche: z.string().max(100), taskType: z.string().max(100), skillLevel: z.string().max(50), category: z.enum(CATEGORIES), tags: z.array(z.string().trim().min(1).max(30)).max(10), isFavorite: z.boolean(), changeDescription: z.string().max(200) });
const Create = Fields.partial().required({ title: true, content: true });
const Update = Fields.partial();
const Id = z.string().uuid();
const uid = (req: Request) => (req as any).userId as string;
// EVERY query uses this: a prompt is only found if it belongs to the signed-in user (ownership protection).
const owned = (id: string, userId: string) => and(eq(prompts.id, id), eq(prompts.userId, userId));
const notFound = { error: "Prompt not found." };

export const libraryRouter = Router();

libraryRouter.get("/", h(async (req, res) => {
  const { q = "", category, favorite } = req.query as Record<string, string | undefined>;
  const like = "%" + q.slice(0, 100).replace(/[%_\\]/g, "\\$&") + "%";
  const rows = await db.select().from(prompts).where(and(eq(prompts.userId, uid(req)),
    category ? eq(prompts.category, category) : undefined,
    favorite === "1" ? eq(prompts.isFavorite, true) : undefined,
    q ? or(ilike(prompts.title, like), ilike(prompts.description, like), ilike(prompts.content, like), sql`array_to_string(${prompts.tags}, ' ') ilike ${like}`) : undefined,
  )).orderBy(desc(prompts.updatedAt)).limit(100);
  res.json({ prompts: rows });
}));

libraryRouter.get("/:id", h(async (req, res) => {
  const id = Id.parse(req.params.id);
  const [p] = await db.select().from(prompts).where(owned(id, uid(req)));
  if (!p) return res.status(404).json(notFound);
  res.json({ prompt: p, versions: await db.select().from(promptVersions).where(eq(promptVersions.promptId, id)).orderBy(promptVersions.versionNumber) });
}));

libraryRouter.post("/", h(async (req, res) => {
  const { changeDescription = "Saved", ...f } = Create.parse(req.body);
  const row = await db.transaction(async tx => { // transaction = both inserts succeed or neither does
    const [p] = await tx.insert(prompts).values({ ...f, userId: uid(req) }).returning();
    await tx.insert(promptVersions).values({ promptId: p.id, versionNumber: 1, content: p.content, changeDescription });
    return p;
  });
  res.status(201).json(row);
}));

libraryRouter.put("/:id", h(async (req, res) => {
  const id = Id.parse(req.params.id); const { changeDescription = "Edited", ...f } = Update.parse(req.body);
  const row = await db.transaction(async tx => {
    const [cur] = await tx.select().from(prompts).where(owned(id, uid(req)));
    if (!cur) return null;
    const [upd] = await tx.update(prompts).set({ ...f, updatedAt: new Date() }).where(owned(id, uid(req))).returning();
    if (f.content !== undefined && f.content !== cur.content) { // new text => new version
      const [m] = await tx.select({ n: sql<number>`coalesce(max(${promptVersions.versionNumber}), 0)` }).from(promptVersions).where(eq(promptVersions.promptId, id));
      await tx.insert(promptVersions).values({ promptId: id, versionNumber: Number(m.n) + 1, content: f.content, changeDescription });
    }
    return upd;
  });
  row ? res.json(row) : res.status(404).json(notFound);
}));

libraryRouter.post("/:id/duplicate", h(async (req, res) => {
  const id = Id.parse(req.params.id);
  const row = await db.transaction(async tx => {
    const [cur] = await tx.select().from(prompts).where(owned(id, uid(req)));
    if (!cur) return null;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = cur;
    const [p] = await tx.insert(prompts).values({ ...rest, title: `${cur.title} (copy)`.slice(0, 120), isFavorite: false }).returning();
    await tx.insert(promptVersions).values({ promptId: p.id, versionNumber: 1, content: p.content, changeDescription: "Duplicated" });
    return p;
  });
  row ? res.status(201).json(row) : res.status(404).json(notFound);
}));

libraryRouter.delete("/:id", h(async (req, res) => {
  const gone = await db.delete(prompts).where(owned(Id.parse(req.params.id), uid(req))).returning({ id: prompts.id });
  gone.length ? res.json({ ok: true }) : res.status(404).json(notFound);
}));

// Runs the prompt on the real AI and SAVES the result (or the failure) under this prompt.
libraryRouter.post("/:id/test", h(async (req, res) => {
  const id = Id.parse(req.params.id); const b = z.object({ prompt: z.string().trim().min(1).max(12000), input: z.string().max(4000).default("") }).parse(req.body);
  const [cur] = await db.select().from(prompts).where(owned(id, uid(req)));
  if (!cur) return res.status(404).json(notFound);
  const [ver] = await db.select().from(promptVersions).where(and(eq(promptVersions.promptId, id), eq(promptVersions.content, b.prompt))).limit(1); // links the run to a version if the text matches one
  const base = { promptId: id, promptVersionId: ver?.id ?? null, modelProvider: provider(), modelName: modelName(), input: b.input };
  const t0 = Date.now();
  try {
    const output = await complete("You are a helpful assistant.", b.input ? `${b.prompt}\n\n${b.input}` : b.prompt, 2000);
    const ms = Date.now() - t0; const [row] = await db.insert(promptTests).values({ ...base, output, status: "ok", responseTimeMs: ms }).returning();
    res.json({ id: row.id, output, model: base.modelName, status: "ok", ms, versionNumber: ver?.versionNumber ?? null });
  } catch (e) {
    await db.insert(promptTests).values({ ...base, output: e instanceof AIError ? e.message : "Test failed", status: "error", responseTimeMs: Date.now() - t0 });
    throw e;
  }
}));

libraryRouter.get("/:id/tests", h(async (req, res) => {
  const id = Id.parse(req.params.id);
  const [cur] = await db.select().from(prompts).where(owned(id, uid(req)));
  if (!cur) return res.status(404).json(notFound);
  const tests = await db.select({ id: promptTests.id, output: promptTests.output, modelName: promptTests.modelName, status: promptTests.status, responseTimeMs: promptTests.responseTimeMs, createdAt: promptTests.createdAt, versionNumber: promptVersions.versionNumber })
    .from(promptTests).leftJoin(promptVersions, eq(promptTests.promptVersionId, promptVersions.id)).where(eq(promptTests.promptId, id)).orderBy(desc(promptTests.createdAt)).limit(50);
  res.json({ tests });
}));

// History page: your most recent test runs across all prompts.
export const historyRouter = Router();
historyRouter.get("/", h(async (req, res) => {
  const rows = await db.select({ id: promptTests.id, promptId: prompts.id, title: prompts.title, output: promptTests.output, status: promptTests.status, modelName: promptTests.modelName, responseTimeMs: promptTests.responseTimeMs, createdAt: promptTests.createdAt })
    .from(promptTests).innerJoin(prompts, eq(promptTests.promptId, prompts.id)).where(eq(prompts.userId, uid(req))).orderBy(desc(promptTests.createdAt)).limit(50);
  res.json({ history: rows });
}));
