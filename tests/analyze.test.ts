import { describe, expect, it } from "vitest";

import { analyzeRules, createDefaultRules } from "../src/core";
import type { PasswordRules } from "../src/core";

function codes(rules: PasswordRules): string[] {
  return analyzeRules(rules).diagnostics.map(({ code }) => code);
}

describe("analyzeRules", () => {
  it("accepts the default rules", () => {
    const analysis = analyzeRules(createDefaultRules());
    expect(analysis.isValid).toBe(true);
    expect(analysis.errors).toEqual([]);
  });

  it("rejects an unsupported schema version", () => {
    const rules = createDefaultRules() as unknown as { schemaVersion: number };
    rules.schemaVersion = 2;
    expect(codes(rules as PasswordRules)).toContain("unsupported-schema-version");
  });

  it("diagnoses a reversed length range", () => {
    const rules = createDefaultRules();
    rules.length.mode = "range";
    rules.length.min = 20;
    rules.length.max = 10;
    expect(codes(rules)).toContain("length-min-greater-than-max");
  });

  it("diagnoses class minima that exceed the available length", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 4;
    for (const rule of Object.values(rules.classes)) rule.min = 2;
    expect(codes(rules)).toContain("class-minimum-sum-exceeds-length");
  });

  it("diagnoses class maxima that cannot fill the password", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 12;
    for (const rule of Object.values(rules.classes)) {
      rule.min = 0;
      rule.max = 2;
    }
    expect(codes(rules)).toContain("class-maximum-sum-below-length");
  });

  it("diagnoses an enabled or required empty symbol class", () => {
    const rules = createDefaultRules();
    rules.symbolCharacters = "";
    expect(codes(rules)).toEqual(
      expect.arrayContaining(["required-class-empty-symbols", "enabled-symbols-empty"]),
    );
  });

  it("diagnoses minimum distinct classes beyond usable classes", () => {
    const rules = createDefaultRules();
    rules.classes.uppercase.enabled = false;
    rules.classes.uppercase.min = 0;
    rules.classes.symbols.enabled = false;
    rules.classes.symbols.min = 0;
    rules.minimumDistinctClasses = 3;
    expect(codes(rules)).toContain("distinct-classes-exceed-enabled");
  });

  it("diagnoses empty first and last candidate sets", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "123";
    rules.excludeAmbiguousCharacters = false;
    rules.firstCharacter = { type: "letter" };
    rules.lastCharacter = { type: "symbol" };
    expect(codes(rules)).toEqual(
      expect.arrayContaining(["first-character-empty", "last-character-empty"]),
    );
  });

  it("diagnoses an insufficient unique character pool", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "abc";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 4;
    rules.repetition.maxOccurrencesPerCharacter = 1;
    expect(codes(rules)).toContain("unique-characters-insufficient");
  });

  it("diagnoses a class minimum greater than its maximum", () => {
    const rules = createDefaultRules();
    rules.classes.digits.min = 4;
    rules.classes.digits.max = 3;
    expect(codes(rules)).toContain("class-min-greater-than-max-digits");
  });

  it("diagnoses a custom character set removed entirely by exclusions", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "abc";
    rules.excludedCharacters = "abc";
    rules.excludeAmbiguousCharacters = false;
    expect(codes(rules)).toEqual(
      expect.arrayContaining(["custom-character-set-empty", "no-available-characters"]),
    );
  });

  it("diagnoses exact class counts that conflict with a position rule", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 4;
    rules.classes.lowercase = { enabled: true, min: 0, max: 0 };
    rules.classes.uppercase = { enabled: false, min: 0, max: 0 };
    rules.classes.digits = { enabled: true, min: 4, max: 4 };
    rules.classes.symbols = { enabled: false, min: 0, max: 0 };
    rules.minimumDistinctClasses = 1;
    rules.firstCharacter = { type: "lowercase" };
    expect(codes(rules)).toContain("position-count-conflict");
  });

  it("diagnoses an adjacency rule that cannot bridge fixed endpoints", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "ab";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 3;
    rules.firstCharacter = { type: "custom", characters: "a" };
    rules.lastCharacter = { type: "custom", characters: "b" };
    rules.repetition.allowAdjacentDuplicates = false;

    expect(codes(rules)).toContain("position-count-conflict");
  });

  it("diagnoses when the only possible result is forbidden", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "a";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 3;
    rules.firstCharacter = { type: "any" };
    rules.lastCharacter = { type: "any" };
    rules.forbiddenSubstrings = ["aa"];
    expect(codes(rules)).toContain("only-result-is-forbidden");
  });

  it("reports a forbidden two-character result instead of a position conflict", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "ab";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 2;
    rules.firstCharacter = { type: "custom", characters: "a" };
    rules.lastCharacter = { type: "custom", characters: "b" };
    rules.forbiddenSubstrings = ["ab"];

    const resultCodes = codes(rules);
    expect(resultCodes).toContain("only-result-is-forbidden");
    expect(resultCodes).not.toContain("position-count-conflict");
  });

  it("returns actionable fields on every diagnostic", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 6;
    const diagnostics = analyzeRules(rules).diagnostics;
    expect(diagnostics.length).toBeGreaterThan(0);
    for (const diagnostic of diagnostics) {
      expect(diagnostic.message).not.toBe("");
      expect(diagnostic.reason).not.toBe("");
      expect(diagnostic.suggestion).not.toBe("");
      expect(diagnostic.fieldId).not.toBe("");
    }
  });
});
