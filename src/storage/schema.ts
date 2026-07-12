import { $ZodCustom } from "zod/v4/core";

import type { CountRule, PasswordRules, PositionRule } from "../core/types";

export type PersistedPasswordRules = Omit<
  PasswordRules,
  "forbiddenSubstrings" | "forbiddenSubstringCaseSensitive"
>;

export interface PersistedPreset {
  id: string;
  name: string;
  rules: PersistedPasswordRules;
  createdAt: string;
  updatedAt: string;
}

export interface PresetEnvelope {
  schemaVersion: 1;
  presets: PersistedPreset[];
}

type CompactSafeParseResult<T> = { success: true; data: T } | { success: false; error: unknown };

interface CompactSchema<T> {
  parse(value: unknown): T;
  safeParse(value: unknown): CompactSafeParseResult<T>;
}

function customSchema<T>(predicate: (value: unknown) => value is T): CompactSchema<T> {
  const schema = new $ZodCustom({
    type: "custom",
    check: "custom",
    fn: predicate,
    abort: true,
  }) as $ZodCustom<T, unknown>;

  return {
    parse(value) {
      const result = schema._zod.run({ value, issues: [] }, { async: false });
      if (result instanceof Promise || result.issues.length > 0) {
        throw new TypeError("Invalid persisted preset data");
      }
      return result.value as T;
    },
    safeParse(value) {
      const result = schema._zod.run({ value, issues: [] }, { async: false });
      if (result instanceof Promise || result.issues.length > 0) {
        return { success: false, error: new TypeError("Invalid persisted preset data") };
      }
      return { success: true, data: result.value as T };
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntegerBetween(value: unknown, minimum: number, maximum: number): value is number {
  return (
    typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum
  );
}

function isBoundedString(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.length <= maximum;
}

function isCountRule(value: unknown): value is CountRule {
  if (!isRecord(value)) return false;
  return (
    typeof value.enabled === "boolean" &&
    isIntegerBetween(value.min, 0, 256) &&
    (value.max === null || isIntegerBetween(value.max, 0, 256))
  );
}

function isPositionRule(value: unknown): value is PositionRule {
  if (!isRecord(value) || typeof value.type !== "string") return false;
  if (value.type === "custom") return isBoundedString(value.characters, 512);
  return ["any", "letter", "lowercase", "uppercase", "digit", "symbol", "not-symbol"].includes(
    value.type,
  );
}

function isPersistedPasswordRules(value: unknown): value is PersistedPasswordRules {
  if (!isRecord(value) || value.schemaVersion !== 1) return false;
  const length = value.length;
  const classes = value.classes;
  const repetition = value.repetition;
  if (!isRecord(length) || !isRecord(classes) || !isRecord(repetition)) return false;

  return (
    (length.mode === "fixed" || length.mode === "range") &&
    isIntegerBetween(length.fixed, 1, 256) &&
    isIntegerBetween(length.min, 1, 256) &&
    isIntegerBetween(length.max, 1, 256) &&
    (length.rangeStrategy === "maximum" || length.rangeStrategy === "random") &&
    (value.characterMode === "classes" || value.characterMode === "custom") &&
    isCountRule(classes.lowercase) &&
    isCountRule(classes.uppercase) &&
    isCountRule(classes.digits) &&
    isCountRule(classes.symbols) &&
    isIntegerBetween(value.minimumDistinctClasses, 0, 4) &&
    isBoundedString(value.symbolCharacters, 512) &&
    isBoundedString(value.customCharacters, 512) &&
    isBoundedString(value.excludedCharacters, 512) &&
    typeof value.excludeAmbiguousCharacters === "boolean" &&
    isPositionRule(value.firstCharacter) &&
    isPositionRule(value.lastCharacter) &&
    typeof repetition.allowAdjacentDuplicates === "boolean" &&
    (repetition.maxOccurrencesPerCharacter === null ||
      isIntegerBetween(repetition.maxOccurrencesPerCharacter, 1, 256)) &&
    typeof repetition.blockAscendingLetters === "boolean" &&
    typeof repetition.blockDescendingLetters === "boolean" &&
    typeof repetition.blockAscendingDigits === "boolean" &&
    typeof repetition.blockDescendingDigits === "boolean"
  );
}

function isIsoDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isPersistedPreset(value: unknown): value is PersistedPreset {
  if (!isRecord(value)) return false;
  return (
    isBoundedString(value.id, 128) &&
    value.id.length > 0 &&
    isBoundedString(value.name, 64) &&
    value.name.trim().length > 0 &&
    isPersistedPasswordRules(value.rules) &&
    isIsoDateTime(value.createdAt) &&
    isIsoDateTime(value.updatedAt)
  );
}

function isPersistedPresetArray(value: unknown): value is PersistedPreset[] {
  return Array.isArray(value) && value.length <= 100 && value.every(isPersistedPreset);
}

function isPresetEnvelope(value: unknown): value is PresetEnvelope {
  return isRecord(value) && value.schemaVersion === 1 && isPersistedPresetArray(value.presets);
}

// Zod remains the runtime validation boundary. Compact custom schemas keep the
// published bundle inside its strict budget while the predicates above retain
// explicit, auditable validation for every persisted field.
export const countRuleSchema = customSchema<CountRule>(isCountRule);
export const positionRuleSchema = customSchema<PositionRule>(isPositionRule);
export const persistedPasswordRulesSchema =
  customSchema<PersistedPasswordRules>(isPersistedPasswordRules);
export const persistedPresetSchema = customSchema<PersistedPreset>(isPersistedPreset);
export const persistedPresetArraySchema = customSchema<PersistedPreset[]>(isPersistedPresetArray);
export const presetEnvelopeSchema = customSchema<PresetEnvelope>(isPresetEnvelope);
