import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { complete, modelName, AIError } from "../src/ai/provider";

let last: { url?: string; headers: http.IncomingHttpHeaders; body: any } = { headers: {}, body: null }; let status = 200; let statuses: number[] = [];
const mock = http.createServer((q, s) => { let b = ""; q.on("data", d => b += d); q.on("end", () => {
  last = { url: q.url, headers: q.headers, body: JSON.parse(b) }; s.statusCode = statuses.length ? statuses.shift()! : status; s.setHeader("content-type", "application/json");
  s.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "hel" }, { text: "lo" }] } }] })); }); });
beforeAll(async () => {
  process.env.AI_RETRY_DELAY_MS = "5"; await new Promise<void>(r => mock.listen(0, r)); process.env.GEMINI_BASE_URL = `http://localhost:${(mock.address() as AddressInfo).port}`; });
afterAll(() => mock.close());

describe("Gemini provider", () => {
  it("sends the request in Gemini's format and joins the reply parts", async () => {
    process.env.AI_PROVIDER = "gemini"; process.env.GEMINI_API_KEY = "k"; delete process.env.AI_MODEL;
    expect(await complete("be brief", "hi", 100)).toBe("hello");
    expect(last.url).toBe("/v1beta/models/gemini-3.5-flash-lite:generateContent");
    expect(last.headers["x-goog-api-key"]).toBe("k");
    expect(last.body.systemInstruction.parts[0].text).toBe("be brief"); expect(last.body.contents[0].parts[0].text).toBe("hi"); expect(last.body.generationConfig.maxOutputTokens).toBe(4096);
  });
  it("uses the fast model only when asked and configured", () => {
    process.env.AI_FAST_MODEL = "fast-x"; process.env.AI_MODEL = "main-x";
    expect(modelName(true)).toBe("fast-x"); expect(modelName(false)).toBe("main-x"); delete process.env.AI_FAST_MODEL; delete process.env.AI_MODEL;
  });
  it("turns a 429 into a friendly retry message", async () => {
    status = 429; await expect(complete("s", "u")).rejects.toMatchObject({ status: 429, message: expect.stringMatching(/wait a minute/i) }); status = 200;
  });
  it("retries a temporary 503 and then succeeds", async () => {
    process.env.AI_PROVIDER = "gemini"; process.env.GEMINI_API_KEY = "k"; statuses = [503, 503];
    expect(await complete("s", "u")).toBe("hello");
  });
  it("explains clearly when the provider stays overloaded (not a key problem)", async () => {
    status = 503; await expect(complete("s", "u")).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/overloaded/i) }); status = 200;
  });
  it("retries once after a rate limit (429) and then succeeds", async () => {
    process.env.AI_PROVIDER = "gemini"; process.env.GEMINI_API_KEY = "k"; statuses = [429];
    expect(await complete("s", "u")).toBe("hello");
  });
  it("explains a missing key", async () => {
    delete process.env.GEMINI_API_KEY; await expect(complete("s", "u")).rejects.toBeInstanceOf(AIError);
    await expect(complete("s", "u")).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/GEMINI_API_KEY/) });
  });
});
