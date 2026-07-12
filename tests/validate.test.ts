import { describe, expect, it } from "vitest";

import { createDefaultRules, validatePassword } from "../src/core";

function failureIds(
  password: string,
  mutate: (rules: ReturnType<typeof createDefaultRules>) => void,
): string[] {
  const rules = createDefaultRules();
  mutate(rules);
  return validatePassword(password, rules).failures.map(({ id }) => id);
}

describe("validatePassword", () => {
  it("reports length and disallowed character failures independently", () => {
    const failures = failureIds("short中", (rules) => {
      rules.length.fixed = 16;
    });
    expect(failures).toEqual(
      expect.arrayContaining(["length", "printable-ascii", "allowed-characters"]),
    );
  });

  it("reports excluded characters as a separate compliance item", () => {
    const rules = createDefaultRules();
    rules.excludeAmbiguousCharacters = false;
    rules.excludedCharacters = "x";
    rules.length.fixed = 8;
    const result = validatePassword("aB2@cD3x", rules);
    expect(result.failures.map(({ id }) => id)).toEqual(
      expect.arrayContaining(["allowed-characters", "excluded-characters"]),
    );
  });

  it("checks each minimum, maximum, and distinct class rule", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 8;
    rules.classes.lowercase = { enabled: true, min: 2, max: 2 };
    rules.classes.uppercase = { enabled: true, min: 2, max: 2 };
    rules.classes.digits = { enabled: true, min: 2, max: 2 };
    rules.classes.symbols = { enabled: true, min: 2, max: 2 };
    rules.minimumDistinctClasses = 4;
    rules.firstCharacter = { type: "any" };
    const result = validatePassword("aaBB22@_", rules);
    expect(result.isValid).toBe(true);
    expect(result.passedCount).toBe(result.totalCount);

    const invalid = validatePassword("aaaaBB22", rules);
    expect(invalid.failures.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "class-count-lowercase",
        "class-count-symbols",
        "minimum-distinct-classes",
      ]),
    );
  });

  it("checks first and last position rules", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 8;
    rules.firstCharacter = { type: "uppercase" };
    rules.lastCharacter = { type: "digit" };
    expect(validatePassword("aB2@cdE3", rules).failures.map(({ id }) => id)).toContain(
      "first-character",
    );
    expect(validatePassword("AB2@cd3_", rules).failures.map(({ id }) => id)).toContain(
      "last-character",
    );
  });

  it("checks adjacent duplicates and occurrence limits", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "abc";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 4;
    rules.firstCharacter = { type: "any" };
    rules.lastCharacter = { type: "any" };
    rules.repetition.allowAdjacentDuplicates = false;
    rules.repetition.maxOccurrencesPerCharacter = 2;
    const failures = validatePassword("aaab", rules).failures.map(({ id }) => id);
    expect(failures).toEqual(expect.arrayContaining(["adjacent-duplicates", "max-occurrences"]));
  });

  it.each([
    ["abcX", "ascending letters"],
    ["cbaX", "descending letters"],
    ["123X", "ascending digits"],
    ["321X", "descending digits"],
    ["aBcX", "mixed-case ascending letters"],
  ])("blocks %s as %s", (password) => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "abcABCX123";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 4;
    rules.firstCharacter = { type: "any" };
    rules.lastCharacter = { type: "any" };
    rules.repetition.blockAscendingLetters = true;
    rules.repetition.blockDescendingLetters = true;
    rules.repetition.blockAscendingDigits = true;
    rules.repetition.blockDescendingDigits = true;
    expect(validatePassword(password, rules).failures.map(({ id }) => id)).toContain(
      "blocked-sequences",
    );
  });

  it("supports case-sensitive and insensitive forbidden substrings", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "UserABC123";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 7;
    rules.firstCharacter = { type: "any" };
    rules.lastCharacter = { type: "any" };
    rules.forbiddenSubstrings = ["user"];

    rules.forbiddenSubstringCaseSensitive = false;
    expect(validatePassword("UserABC", rules).isValid).toBe(false);
    rules.forbiddenSubstringCaseSensitive = true;
    expect(validatePassword("UserABC", rules).failures.map(({ id }) => id)).not.toContain(
      "forbidden-substrings",
    );
  });

  it("allows spaces only when explicitly present in a custom set", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "a b";
    rules.excludeAmbiguousCharacters = false;
    rules.length.fixed = 3;
    rules.firstCharacter = { type: "any" };
    rules.lastCharacter = { type: "any" };
    expect(validatePassword("a b", rules).isValid).toBe(true);
  });

  it("never includes the candidate password in report messages", () => {
    const candidate = "private-user-value";
    const result = validatePassword(candidate, createDefaultRules());
    expect(result.checks.map(({ message }) => message).join(" ")).not.toContain(candidate);
  });
});
