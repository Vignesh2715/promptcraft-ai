import { describe, it, expect } from "vitest";
import { slotsToVariables } from "../src/lib/slots";

describe("slotsToVariables", () => {
  it("turns [PASTE ...] slots into named {{blanks}}", () => {
    expect(slotsToVariables("Code: [PASTE YOUR CODE HERE]. Error: [PASTE THE ERROR MESSAGE HERE]")).toBe("Code: {{code}}. Error: {{error_message}}");
    expect(slotsToVariables("[Paste your existing code or structure here]")).toBe("{{existing_code_or_structure}}");
  });
  it("leaves other square brackets and text alone", () => {
    expect(slotsToVariables("See [1] and [the docs]. Plain text.")).toBe("See [1] and [the docs]. Plain text.");
  });
});
