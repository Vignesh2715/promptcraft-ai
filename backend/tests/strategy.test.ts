import { describe, it, expect } from "vitest";
import { selectStrategy } from "../src/ai/strategy";
import { decideClarification, type Analysis } from "../src/ai/analyze";

const base: Analysis = { classification: { domain: "Programming", task: "Learn a language", skill_level: "Beginner", goal: "learn python from zero", preferred_output: ["roadmap"] },
  context: { background: "", constraints: [], preferences: [], tech_stack: [] }, missing: [] };
const names = (a: Analysis) => selectStrategy(a).techniques.map(t => t.name);

describe("selectStrategy", () => {
  it("uses decomposition and verification for a big coding goal, with no examples", () => {
    expect(names(base)).toEqual(expect.arrayContaining(["Role prompting", "Task decomposition", "Verification", "Zero-shot prompting"]));
    expect(names(base)).not.toContain("Few-shot prompting");
  });
  it("uses few-shot for a writing task", () => {
    const email = { ...base, classification: { ...base.classification, domain: "Business", task: "Draft an email", goal: "write a refund email", preferred_output: [] } };
    expect(names(email)).toContain("Few-shot prompting");
    expect(selectStrategy(email).useExamples).toBe(true);
  });
  it("adds interaction rules for learning goals but not for other tasks", () => {
    expect(names(base)).toContain("Interaction rules");
    expect(names({ ...base, classification: { ...base.classification, task: "Draft an email", goal: "write a refund email" } })).not.toContain("Interaction rules");
  });
  it("never picks both zero-shot and few-shot", () => {
    for (const goal of ["write a post", "learn sql", "debug code"]) {
      const n = names({ ...base, classification: { ...base.classification, goal } });
      expect(n.includes("Zero-shot prompting") && n.includes("Few-shot prompting")).toBe(false);
    }
  });
});

describe("decideClarification", () => {
  const critical = { ...base, missing: [{ question: "Level?", options: ["a", "b"], importance: "critical" as const }, { question: "B?", options: [], importance: "critical" as const }, { question: "C?", options: [], importance: "critical" as const }, { question: "D?", options: [], importance: "critical" as const }] };
  it("asks at most 3 questions", () => expect(decideClarification(critical, false).questions).toHaveLength(3));
  it("does not ask when the user skips", () => expect(decideClarification(critical, true).needs).toBe(false));
  it("ignores optional gaps", () => expect(decideClarification({ ...base, missing: [{ question: "x", options: [], importance: "optional" }] }, false).needs).toBe(false));
});

describe("selectStrategy with the user's options", () => {
  const email = { ...base, classification: { ...base.classification, task: "Draft an email", goal: "write a refund email" } };
  it("adds techniques the user picked and says so", () => {
    const auto = selectStrategy(email).techniques.map(x => x.name); expect(auto).not.toContain("Constraint-based prompting"); // not picked automatically
    const v = selectStrategy(email, { techniques: ["Constraint-based prompting"], examples: "auto", quality: "thorough" }).techniques.find(x => x.name === "Constraint-based prompting");
    expect(v?.why).toMatch(/You chose/);
  });
  it("honours always-include and never-include examples", () => {
    const yes = selectStrategy(base, { techniques: [], examples: "yes", quality: "thorough" }); const no = selectStrategy(email, { techniques: [], examples: "no", quality: "thorough" });
    expect(yes.useExamples).toBe(true); expect(yes.techniques.map(t => t.name)).toContain("Few-shot prompting"); expect(yes.techniques.map(t => t.name)).not.toContain("Zero-shot prompting");
    expect(no.useExamples).toBe(false); expect(no.techniques.map(t => t.name)).toContain("Zero-shot prompting"); expect(no.techniques.map(t => t.name)).not.toContain("Few-shot prompting");
  });
});
