// The ONLY file that talks to an AI vendor. To add another vendor, add a branch in complete().
export class AIError extends Error { constructor(public status: number, msg: string) { super(msg); } }

type Provider = "anthropic" | "gemini";
// AI_PROVIDER wins; otherwise Gemini (free tier) is used when only a Gemini key exists.
export const provider = (): Provider => (process.env.AI_PROVIDER as Provider) || (process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY ? "gemini" : "anthropic");
export const aiConfigured = () => !!(provider() === "gemini" ? process.env.GEMINI_API_KEY : process.env.ANTHROPIC_API_KEY);
const DEFAULT_MODEL: Record<Provider, string> = { anthropic: "claude-sonnet-4-6", gemini: "gemini-3.5-flash-lite" };
export const modelName = (fast = false) => (fast && process.env.AI_FAST_MODEL) || process.env.AI_MODEL || DEFAULT_MODEL[provider()];

export async function complete(system: string, user: string, maxTokens = 2500, fast = false, json = false): Promise<string> {
  const p = provider(), model = modelName(fast);
  const key = p === "gemini" ? process.env.GEMINI_API_KEY : process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AIError(503, p === "gemini" ? "AI provider not configured. Set GEMINI_API_KEY in .env (free key at aistudio.google.com)." : "AI provider not configured. Set ANTHROPIC_API_KEY in .env.");
  const url = p === "gemini"
    ? `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(model)}:generateContent`
    : `${process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"}/v1/messages`;
  const headers: Record<string, string> = p === "gemini" ? { "x-goog-api-key": key, "content-type": "application/json" } : { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" };
  const body = p === "gemini"
    ? { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: { maxOutputTokens: Math.max(maxTokens * 2, 4096), ...(json ? { responseMimeType: "application/json" } : {}) } }
    : { model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 45000);
  try {
    const send = () => fetch(url, { method: "POST", signal: ctl.signal, headers, body: JSON.stringify(body) });
    let r = await send();
    // Google sometimes answers 500/503 ("overloaded"). That is temporary, so wait a moment and try again (twice).
    for (let i = 0; i < 2 && (r.status === 500 || r.status === 503); i++) {
      await new Promise(go => setTimeout(go, Number(process.env.AI_RETRY_DELAY_MS) || 1500 * (i + 1)));
      r = await send();
    }
    if (r.status === 429) throw new AIError(429, "The AI provider is busy or your quota is used up. Wait a minute and try again.");
    if (r.status >= 500) throw new AIError(503, "The AI provider is overloaded right now. Wait a few seconds and try again, or set AI_MODEL in .env to a different model.");
    if (!r.ok) throw new AIError(502, `AI provider returned ${r.status}. Check your API key and model name in .env.`);
    const d: any = await r.json();
    const text = p === "gemini"
      ? (d.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("")
      : (d.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    if (json && p === "gemini" && d.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new AIError(502, "The AI's answer was cut off. Please try again.");
    if (!text) throw new AIError(502, "Empty response from AI provider");
    return text;
  } catch (e) { if (e instanceof AIError) throw e; throw new AIError(504, "AI request failed or timed out"); }
  finally { clearTimeout(t); }
}
