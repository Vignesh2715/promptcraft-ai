import express, { NextFunction, Request, Response } from "express";
import { z } from "zod";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import { authRouter, requireAuth } from "./routes/auth";
import { libraryRouter, historyRouter } from "./routes/library";
import { templatesRouter } from "./routes/templates";
import { feedbackRouter } from "./routes/feedback";
import { AIError, complete, modelName, aiConfigured } from "./ai/provider";
import { generate, evaluate, refine } from "./ai/pipeline";
import { explain } from "./ai/explain";
import { compare } from "./ai/compare";

const app = express();
const webDist = fileURLToPath(new URL("../../frontend/dist", import.meta.url)); // the built website
app.disable("x-powered-by");
// On Render the app sits behind a proxy. Trust it so req.ip is the real visitor (needed for the login rate limit).
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use((_q, res, next) => { // basic security headers
  res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("X-Frame-Options", "DENY"); res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'");
  if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000");
  next();
});
app.use(express.json({ limit: "50kb" }));
app.use(cookieParser());

const hits = new Map<string, number[]>(); // in-memory; use Redis if you run several servers
// Per-user limit for AI routes (signed-in user id), per-IP limit for login/register.
const limit = (max: number) => (req: Request, res: Response, next: NextFunction) => {
  const key = req.originalUrl.split("?")[0] + ":" + ((req as any).userId ?? req.ip ?? "x"), now = Date.now(), w = (hits.get(key) ?? []).filter(t => now - t < 60000);
  if (w.length >= max) return res.status(429).json({ error: "Too many requests. Try again in a minute." });
  hits.set(key, [...w, now]); next();
};
app.use(["/api/auth/login", "/api/auth/register"], limit(10));

const wrap = (fn: (req: Request) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req).then(d => res.json(d)).catch(next);
const Gen = z.object({ input: z.string().trim().min(3).max(4000), extras: z.string().max(2000).default(""), skipClarification: z.boolean().default(false) });
const Prompt = z.object({ prompt: z.string().trim().min(1).max(12000) });
const Ref = Prompt.extend({ instruction: z.string().trim().min(2).max(1000) });

app.post("/api/generate", requireAuth, limit(20), wrap(async r => { const b = Gen.parse(r.body); return generate(b.input, b.extras, b.skipClarification); }));
app.post("/api/evaluate", requireAuth, limit(20), wrap(async r => evaluate(Prompt.parse(r.body).prompt)));
app.post("/api/refine", requireAuth, limit(20), wrap(async r => { const b = Ref.parse(r.body); return refine(b.prompt, b.instruction); }));
app.post("/api/explain", requireAuth, limit(20), wrap(async r => explain(Prompt.parse(r.body).prompt)));
const Cmp = z.object({ original: z.string().trim().min(3).max(4000), prompt: z.string().trim().min(1).max(12000) });
app.post("/api/compare", requireAuth, limit(5), wrap(async r => { const b = Cmp.parse(r.body); return compare(b.original, b.prompt); })); // 3 AI calls, so a tighter limit
const Test = z.object({ prompt: z.string().trim().min(1).max(12000), input: z.string().max(4000).default("") });
// Really runs the prompt on the AI provider and reports model + time. Output is returned as plain text.
app.post("/api/test", requireAuth, limit(20), wrap(async r => {
  const b = Test.parse(r.body), t0 = Date.now();
  const output = await complete("You are a helpful assistant.", b.input ? `${b.prompt}\n\n${b.input}` : b.prompt, 2000);
  return { output, model: modelName(), status: "ok", ms: Date.now() - t0 };
}));
app.use("/api/auth", authRouter);
app.use("/api/prompts", requireAuth, libraryRouter);
app.use("/api/history", requireAuth, historyRouter);
app.use("/api/feedback", requireAuth, limit(30), feedbackRouter);
app.use("/api/templates", requireAuth, templatesRouter);
app.get("/api/health", (_q, res) => res.json({ ok: true, aiConfigured: aiConfigured() }));

app.use((e: unknown, _q: Request, res: Response, _n: NextFunction) => {
  if (e instanceof z.ZodError) return res.status(400).json({ error: "Invalid input: " + e.issues[0]?.message });
  if (e instanceof AIError) return res.status(e.status).json({ error: e.message });
  console.error("Unhandled error"); res.status(500).json({ error: "Something went wrong." });
});
// If the website has been built (npm run build), serve it from this same server.
if (existsSync(path.join(webDist, "index.html"))) { app.use(express.static(webDist));
  app.get("*", (_q, res) => res.sendFile(path.join(webDist, "index.html"))); }
export { app };
