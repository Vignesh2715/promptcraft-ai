import { describe, it, expect } from "vitest";
import { selectBlueprint } from "../src/ai/blueprints";
import type { Analysis } from "../src/ai/analyze";

const a = (goal: string, domain = "", task = ""): Analysis => ({ classification: { domain, task, skill_level: "Not stated", goal, preferred_output: [] }, context: { background: "", constraints: [], preferences: [], tech_stack: [] }, missing: [] });
const name = (goal: string, domain?: string, task?: string) => selectBlueprint(a(goal, domain, task)).name;

describe("selectBlueprint", () => {
  it("picks debugging, building and design blueprints for developer tasks", () => {
    expect(name("Help me debug my React application")).toBe("Debugging");
    expect(name("Build a full-stack todo app with login")).toBe("Build a feature or project");
    expect(name("Design a scalable URL shortener architecture")).toBe("System design");
    expect(name("Do a code review of my pull request")).toBe("Code review");
  });
  it("treats learning requests as learning even when they mention design or projects", () => {
    expect(name("i need to learn the system design concepts from scratch")).toBe("Learning");
    expect(name("Explain an AI-generated full-stack project and its architecture")).toBe("Learning");
  });
  it("picks business, career, research and writing blueprints", () => {
    expect(name("Create a marketing strategy for my small business")).toBe("Business strategy");
    expect(name("Prepare me for a technical interview")).toBe("Career");
    expect(name("Analyze this document and summarize it")).toBe("Research and analysis");
    expect(name("Write a blog post about coffee")).toBe("Writing");
  });
  it("falls back to a general blueprint", () => expect(name("hello there")).toBe("General"));
});
