import { afterEach, describe, expect, it } from "vitest";

import type { PasswordRules } from "../src/core/types";
import {
  loadPresets,
  parseStoredPresets,
  PRESET_STORAGE_KEY,
  sanitizeRulesForStorage,
  savePresets,
  type UserPreset,
} from "../src/storage/presets";

function createRules(): PasswordRules {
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
    symbolCharacters: "!@#$%*-_",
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
    forbiddenSubstrings: ["alice", "example"],
    forbiddenSubstringCaseSensitive: true,
  };
}

function createPreset(): UserPreset {
  return {
    id: "preset-1",
    name: "公司 VPN",
    rules: createRules(),
    createdAt: "2026-07-12T08:00:00.000Z",
    updatedAt: "2026-07-12T08:00:00.000Z",
  };
}

afterEach(() => {
  window.localStorage.clear();
});

describe("preset storage", () => {
  it("stores a versioned envelope without forbidden fragments", () => {
    savePresets([createPreset()]);

    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain("alice");
    expect(raw).not.toContain("example");
    expect(raw).not.toContain("forbiddenSubstrings");

    const payload = JSON.parse(raw ?? "null") as { schemaVersion: number };
    expect(payload.schemaVersion).toBe(1);
  });

  it("hydrates private fields with empty values after loading", () => {
    savePresets([createPreset()]);

    const [loaded] = loadPresets();
    expect(loaded?.name).toBe("公司 VPN");
    expect(loaded?.rules.forbiddenSubstrings).toEqual([]);
    expect(loaded?.rules.forbiddenSubstringCaseSensitive).toBe(false);
  });

  it("strips unknown result-like properties before serialization", () => {
    const rulesWithUnknownData = {
      ...createRules(),
      password: "not-a-real-result",
    } as PasswordRules;

    const sanitized = sanitizeRulesForStorage(rulesWithUnknownData);
    expect(sanitized).not.toHaveProperty("password");
    expect(sanitized).not.toHaveProperty("forbiddenSubstrings");
  });

  it("returns no presets for malformed or future-version data", () => {
    expect(parseStoredPresets("not json")).toEqual([]);
    expect(parseStoredPresets('{"schemaVersion":2,"presets":[]}')).toEqual([]);
    expect(parseStoredPresets('{"schemaVersion":1,"presets":[{"name":"missing fields"}]}')).toEqual(
      [],
    );
  });

  it("reads the legacy bare-array format without restoring private fields", () => {
    const preset = createPreset();
    const legacyPreset = {
      ...preset,
      rules: sanitizeRulesForStorage(preset.rules),
    };

    const [loaded] = parseStoredPresets(JSON.stringify([legacyPreset]));
    expect(loaded?.id).toBe("preset-1");
    expect(loaded?.rules.forbiddenSubstrings).toEqual([]);
  });
});
