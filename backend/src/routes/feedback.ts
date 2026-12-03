import { Router } from "express";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { prompts, promptFeedback } from "../db/schema";
import { h } from "../lib/shared";

const Body = z.object({
  rating: z.union([z.literal(1), z.literal(-1)]),
  comment: z.string().max(1000).default(""),
  prompt: z.string().trim().min(1).max(12000),
  originalInput: z.string().max(6000).default(""),
  blueprint: z.string().max(60).default(""),
  promptId: z.string().uuid().nullish(),
});

export const feedbackRouter = Router();
feedbackRouter.post("/", h(async (req, res) => {
  const userId = (req as any).userId as string; const b = Body.parse(req.body);
  if (b.promptId) { // if it points at a saved prompt, that prompt must be yours
    const [p] = await db.select({ id: prompts.id }).from(prompts).where(and(eq(prompts.id, b.promptId), eq(prompts.userId, userId)));
    if (!p) return res.status(404).json({ error: "Prompt not found." });
  }
  const [row] = await db.insert(promptFeedback).values({ userId, promptId: b.promptId ?? null, rating: b.rating, comment: b.comment, originalInput: b.originalInput, promptText: b.prompt, blueprint: b.blueprint }).returning({ id: promptFeedback.id });
  res.status(201).json(row);
}));
