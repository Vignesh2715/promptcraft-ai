const SKIP = new Set(["paste", "insert", "enter", "add", "put", "your", "the", "here", "a", "an", "this", "my", "of"]);

// Turns "[PASTE YOUR CODE HERE]" into "{{code}}" so a saved template can be filled in later.
export function slotsToVariables(text: string): string {
  return text.replace(/\[\s*(?:paste|insert|enter|add|put)\b[^\]]*\]/gi, m => {
    const words = m.slice(1, -1).toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !SKIP.has(w));
    return `{{${words.join("_") || "input"}}}`;
  });
}
