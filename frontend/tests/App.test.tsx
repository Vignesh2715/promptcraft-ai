// @vitest-environment jsdom
// UI tests: render the real <App/> and fake only the network (fetch).
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import App from "../src/App";

type R = { status?: number; json: unknown };
let routes: Record<string, (body: any) => R> = {}; let calls: { key: string; body: any }[] = [];
const gen = (over = {}) => ({ classification: { domain: "Programming", task: "Learn", skill_level: "Beginner", goal: "g", preferred_output: [] as string[] }, needs_clarification: false, questions: [], assumptions: [], techniques: [{ name: "Role prompting", why: "w" }], sections: [{ label: "Role", why: "w" }], prompt: "You are a tutor.", ...over });

beforeEach(() => {
  cleanup(); calls = []; routes = {};
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: any) => {
    const key = `${init?.method ?? "GET"} ${url}`; const body = init?.body ? JSON.parse(init.body) : undefined; calls.push({ key, body });
    const r: R = routes[key] ? routes[key](body) : { status: 404, json: { error: "no route " + key } };
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => r.json } as Response;
  }));
  Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
  routes["GET /api/auth/me"] = () => ({ status: 401, json: { error: "Please sign in." } });
  window.scrollTo = vi.fn() as any; URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
});
const signedIn = () => { routes["GET /api/auth/me"] = () => ({ json: { id: "1", name: "Ann", email: "a@x.com" } }); };
const build = async (text = "Teach me Python") => {
  fireEvent.change(screen.getByLabelText("Your goal"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /Build my prompt/ }));
};
const generated = async () => { signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/); await build(); return (await screen.findByLabelText("Generated prompt")) as HTMLTextAreaElement; };

describe("App", () => {
  it("asks signed-out users to sign in instead of calling the AI", async () => {
    render(<App />); await build();
    expect(await screen.findByText(/Sign in to use your library/)).toBeTruthy();
    expect(calls.some(c => c.key === "POST /api/generate")).toBe(false);
  });
  it("generates a prompt and shows what was detected", async () => {
    const box = await generated(); expect(box.value).toBe("You are a tutor."); expect(screen.getByText("Beginner")).toBeTruthy(); expect(screen.getByText("Learn")).toBeTruthy();
  });
  it("highlights the chosen option, keeps the goal box clean, and continues on Continue", async () => {
    signedIn(); let n = 0;
    routes["POST /api/generate"] = () => ({ json: n++ === 0 ? gen({ needs_clarification: true, questions: [{ question: "Level?", options: ["Beginner", "Advanced"] }], prompt: "" }) : gen() });
    render(<App />); await screen.findByText(/Sign out/); await build("Teach me programming");
    const opt = await screen.findByRole("button", { name: "Advanced" }); fireEvent.click(opt);
    expect(opt.getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByLabelText("Your goal") as HTMLTextAreaElement).value).toBe("Teach me programming"); expect(n).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Continue" })); await screen.findByLabelText("Generated prompt");
    const last = calls.filter(c => c.key === "POST /api/generate").at(-1)!.body;
    expect(last.skipClarification).toBe(true); expect(last.input).toContain("Advanced");
    expect((screen.getByLabelText("Your goal") as HTMLTextAreaElement).value).toBe("Teach me programming");
  });
  it("copies the prompt and confirms", async () => {
    await generated(); fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Copied!")).toBeTruthy(); expect(navigator.clipboard.writeText).toHaveBeenCalledWith("You are a tutor.");
  });
  it("refines into a new version and can undo", async () => {
    const box = await generated(); routes["POST /api/refine"] = () => ({ json: { prompt: "You are a friendly tutor.", change_summary: "Friendlier" } });
    fireEvent.change(screen.getByLabelText("Refine"), { target: { value: "make it friendlier" } }); fireEvent.click(screen.getByRole("button", { name: "Refine" }));
    await waitFor(() => expect(box.value).toBe("You are a friendly tutor.")); expect(screen.getByText("v2: Friendlier")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" })); expect(box.value).toBe("You are a tutor.");
  });
  it("shows a friendly error when the AI fails", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ status: 502, json: { error: "AI returned malformed output. Please retry." } });
    render(<App />); await screen.findByText(/Sign out/); await build();
    expect((await screen.findByRole("alert")).textContent).toMatch(/malformed/);
  });
  it("saves to the library", async () => {
    await generated(); routes["POST /api/prompts"] = () => ({ json: { id: "p1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save to library" })); expect(await screen.findByText("Saved!")).toBeTruthy();
    expect(calls.find(c => c.key === "POST /api/prompts")!.body.content).toBe("You are a tutor.");
  });
  it("fills the goal when you click a landing example", async () => {
    render(<App />); fireEvent.click(await screen.findByRole("button", { name: "Debug code" }));
    expect((screen.getByLabelText("Your goal") as HTMLTextAreaElement).value).toMatch(/debug my React/i);
  });
  it("sends advanced settings with the request", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/);
    fireEvent.click(screen.getByLabelText("Advanced mode")); fireEvent.change(screen.getByPlaceholderText("audience"), { target: { value: "school students" } });
    fireEvent.change(screen.getByLabelText("Interaction style"), { target: { value: "ask me questions before answering" } }); await build();
    await screen.findByLabelText("Generated prompt"); const extras: string = calls.find(c => c.key === "POST /api/generate")!.body.extras;
    expect(extras).toContain("audience: school students"); expect(extras).toContain("interaction: ask me questions before answering");
  });
  it("exports the prompt as a Markdown file", async () => {
    await generated(); fireEvent.click(screen.getByRole("button", { name: "Export .md" }));
    const blob = (URL.createObjectURL as any).mock.calls[0][0] as Blob; expect(await blob.text()).toContain("You are a tutor.");
  });
  it("sends the chosen category, and a custom one, with the request", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/);
    fireEvent.click(screen.getByRole("button", { name: "Programming" })); await build(); await screen.findByLabelText("Generated prompt");
    expect(calls.find(c => c.key === "POST /api/generate")!.body.extras).toBe("domain: Programming");
    fireEvent.click(screen.getByRole("button", { name: "Other" })); fireEvent.change(screen.getByLabelText("Your own niche"), { target: { value: "Cooking" } });
    fireEvent.click(screen.getByRole("button", { name: "Build my prompt" })); await waitFor(() => expect(calls.filter(c => c.key === "POST /api/generate")).toHaveLength(2));
    expect(calls.filter(c => c.key === "POST /api/generate")[1].body.extras).toBe("domain: Cooking");
  });
  it("regenerates into a new version without losing the old one", async () => {
    const box = await generated(); routes["POST /api/generate"] = () => ({ json: gen({ prompt: "A brand new prompt text here." }) });
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await waitFor(() => expect(box.value).toBe("A brand new prompt text here.")); expect(screen.getByText("v2: Regenerated")).toBeTruthy(); expect(screen.getByText("v1: Generated")).toBeTruthy();
    expect(calls.filter(c => c.key === "POST /api/generate").at(-1)!.body.skipClarification).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Undo" })); expect(box.value).toBe("You are a tutor.");
  });
  it("warns that the side notes are about the original version after a refine", async () => {
    await generated(); expect(screen.queryByText(/describe the originally generated version/)).toBeNull();
    routes["POST /api/refine"] = () => ({ json: { prompt: "Shorter.", change_summary: "Shorter" } });
    fireEvent.change(screen.getByLabelText("Refine"), { target: { value: "shorter" } }); fireEvent.click(screen.getByRole("button", { name: "Refine" }));
    expect(await screen.findByText(/describe the originally generated version/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" })); expect(screen.queryByText(/describe the originally generated version/)).toBeNull();
  });
  it("lets you type an answer when a question has no options", async () => {
    signedIn(); let n = 0;
    routes["POST /api/generate"] = () => ({ json: n++ === 0 ? gen({ needs_clarification: true, questions: [{ question: "Which project?", options: [] }], prompt: "" }) : gen() });
    render(<App />); await screen.findByText(/Sign out/); await build("Explain my project");
    fireEvent.change(await screen.findByLabelText("Answer: Which project?"), { target: { value: "My React chat app" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" })); await screen.findByLabelText("Generated prompt");
    const last = calls.filter(c => c.key === "POST /api/generate").at(-1)!.body;
    expect(last.input).toContain("My React chat app"); expect(last.skipClarification).toBe(true);
  });
  it("shows warnings about stray text before the explanation", async () => {
    await generated(); routes["POST /api/explain"] = () => ({ json: { items: [{ element: "Role", why: "w", customize: "c" }], warnings: ['Stray word "hello" in SUCCESS CRITERIA'] } });
    fireEvent.click(screen.getByRole("button", { name: "Explain why it works" }));
    expect(await screen.findByText("Check these first:")).toBeTruthy(); expect(screen.getByText(/Stray word/)).toBeTruthy();
  });
  it("asks PromptCraft to ask clarifying questions when the advanced checkbox is on", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/);
    fireEvent.click(screen.getByLabelText("Advanced mode")); fireEvent.click(screen.getByLabelText("Ask me clarifying questions before building the prompt")); await build();
    await screen.findByLabelText("Generated prompt");
    expect(calls.find(c => c.key === "POST /api/generate")!.body.extras).toContain("ask_clarifying_questions: yes");
  });
  it("compares the original request with the crafted prompt and shows the verdict and scores", async () => {
    await generated(); const s = { relevance: 4, completeness: 4, actionability: 4, accuracy: 4, clarity: 4 };
    routes["POST /api/compare"] = () => ({ json: { model: "m", ms: 5000, winner: "crafted", reason: "More specific.", original: { output: "plain", scores: { ...s, relevance: 2 }, total: 18 }, crafted: { output: "rich", scores: s, total: 20 } } });
    fireEvent.click(screen.getByRole("button", { name: "Compare with my original request" }));
    expect(await screen.findByText("The crafted prompt produced the better answer.")).toBeTruthy(); expect(screen.getByText("More specific.")).toBeTruthy(); expect(screen.getByText("Total (out of 25)")).toBeTruthy();
    expect(calls.find(c => c.key === "POST /api/compare")!.body.original).toBe("Teach me Python");
  });
  it("sends thumbs-down feedback with a comment", async () => {
    await generated(); routes["POST /api/feedback"] = () => ({ status: 201, json: { id: "f1" } });
    fireEvent.click(screen.getByRole("button", { name: "Thumbs down" }));
    fireEvent.change(screen.getByLabelText("Feedback comment"), { target: { value: "too long" } });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText("Thanks for the feedback!")).toBeTruthy();
    const b = calls.find(c => c.key === "POST /api/feedback")!.body; expect(b.rating).toBe(-1); expect(b.comment).toBe("too long"); expect(b.prompt).toBe("You are a tutor.");
  });
  it("saves a prompt as a template, turning [PASTE ...] slots into {{blanks}}", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen({ prompt: "ROLE: dev\nINPUT: [PASTE YOUR CODE HERE]" }) });
    render(<App />); await screen.findByText(/Sign out/); await build("Debug my app"); await screen.findByLabelText("Generated prompt");
    routes["POST /api/templates"] = () => ({ status: 201, json: { id: "t1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save as template" })); fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    expect(await screen.findByText(/Template saved/)).toBeTruthy();
    expect(calls.find(c => c.key === "POST /api/templates")!.body.templateContent).toContain("{{code}}");
  });
  it("shows what the quality check fixed", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen({ polish: { issues: ["Made the lists consistent"] } }) });
    render(<App />); await screen.findByText(/Sign out/); await build("Prepare me for a technical interview");
    expect(await screen.findByText("Made the lists consistent")).toBeTruthy(); expect(screen.getByText("Quality check")).toBeTruthy();
  });
  it("sends your own material with the request", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/);
    fireEvent.change(screen.getByLabelText("Your material"), { target: { value: "my document text" } }); await build("Summarise my document");
    await screen.findByLabelText("Generated prompt"); expect(calls.find(c => c.key === "POST /api/generate")!.body.material).toBe("my document text");
  });
  it("shows two test answers side by side when you select them", async () => {
    await generated(); let n = 0; routes["POST /api/test"] = () => ({ json: { output: n++ === 0 ? "Answer one" : "Answer two", model: "m", ms: 1000 } });
    fireEvent.click(screen.getByRole("button", { name: "Run test" })); await screen.findByText("Answer one");
    fireEvent.click(screen.getByRole("button", { name: "Run test" })); await screen.findByText("Answer two");
    const boxes = screen.getAllByLabelText("Select to compare"); expect(boxes).toHaveLength(2); boxes.forEach(b => fireEvent.click(b));
    expect(await screen.findByText("Side-by-side answers")).toBeTruthy(); expect(screen.getAllByText("Answer one")).toHaveLength(2); expect(screen.getAllByText("Answer two")).toHaveLength(2);
  });
  it("sends the advanced technique, examples and quality choices", async () => {
    signedIn(); routes["POST /api/generate"] = () => ({ json: gen() }); render(<App />); await screen.findByText(/Sign out/);
    fireEvent.click(screen.getByLabelText("Advanced mode")); fireEvent.click(screen.getByRole("button", { name: "Verification" }));
    fireEvent.change(screen.getByLabelText("Examples in the prompt"), { target: { value: "yes" } }); fireEvent.change(screen.getByLabelText("Quality check"), { target: { value: "fast" } });
    await build(); await screen.findByLabelText("Generated prompt");
    expect(calls.find(c => c.key === "POST /api/generate")!.body.options).toEqual({ techniques: ["Verification"], examples: "yes", quality: "fast" });
  });
  it("shows your AI usage in Settings", async () => {
    signedIn(); const row = { calls: 3, inputTokens: 1200, outputTokens: 800, avgMs: 900 };
    routes["GET /api/usage"] = () => ({ json: { last24h: row, allTime: { ...row, calls: 10 }, byRoute: [{ route: "/api/generate", calls: 3, tokens: 2000 }] } });
    render(<App />); await screen.findByText(/Sign out/); fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(await screen.findByText("AI usage")).toBeTruthy(); expect(await screen.findByText(/Last 24 hours: 3 calls/)).toBeTruthy();
  });
});
