import { AMBIGUOUS_CHARACTERS, DEFAULT_SYMBOL_CHARACTERS } from "./charsets";
import type { BuiltInPreset, PasswordRules } from "./types";

function baseRules(): PasswordRules {
  return {
    schemaVersion: 1,
    length: {
      mode: "fixed",
      fixed: 16,
      min: 8,
      max: 16,
      rangeStrategy: "maximum",
    },
    characterMode: "classes",
    classes: {
      lowercase: { enabled: true, min: 1, max: null },
      uppercase: { enabled: true, min: 1, max: null },
      digits: { enabled: true, min: 1, max: null },
      symbols: { enabled: true, min: 1, max: null },
    },
    minimumDistinctClasses: 4,
    symbolCharacters: DEFAULT_SYMBOL_CHARACTERS,
    customCharacters: "",
    excludedCharacters: "",
    excludeAmbiguousCharacters: true,
    firstCharacter: { type: "letter" },
    lastCharacter: { type: "any" },
    repetition: {
      allowAdjacentDuplicates: true,
      maxOccurrencesPerCharacter: null,
      blockAscendingLetters: false,
      blockDescendingLetters: false,
      blockAscendingDigits: false,
      blockDescendingDigits: false,
    },
    forbiddenSubstrings: [],
    forbiddenSubstringCaseSensitive: false,
  };
}

export const DEFAULT_RULES: PasswordRules = baseRules();

export function createDefaultRules(): PasswordRules {
  return structuredClone(DEFAULT_RULES);
}

function preset(
  id: string,
  name: string,
  description: string,
  mutate: (rules: PasswordRules) => void,
): BuiltInPreset {
  const rules = baseRules();
  mutate(rules);
  return { id, name, description, rules };
}

export const BUILT_IN_PRESETS: readonly BuiltInPreset[] = [
  preset("general", "通用", "16 位，四类字符并排除易混淆字符", () => {}),
  preset("alphanumeric", "仅字母数字", "16 位大小写字母与数字，不使用符号", (rules) => {
    rules.classes.symbols = { enabled: false, min: 0, max: 0 };
    rules.minimumDistinctClasses = 3;
  }),
  preset("legacy", "旧系统兼容", "8–16 位，使用保守符号并以字母开头", (rules) => {
    rules.length.mode = "range";
    rules.length.min = 8;
    rules.length.max = 16;
    rules.length.rangeStrategy = "maximum";
    rules.symbolCharacters = "@#$%_-";
  }),
  preset("three-of-four", "四类取三类", "允许四类字符，并至少使用其中三类", (rules) => {
    for (const classRule of Object.values(rules.classes)) classRule.min = 0;
    rules.minimumDistinctClasses = 3;
  }),
  preset("pin", "数字 PIN", "6 位纯数字，允许重复", (rules) => {
    rules.length.fixed = 6;
    rules.classes.lowercase = { enabled: false, min: 0, max: 0 };
    rules.classes.uppercase = { enabled: false, min: 0, max: 0 };
    rules.classes.digits = { enabled: true, min: 6, max: 6 };
    rules.classes.symbols = { enabled: false, min: 0, max: 0 };
    rules.minimumDistinctClasses = 1;
    rules.firstCharacter = { type: "any" };
  }),
];

export const MAX_PASSWORD_LENGTH = 256;
export const MAX_GENERATION_ATTEMPTS = 128;
export const MAX_BACKTRACK_NODES = 20_000;
export const AMBIGUOUS_PASSWORD_CHARACTERS = AMBIGUOUS_CHARACTERS;
