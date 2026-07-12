import type { PasswordRules, PositionRule } from "../core/types";
import {
  persistedPasswordRulesSchema,
  persistedPresetArraySchema,
  presetEnvelopeSchema,
  type PersistedPasswordRules,
  type PersistedPreset,
} from "./schema";

export const PRESET_STORAGE_KEY = "password-generator:presets:v1";

export interface UserPreset {
  id: string;
  name: string;
  rules: PasswordRules;
  createdAt: string;
  updatedAt: string;
}

function getLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function copyPositionRule(rule: PositionRule): PositionRule {
  return rule.type === "custom"
    ? { type: "custom", characters: rule.characters }
    : { type: rule.type };
}

function projectRules(rules: PasswordRules | PersistedPasswordRules): PersistedPasswordRules {
  return {
    schemaVersion: 1,
    length: { ...rules.length },
    characterMode: rules.characterMode,
    classes: {
      lowercase: { ...rules.classes.lowercase },
      uppercase: { ...rules.classes.uppercase },
      digits: { ...rules.classes.digits },
      symbols: { ...rules.classes.symbols },
    },
    minimumDistinctClasses: rules.minimumDistinctClasses,
    symbolCharacters: rules.symbolCharacters,
    customCharacters: rules.customCharacters,
    excludedCharacters: rules.excludedCharacters,
    excludeAmbiguousCharacters: rules.excludeAmbiguousCharacters,
    firstCharacter: copyPositionRule(rules.firstCharacter),
    lastCharacter: copyPositionRule(rules.lastCharacter),
    repetition: { ...rules.repetition },
  };
}

export function sanitizeRulesForStorage(rules: PasswordRules): PersistedPasswordRules {
  return persistedPasswordRulesSchema.parse(projectRules(rules));
}

function hydratePreset(preset: PersistedPreset): UserPreset {
  return {
    id: preset.id,
    name: preset.name.trim(),
    createdAt: preset.createdAt,
    updatedAt: preset.updatedAt,
    rules: {
      ...projectRules(preset.rules),
      forbiddenSubstrings: [],
      forbiddenSubstringCaseSensitive: false,
    },
  };
}

/** Parse a storage payload without throwing or exposing malformed data to the UI. */
export function parseStoredPresets(raw: string | null): UserPreset[] {
  if (raw === null || raw.trim() === "") {
    return [];
  }

  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    return [];
  }

  const envelope = presetEnvelopeSchema.safeParse(value);
  if (envelope.success) {
    return envelope.data.presets.map(hydratePreset);
  }

  // v0 development builds stored a bare preset array. Accept it once and let
  // the next save migrate it to the versioned v1 envelope.
  const legacy = persistedPresetArraySchema.safeParse(value);
  return legacy.success ? legacy.data.map(hydratePreset) : [];
}

export function loadPresets(): UserPreset[] {
  const storage = getLocalStorage();
  if (storage === null) {
    return [];
  }

  try {
    return parseStoredPresets(storage.getItem(PRESET_STORAGE_KEY));
  } catch {
    return [];
  }
}

/**
 * Persist rule presets only. Password results and forbidden fragments are not
 * represented by the storage schema and are stripped before serialization.
 * Storage/quota failures are surfaced so the UI can report that saving failed.
 */
export function savePresets(presets: readonly UserPreset[]): void {
  const storage = getLocalStorage();
  if (storage === null) {
    throw new Error("Local preset storage is unavailable");
  }

  const payload = presetEnvelopeSchema.parse({
    schemaVersion: 1,
    presets: presets.map((preset) => ({
      id: preset.id,
      name: preset.name.trim(),
      rules: sanitizeRulesForStorage(preset.rules),
      createdAt: preset.createdAt,
      updatedAt: preset.updatedAt,
    })),
  });
  storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(payload));
}
