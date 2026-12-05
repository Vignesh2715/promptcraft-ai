import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { users, prompts, promptVersions, promptTests, promptTemplates, promptFeedback, aiUsage } from "../db/schema";
import { h } from "../lib/shared";

// The secret signs login cookies. Production must set JWT_SECRET (a long random string).
if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) throw new Error("JWT_SECRET is required in production");
const secret = process.env.JWT_SECRET || "dev-only-secret";
const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: 7 * 24 * 3600 * 1000 };
const Cred = z.object({ email: z.string().email().max(200).transform(s => s.toLowerCase()), password: z.string().min(8).max(100) });
const pub = (u: { id: string; name: string; email: string }) => ({ id: u.id, name: u.name, email: u.email });
const give = (res: Response, u: { id: string; name: string; email: string }) => res.cookie("token", jwt.sign({ sub: u.id }, secret, { expiresIn: "7d" }), cookieOpts).json(pub(u));

export const authRouter = Router();
authRouter.post("/register", h(async (req, res) => {
  const b = Cred.extend({ name: z.string().trim().min(1).max(80) }).parse(req.body);
  const [u] = await db.insert(users).values({ name: b.name, email: b.email, passwordHash: await bcrypt.hash(b.password, 10) }).onConflictDoNothing().returning();
  if (!u) return res.status(409).json({ error: "That email is already registered." });
  give(res, u);
}));
authRouter.post("/login", h(async (req, res) => {
  const b = Cred.parse(req.body);
  const [u] = await db.select().from(users).where(eq(users.email, b.email));
  if (!u || !(await bcrypt.compare(b.password, u.passwordHash))) return res.status(401).json({ error: "Wrong email or password." });
  give(res, u);
}));
authRouter.post("/logout", (_q, res) => { res.clearCookie("token").json({ ok: true }); });

// Middleware: reads the cookie, proves who the user is. userId comes from the signed cookie, never from the client body.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  try { (req as any).userId = (jwt.verify(req.cookies?.token, secret) as { sub: string }).sub; next(); }
  catch { res.status(401).json({ error: "Please sign in." }); }
}
authRouter.get("/me", requireAuth, h(async (req, res) => {
  const [u] = await db.select().from(users).where(eq(users.id, (req as any).userId));
  if (!u) return res.status(401).json({ error: "Please sign in." });
  res.json(pub(u));
}));

// Privacy controls: download everything we store about you, or delete it all (cascades to prompts, versions, tests).
authRouter.get("/export", requireAuth, h(async (req, res) => {
  const userId = (req as any).userId as string;
  const ps = await db.select().from(prompts).where(eq(prompts.userId, userId)); const ids = ps.map(p => p.id);
  const versions = ids.length ? await db.select().from(promptVersions).where(inArray(promptVersions.promptId, ids)) : [];
  const tests = ids.length ? await db.select().from(promptTests).where(inArray(promptTests.promptId, ids)) : [];
  const templates = await db.select().from(promptTemplates).where(eq(promptTemplates.userId, userId));
  const feedback = await db.select().from(promptFeedback).where(eq(promptFeedback.userId, userId));
  const usage = await db.select().from(aiUsage).where(eq(aiUsage.userId, userId)).limit(5000);
  res.setHeader("Content-Disposition", "attachment; filename=promptcraft-export.json"); res.json({ prompts: ps, versions, tests, templates, feedback, usage });
}));
authRouter.delete("/me", requireAuth, h(async (req, res) => {
  await db.delete(users).where(eq(users.id, (req as any).userId)); res.clearCookie("token").json({ ok: true });
}));
