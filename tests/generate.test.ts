import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  GenerationError,
  InvalidRulesError,
  analyzeRules,
  createDefaultRules,
  generatePassword,
  validatePassword,
  type PasswordRules,
  type RandomSource,
} from "../src/core";

function seededRandom(initialSeed: number): RandomSource {
  let state = initialSeed >>> 0;
  return {
    nextInt(maxExclusive: number): number {
      state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
      return state % maxExclusive;
    },
  };
}

function onlyCustom(characters: string, length: number): PasswordRules {
  const rules = createDefaultRules();
  rules.characterMode = "custom";
  rules.customCharacters = characters;
  rules.excludeAmbiguousCharacters = false;
  rules.length.fixed = length;
  rules.firstCharacter = { type: "any" };
  rules.lastCharacter = { type: "any" };
  return rules;
}

describe("generatePassword", () => {
  it("generates default passwords that pass the independent validator", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const rules = createDefaultRules();
      const password = generatePassword(rules, seededRandom(seed));
      expect(password).toHaveLength(16);
      expect(validatePassword(password, rules).isValid).toBe(true);
    }
  });

  it("satisfies exact per-class quantities", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 10;
    rules.classes.lowercase = { enabled: true, min: 2, max: 2 };
    rules.classes.uppercase = { enabled: true, min: 2, max: 2 };
    rules.classes.digits = { enabled: true, min: 4, max: 4 };
    rules.classes.symbols = { enabled: true, min: 2, max: 2 };
    const password = generatePassword(rules, seededRandom(42));

    expect(password.match(/[a-z]/g)).toHaveLength(2);
    expect(password.match(/[A-Z]/g)).toHaveLength(2);
    expect(password.match(/[0-9]/g)).toHaveLength(4);
    expect(password.match(/[^A-Za-z0-9]/g)).toHaveLength(2);
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("chooses at least N enabled classes without requiring a specific set", () => {
    const rules = createDefaultRules();
    for (const classRule of Object.values(rules.classes)) classRule.min = 0;
    rules.minimumDistinctClasses = 3;
    const password = generatePassword(rules, seededRandom(7));
    const used = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) =>
      pattern.test(password),
    ).length;
    expect(used).toBeGreaterThanOrEqual(3);
  });

  it("uses the maximum range length when configured", () => {
    const rules = createDefaultRules();
    rules.length.mode = "range";
    rules.length.min = 9;
    rules.length.max = 19;
    rules.length.rangeStrategy = "maximum";
    expect(generatePassword(rules, seededRandom(2))).toHaveLength(19);
  });

  it("randomly selects only feasible lengths in range mode", () => {
    const rules = createDefaultRules();
    rules.length.mode = "range";
    rules.length.min = 4;
    rules.length.max = 9;
    rules.length.rangeStrategy = "random";
    rules.classes.lowercase.min = 2;
    rules.classes.uppercase.min = 2;
    rules.classes.digits.min = 2;
    rules.classes.symbols.min = 0;
    rules.minimumDistinctClasses = 3;

    for (let seed = 1; seed <= 10; seed += 1) {
      const password = generatePassword(rules, seededRandom(seed));
      expect(password.length).toBeGreaterThanOrEqual(6);
      expect(password.length).toBeLessThanOrEqual(9);
      expect(validatePassword(password, rules).isValid).toBe(true);
    }
  });

  it("filters locally impossible range lengths before random selection", () => {
    const rules = onlyCustom("ab", 1);
    rules.length.mode = "range";
    rules.length.min = 1;
    rules.length.max = 256;
    rules.length.rangeStrategy = "random";
    rules.forbiddenSubstrings = ["aa", "ab", "ba", "bb"];

    for (let seed = 1; seed <= 20; seed += 1) {
      expect(generatePassword(rules, seededRandom(seed))).toHaveLength(1);
    }
  });

  it("filters range lengths made impossible by endpoint count requirements", () => {
    const rules = createDefaultRules();
    rules.length.mode = "range";
    rules.length.min = 2;
    rules.length.max = 4;
    rules.length.rangeStrategy = "random";
    rules.classes.lowercase = { enabled: true, min: 0, max: 1 };
    rules.classes.uppercase = { enabled: true, min: 0, max: 1 };
    rules.classes.digits = { enabled: true, min: 2, max: 3 };
    rules.classes.symbols = { enabled: false, min: 0, max: 0 };
    rules.minimumDistinctClasses = 1;
    rules.firstCharacter = { type: "lowercase" };
    rules.lastCharacter = { type: "uppercase" };

    expect(analyzeRules(rules).isValid).toBe(true);
    const password = generatePassword(rules, { nextInt: () => 0 });
    expect(password).toHaveLength(4);
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("obeys symbol, exclusion, and first/last character rules", () => {
    const rules = createDefaultRules();
    rules.symbolCharacters = "@_";
    rules.excludedCharacters = "aB2";
    rules.firstCharacter = { type: "uppercase" };
    rules.lastCharacter = { type: "not-symbol" };
    const password = generatePassword(rules, seededRandom(99));

    expect(password[0]).toMatch(/[A-Z]/);
    expect(password.at(-1)).toMatch(/[A-Za-z0-9]/);
    expect(password).not.toMatch(/[aB2]/);
    expect([...password].filter((character) => /[^A-Za-z0-9]/.test(character))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^[@_]$/)]),
    );
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("reserves an exact class count required by the last position", () => {
    const rules = createDefaultRules();
    rules.classes.symbols = { enabled: true, min: 1, max: 1 };
    rules.lastCharacter = { type: "symbol" };

    for (let seed = 1; seed <= 20; seed += 1) {
      const password = generatePassword(rules, seededRandom(seed));
      expect(password.at(-1)).toMatch(/[^A-Za-z0-9]/);
      expect(password.match(/[^A-Za-z0-9]/g)).toHaveLength(1);
      expect(validatePassword(password, rules).isValid).toBe(true);
    }
  });

  it("obeys adjacency and maximum occurrence limits", () => {
    const rules = onlyCustom("abcd", 8);
    rules.repetition.allowAdjacentDuplicates = false;
    rules.repetition.maxOccurrencesPerCharacter = 2;
    const password = generatePassword(rules, seededRandom(123));

    for (let index = 1; index < password.length; index += 1) {
      expect(password[index]).not.toBe(password[index - 1]);
    }
    for (const character of "abcd") {
      expect([...password].filter((value) => value === character).length).toBeLessThanOrEqual(2);
    }
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("prunes blocked sequences and forbidden substrings", () => {
    const rules = onlyCustom("abc123XYZ", 12);
    rules.repetition.blockAscendingLetters = true;
    rules.repetition.blockDescendingLetters = true;
    rules.repetition.blockAscendingDigits = true;
    rules.repetition.blockDescendingDigits = true;
    rules.forbiddenSubstrings = ["abc", "321", "xyz"];
    rules.forbiddenSubstringCaseSensitive = false;
    const password = generatePassword(rules, seededRandom(731));
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("supports custom printable ASCII sets", () => {
    const rules = onlyCustom("A7_- ", 14);
    const password = generatePassword(rules, seededRandom(51));
    expect([...password].every((character) => "A7_- ".includes(character))).toBe(true);
    expect(validatePassword(password, rules).isValid).toBe(true);
  });

  it("does not enter the generator for statically invalid rules", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 2;
    expect(() => generatePassword(rules, seededRandom(1))).toThrow(InvalidRulesError);
  });

  it("stops a dynamically impossible search within the hard bounds", () => {
    const rules = onlyCustom("ab", 3);
    rules.forbiddenSubstrings = ["a", "b"];
    expect(analyzeRules(rules).isValid).toBe(true);

    try {
      generatePassword(rules, seededRandom(3));
      throw new Error("expected generation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(GenerationError);
      const generationError = error as GenerationError;
      expect(generationError.attempts).toBeLessThanOrEqual(128);
      expect(generationError.visitedNodes).toBeLessThanOrEqual(20_000);
    }
  });

  it("generates validator-approved outputs for many valid rule combinations", () => {
    fc.assert(
      fc.property(
        fc.record({
          length: fc.integer({ min: 8, max: 24 }),
          distinct: fc.integer({ min: 1, max: 4 }),
          seed: fc.integer(),
          blockAdjacent: fc.boolean(),
          maxOccurrences: fc.option(fc.integer({ min: 2, max: 5 }), {
            nil: null,
          }),
        }),
        ({ length, distinct, seed, blockAdjacent, maxOccurrences }) => {
          const rules = createDefaultRules();
          rules.length.fixed = length;
          for (const classRule of Object.values(rules.classes)) classRule.min = 0;
          rules.minimumDistinctClasses = distinct;
          rules.repetition.allowAdjacentDuplicates = !blockAdjacent;
          rules.repetition.maxOccurrencesPerCharacter = maxOccurrences;

          const analysis = analyzeRules(rules);
          expect(analysis.isValid).toBe(true);
          const password = generatePassword(rules, seededRandom(seed));
          expect(validatePassword(password, rules).isValid).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("rejects generated invalid-rule samples before search", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 30 }), (length) => {
        const rules = createDefaultRules();
        rules.length.fixed = length;
        rules.classes.lowercase.min = length + 1;
        expect(analyzeRules(rules).isValid).toBe(false);
        expect(() => generatePassword(rules, seededRandom(1))).toThrow(InvalidRulesError);
      }),
      { numRuns: 30 },
    );
  });
});
