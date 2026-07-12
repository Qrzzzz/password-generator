import { describe, expect, it } from "vitest";

import { AMBIGUOUS_CHARACTERS, createDefaultRules, normalizeRules } from "../src/core";

describe("normalizeRules", () => {
  it("derives fixed and range effective lengths", () => {
    const fixed = createDefaultRules();
    fixed.length.fixed = 21;
    expect(normalizeRules(fixed).length).toMatchObject({
      effectiveMin: 21,
      effectiveMax: 21,
    });

    const range = createDefaultRules();
    range.length.mode = "range";
    range.length.min = 9;
    range.length.max = 18;
    expect(normalizeRules(range).length).toMatchObject({
      effectiveMin: 9,
      effectiveMax: 18,
    });
  });

  it("deduplicates symbols and keeps only non-space ASCII punctuation", () => {
    const rules = createDefaultRules();
    rules.excludeAmbiguousCharacters = false;
    rules.symbolCharacters = "!! @a#\n￥_";

    const normalized = normalizeRules(rules);
    expect(normalized.symbolCharacters).toBe("!@#_");
    expect(normalized.classes.symbols.characters).toBe("!@#_");
  });

  it("removes ambiguous and explicitly excluded characters from every pool", () => {
    const rules = createDefaultRules();
    rules.excludedCharacters = "aZ9!";
    const normalized = normalizeRules(rules);

    for (const character of AMBIGUOUS_CHARACTERS + "aZ9!") {
      expect(normalized.availableCharacters).not.toContain(character);
      expect(normalized.excludedCharacters).toContain(character);
    }
  });

  it("normalizes disabled classes to zero capacity", () => {
    const rules = createDefaultRules();
    rules.classes.symbols = { enabled: false, min: 99, max: null };
    const normalized = normalizeRules(rules);
    expect(normalized.classes.symbols).toMatchObject({
      enabled: false,
      min: 0,
      max: 0,
      characters: "",
    });
    expect(normalized.availableCharacters).not.toContain("!");
  });

  it("supports printable ASCII custom sets while removing exclusions", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "aa b\t中@";
    rules.excludedCharacters = "b";
    rules.excludeAmbiguousCharacters = false;

    const normalized = normalizeRules(rules);
    expect(normalized.customCharacters).toBe("a @");
    expect(normalized.availableCharacters).toBe("a @");
  });

  it("intersects custom position sets with the final available set", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "abc123";
    rules.excludeAmbiguousCharacters = false;
    rules.firstCharacter = { type: "custom", characters: "b2x中" };
    rules.lastCharacter = { type: "not-symbol" };

    const normalized = normalizeRules(rules);
    expect(normalized.firstCharacter.candidates).toBe("b2");
    expect(normalized.lastCharacter.candidates).toBe("abc123");
  });

  it("does not mutate the source rule object", () => {
    const rules = createDefaultRules();
    rules.symbolCharacters = "!!@";
    const snapshot = structuredClone(rules);
    normalizeRules(rules);
    expect(rules).toEqual(snapshot);
  });
});
