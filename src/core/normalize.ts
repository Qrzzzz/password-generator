import {
  AMBIGUOUS_CHARACTERS,
  CHARACTER_CLASS_IDS,
  DIGIT_CHARACTERS,
  LOWERCASE_CHARACTERS,
  UPPERCASE_CHARACTERS,
  getPositionCandidates,
  removeCharacters,
  sanitizePrintableAscii,
  uniqueCharacters,
} from "./charsets";
import type {
  CharacterClassId,
  NormalizedCountRule,
  NormalizedRules,
  PasswordRules,
  PositionRule,
  RulesInput,
} from "./types";

function normalizePositionRule(position: PositionRule): PositionRule {
  if (position.type !== "custom") return { ...position };
  return {
    type: "custom",
    characters: sanitizePrintableAscii(position.characters),
  };
}

export function isNormalizedRules(rules: RulesInput): rules is NormalizedRules {
  return "normalized" in rules && rules.normalized === true;
}

export function normalizeRules(rules: PasswordRules): NormalizedRules {
  const effectiveMin = rules.length.mode === "fixed" ? rules.length.fixed : rules.length.min;
  const effectiveMax = rules.length.mode === "fixed" ? rules.length.fixed : rules.length.max;

  let excludedCharacters = sanitizePrintableAscii(rules.excludedCharacters);
  if (rules.excludeAmbiguousCharacters) {
    excludedCharacters = uniqueCharacters(excludedCharacters + AMBIGUOUS_CHARACTERS);
  }

  const symbolCharacters = removeCharacters(
    sanitizePrintableAscii(rules.symbolCharacters, {
      allowSpace: false,
      punctuationOnly: true,
    }),
    excludedCharacters,
  );
  const customCharacters = removeCharacters(
    sanitizePrintableAscii(rules.customCharacters),
    excludedCharacters,
  );

  const baseCharacters: Record<CharacterClassId, string> = {
    lowercase: removeCharacters(LOWERCASE_CHARACTERS, excludedCharacters),
    uppercase: removeCharacters(UPPERCASE_CHARACTERS, excludedCharacters),
    digits: removeCharacters(DIGIT_CHARACTERS, excludedCharacters),
    symbols: symbolCharacters,
  };

  const classes = Object.fromEntries(
    CHARACTER_CLASS_IDS.map((id) => {
      const source = rules.classes[id];
      const normalized: NormalizedCountRule = {
        enabled: source.enabled,
        min: source.enabled ? source.min : 0,
        max: source.enabled ? (source.max ?? effectiveMax) : 0,
        characters: source.enabled ? baseCharacters[id] : "",
      };
      return [id, normalized];
    }),
  ) as Record<CharacterClassId, NormalizedCountRule>;

  const availableCharacters =
    rules.characterMode === "custom"
      ? customCharacters
      : uniqueCharacters(CHARACTER_CLASS_IDS.map((id) => classes[id].characters).join(""));

  const firstRule = normalizePositionRule(rules.firstCharacter);
  const lastRule = normalizePositionRule(rules.lastCharacter);
  const positionContext = {
    classes,
    symbolCharacters,
    characterMode: rules.characterMode,
  } as const;

  return {
    normalized: true,
    schemaVersion: 1,
    length: {
      ...rules.length,
      effectiveMin,
      effectiveMax,
    },
    characterMode: rules.characterMode,
    classes,
    minimumDistinctClasses: rules.minimumDistinctClasses,
    symbolCharacters,
    customCharacters,
    excludedCharacters,
    availableCharacters,
    firstCharacter: {
      rule: firstRule,
      candidates: getPositionCandidates(firstRule, availableCharacters, positionContext),
    },
    lastCharacter: {
      rule: lastRule,
      candidates: getPositionCandidates(lastRule, availableCharacters, positionContext),
    },
    repetition: { ...rules.repetition },
    forbiddenSubstrings: [...new Set(rules.forbiddenSubstrings.filter(Boolean))],
    forbiddenSubstringCaseSensitive: rules.forbiddenSubstringCaseSensitive,
  };
}

export function ensureNormalizedRules(rules: RulesInput): NormalizedRules {
  return isNormalizedRules(rules) ? rules : normalizeRules(rules);
}
