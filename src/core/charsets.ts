import type { CharacterClassId, NormalizedRules, PositionRule } from "./types";

export const LOWERCASE_CHARACTERS = "abcdefghijklmnopqrstuvwxyz";
export const UPPERCASE_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const DIGIT_CHARACTERS = "0123456789";
export const ASCII_PUNCTUATION_CHARACTERS = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
export const DEFAULT_SYMBOL_CHARACTERS = "!@#$%*-_";
export const AMBIGUOUS_CHARACTERS = "0O1Il|";

export const CHARACTER_CLASS_IDS: readonly CharacterClassId[] = [
  "lowercase",
  "uppercase",
  "digits",
  "symbols",
];

export const CHARACTER_CLASS_LABELS: Record<CharacterClassId, string> = {
  lowercase: "小写字母",
  uppercase: "大写字母",
  digits: "数字",
  symbols: "特殊字符",
};

export function uniqueCharacters(value: string): string {
  return [...new Set(value)].join("");
}

export function isPrintableAscii(character: string): boolean {
  if (character.length !== 1) return false;
  const code = character.charCodeAt(0);
  return code >= 0x20 && code <= 0x7e;
}

export function isAsciiPunctuation(character: string): boolean {
  return character.length === 1 && ASCII_PUNCTUATION_CHARACTERS.includes(character);
}

export function sanitizePrintableAscii(
  value: string,
  options: { allowSpace?: boolean; punctuationOnly?: boolean } = {},
): string {
  const { allowSpace = true, punctuationOnly = false } = options;
  const output: string[] = [];
  const seen = new Set<string>();

  for (const character of value) {
    if (!isPrintableAscii(character)) continue;
    if (!allowSpace && character === " ") continue;
    if (punctuationOnly && !isAsciiPunctuation(character)) continue;
    if (seen.has(character)) continue;
    seen.add(character);
    output.push(character);
  }

  return output.join("");
}

export function removeCharacters(value: string, excluded: string): string {
  const excludedSet = new Set(excluded);
  return [...value].filter((character) => !excludedSet.has(character)).join("");
}

export function intersectCharacters(left: string, right: string): string {
  const rightSet = new Set(right);
  return uniqueCharacters([...left].filter((character) => rightSet.has(character)).join(""));
}

export function classifyAsciiCharacter(character: string): CharacterClassId | null {
  if (LOWERCASE_CHARACTERS.includes(character)) return "lowercase";
  if (UPPERCASE_CHARACTERS.includes(character)) return "uppercase";
  if (DIGIT_CHARACTERS.includes(character)) return "digits";
  if (isAsciiPunctuation(character)) return "symbols";
  return null;
}

export function getClassIdForCharacter(
  character: string,
  rules: NormalizedRules,
): CharacterClassId | null {
  if (rules.characterMode === "custom") {
    return classifyAsciiCharacter(character);
  }

  for (const id of CHARACTER_CLASS_IDS) {
    if (rules.classes[id].characters.includes(character)) return id;
  }
  return null;
}

export function getPositionCandidates(
  position: PositionRule,
  availableCharacters: string,
  rules: Pick<NormalizedRules, "classes" | "symbolCharacters" | "characterMode">,
): string {
  const candidatesForClass = (id: CharacterClassId): string => {
    if (rules.characterMode === "classes") {
      return rules.classes[id].characters;
    }
    return [...availableCharacters]
      .filter((character) => classifyAsciiCharacter(character) === id)
      .join("");
  };

  let requested: string;
  switch (position.type) {
    case "any":
      requested = availableCharacters;
      break;
    case "letter":
      requested = candidatesForClass("lowercase") + candidatesForClass("uppercase");
      break;
    case "lowercase":
      requested = candidatesForClass("lowercase");
      break;
    case "uppercase":
      requested = candidatesForClass("uppercase");
      break;
    case "digit":
      requested = candidatesForClass("digits");
      break;
    case "symbol":
      requested = candidatesForClass("symbols");
      break;
    case "not-symbol":
      requested = [...availableCharacters]
        .filter((character) => classifyAsciiCharacter(character) !== "symbols")
        .join("");
      break;
    case "custom":
      requested = sanitizePrintableAscii(position.characters);
      break;
  }

  return intersectCharacters(requested, availableCharacters);
}

export function matchesPositionRule(
  character: string,
  normalizedPositionCandidates: string,
): boolean {
  return normalizedPositionCandidates.includes(character);
}

export function hasBlockedSequence(value: string, rules: NormalizedRules["repetition"]): boolean {
  if (
    !rules.blockAscendingLetters &&
    !rules.blockDescendingLetters &&
    !rules.blockAscendingDigits &&
    !rules.blockDescendingDigits
  ) {
    return false;
  }

  for (let index = 2; index < value.length; index += 1) {
    const a = value[index - 2];
    const b = value[index - 1];
    const c = value[index];
    if (a === undefined || b === undefined || c === undefined) continue;

    const letters = [a, b, c].every((character) => /[A-Za-z]/.test(character));
    if (letters) {
      const firstCode = a.toLowerCase().charCodeAt(0);
      const secondCode = b.toLowerCase().charCodeAt(0);
      const thirdCode = c.toLowerCase().charCodeAt(0);
      if (
        rules.blockAscendingLetters &&
        secondCode === firstCode + 1 &&
        thirdCode === secondCode + 1
      ) {
        return true;
      }
      if (
        rules.blockDescendingLetters &&
        secondCode === firstCode - 1 &&
        thirdCode === secondCode - 1
      ) {
        return true;
      }
    }

    const digits = [a, b, c].every((character) => /[0-9]/.test(character));
    if (digits) {
      const firstCode = a.charCodeAt(0);
      const secondCode = b.charCodeAt(0);
      const thirdCode = c.charCodeAt(0);
      if (
        rules.blockAscendingDigits &&
        secondCode === firstCode + 1 &&
        thirdCode === secondCode + 1
      ) {
        return true;
      }
      if (
        rules.blockDescendingDigits &&
        secondCode === firstCode - 1 &&
        thirdCode === secondCode - 1
      ) {
        return true;
      }
    }
  }

  return false;
}

export function containsForbiddenSubstring(
  value: string,
  forbiddenSubstrings: readonly string[],
  caseSensitive: boolean,
): boolean {
  const candidate = caseSensitive ? value : value.toLocaleLowerCase("en-US");
  return forbiddenSubstrings.some((substring) => {
    if (substring.length === 0) return false;
    const forbidden = caseSensitive ? substring : substring.toLocaleLowerCase("en-US");
    return candidate.includes(forbidden);
  });
}
