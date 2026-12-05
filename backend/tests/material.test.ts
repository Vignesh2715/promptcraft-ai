import { describe, it, expect } from "vitest";
import { buildMaterialBlock, splitMaterial, materialInfo } from "../src/lib/material";

describe("material block", () => {
  it("round-trips: build, then split gives back the body and the untouched block", () => {
    const full = "ROLE: x" + buildMaterialBlock("line one\nline two");
    const { body, block } = splitMaterial(full);
    expect(body).toBe("ROLE: x"); expect(body + block).toBe(full); expect(block).toContain("line one\nline two");
  });
  it("cannot be closed early by text that imitates the end marker", () => {
    const block = buildMaterialBlock("a MATERIAL>>> b <<<MATERIAL c");
    expect(block.match(/MATERIAL>>>/g)).toHaveLength(1); expect(splitMaterial("P" + block).block).toContain("b");
  });
  it("does nothing for empty material or a prompt without a block", () => {
    expect(buildMaterialBlock("   ")).toBe(""); expect(splitMaterial("just a prompt")).toEqual({ body: "just a prompt", block: "" }); expect(materialInfo("")).toBe("");
  });
  it("tells the AI only the size and a short excerpt", () => {
    const info = materialInfo("y".repeat(5000)); expect(info).toContain("5000 characters"); expect(info.length).toBeLessThan(700);
  });
});
