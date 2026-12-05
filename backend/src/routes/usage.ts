import { Router } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "../db";
import { aiUsage } from "../db/schema";
import { h } from "../lib/shared";

const totals = async (where: SQL | undefined) => {
  const [r] = await db.select({ calls: sql<number>`count(*)`, input: sql<number>`coalesce(sum(${aiUsage.inputTokens}), 0)`, output: sql<number>`coalesce(sum(${aiUsage.outputTokens}), 0)`, avgMs: sql<number>`coalesce(avg(${aiUsage.durationMs}), 0)` }).from(aiUsage).where(where);
  return { calls: Number(r.calls), inputTokens: Number(r.input), outputTokens: Number(r.output), avgMs: Math.round(Number(r.avgMs)) };
};

export const usageRouter = Router();
usageRouter.get("/", h(async (req, res) => {
  const userId = (req as any).userId as string; const since = new Date(Date.now() - 24 * 3600 * 1000);
  const mine = eq(aiUsage.userId, userId); const recent = and(mine, gte(aiUsage.createdAt, since));
  const byRoute = await db.select({ route: aiUsage.route, calls: sql<number>`count(*)`, tokens: sql<number>`coalesce(sum(${aiUsage.inputTokens} + ${aiUsage.outputTokens}), 0)` }).from(aiUsage).where(recent).groupBy(aiUsage.route);
  res.json({ last24h: await totals(recent), allTime: await totals(mine), byRoute: byRoute.map(r => ({ route: r.route, calls: Number(r.calls), tokens: Number(r.tokens) })) });
}));
