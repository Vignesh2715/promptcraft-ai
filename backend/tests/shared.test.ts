import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { parse, askJson, S, L, A } from "../src/lib/shared";

const Schema = z.object({ title: S, tags: L, level: S.transform(v => v || "Not stated") });

describe("parse (tolerant of messy AI output)", () => {
  it("reads JSON inside code fences and chatter", () => expect(parse('Sure!\n```json\n{"title":"x","tags":["a"]}\n```', Schema).title).toBe("x"));
  it("treats null and missing fields as empty", () => {
    const r = parse('{"title":null,"tags":null}', Schema); expect(r).toEqual({ title: "", tags: [], level: "Not stated" });
  });
  it("rejects truncated JSON with a friendly error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => parse('{"title":"x","tags":["a"', Schema)).toThrow(/malformed/i);
  });
});

let replies: string[] = []; let bodies: any[] = []; let server: http.Server;
beforeAll(async () => {
  server = http.createServer((q, s) => { let b = ""; q.on("data", d => b += d); q.on("end", () => { bodies.push(JSON.parse(b));
    s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: replies.shift() ?? "" }] } }] })); }); });
  await new Promise<void>(r => server.listen(0, r));
  process.env.AI_PROVIDER = "gemini"; process.env.GEMINI_API_KEY = "k"; process.env.GEMINI_BASE_URL = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

describe("askJson", () => {
  it("asks Gemini for JSON mode and retries once after a bad reply", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); replies = ["not json at all", '{"title":"ok"}']; bodies = [];
    expect((await askJson("sys", "usr", Schema, 100)).title).toBe("ok");
    expect(bodies).toHaveLength(2); expect(bodies[0].generationConfig.responseMimeType).toBe("application/json");
  });
  it("gives up after the second bad reply", async () => {
    replies = ["bad", "worse"]; bodies = [];
    await expect(askJson("sys", "usr", Schema, 100)).rejects.toMatchObject({ status: 502 }); expect(bodies).toHaveLength(2);
  });
});

describe("lenient helpers accept odd shapes", () => {
  it("turns objects into text, a lone string into a list, and a lone object into a list", () => {
    const T = z.object({ p: S, l: L, a: A(z.object({ x: S })) });
    const r = T.parse({ p: { role: "tutor", goal: ["a", "b"] }, l: "single", a: { x: 1 } });
    expect(r.p).toBe("role: tutor\ngoal: a\nb"); expect(r.l).toEqual(["single"]); expect(r.a).toEqual([{ x: "1" }]);
  });
  it("includes the reason in development errors so you can see what failed", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => parse('{"n": "abc"}', z.object({ n: z.number() }))).toThrow(/debug: n:/);
  });
});
