import {
  CHARACTER_CLASS_IDS,
  containsForbiddenSubstring,
  getClassIdForCharacter,
  hasBlockedSequence,
  intersectCharacters,
} from "./charsets";
import { MAX_BACKTRACK_NODES, MAX_GENERATION_ATTEMPTS } from "./constants";
import { analyzeRules, hasFeasibleEndpointAssignment } from "./analyze";
import { createCryptoRandomSource, shuffleWithRandom } from "./random";
import { validatePassword } from "./validate";
import type {
  CharacterClassId,
  NormalizedRules,
  RandomSource,
  RuleDiagnostic,
  RulesInput,
} from "./types";

export class InvalidRulesError extends Error {
  readonly diagnostics: readonly RuleDiagnostic[];

  constructor(diagnostics: readonly RuleDiagnostic[]) {
    super("当前规则存在冲突，无法生成密码。");
    this.name = "InvalidRulesError";
    this.diagnostics = diagnostics;
  }
}

export class GenerationError extends Error {
  readonly attempts: number;
  readonly visitedNodes: number;

  constructor(attempts: number, visitedNodes: number) {
    super("当前规则未发现明显冲突，但构造空间过于狭窄。请放宽字符集、位置或重复限制。");
    this.name = "GenerationError";
    this.attempts = attempts;
    this.visitedNodes = visitedNodes;
  }
}

interface SearchState {
  characters: string[];
  classCounts: Record<CharacterClassId, number>;
  characterCounts: Map<string, number>;
  distinctClasses: Set<CharacterClassId>;
}

interface SearchBudget {
  visitedNodes: number;
  exhausted: boolean;
}

function emptyClassCounts(): Record<CharacterClassId, number> {
  return { lowercase: 0, uppercase: 0, digits: 0, symbols: 0 };
}

function lengthHasBasicCapacity(length: number, rules: NormalizedRules): boolean {
  if (length < 1) return false;
  if (
    rules.repetition.maxOccurrencesPerCharacter !== null &&
    rules.availableCharacters.length * rules.repetition.maxOccurrencesPerCharacter < length
  ) {
    return false;
  }
  if (
    !rules.repetition.allowAdjacentDuplicates &&
    length > 1 &&
    rules.availableCharacters.length < 2
  ) {
    return false;
  }
  if (
    length === 1 &&
    intersectCharacters(rules.firstCharacter.candidates, rules.lastCharacter.candidates).length ===
      0
  ) {
    return false;
  }
  if (!hasFeasibleEndpointAssignment(length, rules)) return false;
  if (rules.characterMode !== "classes") return true;

  let minimum = 0;
  let maximum = 0;
  let positiveClasses = 0;
  let usableClasses = 0;
  for (const id of CHARACTER_CLASS_IDS) {
    const classRule = rules.classes[id];
    minimum += classRule.min;
    maximum += classRule.max;
    if (classRule.min > 0) positiveClasses += 1;
    if (classRule.max > 0 && classRule.characters.length > 0) usableClasses += 1;
  }
  minimum += Math.max(0, rules.minimumDistinctClasses - positiveClasses);
  return minimum <= length && maximum >= length && usableClasses >= rules.minimumDistinctClasses;
}

function getPossibleLengths(rules: NormalizedRules): number[] {
  if (rules.length.mode === "fixed") {
    return lengthHasBasicCapacity(rules.length.fixed, rules) &&
      hasLocalSequenceCapacity(rules.length.fixed, rules)
      ? [rules.length.fixed]
      : [];
  }
  if (rules.length.rangeStrategy === "maximum") {
    return lengthHasBasicCapacity(rules.length.max, rules) &&
      hasLocalSequenceCapacity(rules.length.max, rules)
      ? [rules.length.max]
      : [];
  }

  const lengths: number[] = [];
  for (let length = rules.length.min; length <= rules.length.max; length += 1) {
    if (lengthHasBasicCapacity(length, rules) && hasLocalSequenceCapacity(length, rules)) {
      lengths.push(length);
    }
  }
  return lengths;
}

function candidatesAtPosition(index: number, length: number, rules: NormalizedRules): string {
  if (length === 1) {
    return intersectCharacters(rules.firstCharacter.candidates, rules.lastCharacter.candidates);
  }
  if (index === 0) return rules.firstCharacter.candidates;
  if (index === length - 1) return rules.lastCharacter.candidates;
  return rules.availableCharacters;
}

function hasLocalSequenceCapacity(length: number, rules: NormalizedRules): boolean {
  const suffixLength = Math.max(
    2,
    ...rules.forbiddenSubstrings.map((substring) => Math.max(0, substring.length - 1)),
  );
  let suffixes = new Set([""]);

  for (let index = 0; index < length; index += 1) {
    const next = new Set<string>();
    for (const suffix of suffixes) {
      for (const character of candidatesAtPosition(index, length, rules)) {
        if (
          (!rules.repetition.allowAdjacentDuplicates && suffix.at(-1) === character) ||
          hasBlockedSequence(suffix + character, rules.repetition) ||
          containsForbiddenSubstring(
            suffix + character,
            rules.forbiddenSubstrings,
            rules.forbiddenSubstringCaseSensitive,
          )
        ) {
          continue;
        }
        next.add((suffix + character).slice(-suffixLength));
        if (next.size > 4_096) return true;
      }
    }
    if (next.size === 0) return false;
    suffixes = next;
  }
  return true;
}

function canPlaceCharacter(character: string, rules: NormalizedRules, state: SearchState): boolean {
  const occurrence = state.characterCounts.get(character) ?? 0;
  if (
    rules.repetition.maxOccurrencesPerCharacter !== null &&
    occurrence >= rules.repetition.maxOccurrencesPerCharacter
  ) {
    return false;
  }

  if (!rules.repetition.allowAdjacentDuplicates && state.characters.at(-1) === character) {
    return false;
  }

  if (rules.characterMode === "classes") {
    const id = getClassIdForCharacter(character, rules);
    if (id === null || state.classCounts[id] >= rules.classes[id].max) {
      return false;
    }
  }

  const candidate = state.characters.join("") + character;
  if (hasBlockedSequence(candidate, rules.repetition)) return false;
  if (
    containsForbiddenSubstring(
      candidate,
      rules.forbiddenSubstrings,
      rules.forbiddenSubstringCaseSensitive,
    )
  ) {
    return false;
  }
  return true;
}

function canStillSatisfy(length: number, rules: NormalizedRules, state: SearchState): boolean {
  const remaining = length - state.characters.length;
  if (remaining < 0) return false;

  const finalCandidates =
    remaining === 0
      ? []
      : [...rules.lastCharacter.candidates].filter((character) => {
          const occurrence = state.characterCounts.get(character) ?? 0;
          if (
            rules.repetition.maxOccurrencesPerCharacter !== null &&
            occurrence >= rules.repetition.maxOccurrencesPerCharacter
          ) {
            return false;
          }
          if (
            remaining === 1 &&
            !rules.repetition.allowAdjacentDuplicates &&
            state.characters.at(-1) === character
          ) {
            return false;
          }
          if (rules.characterMode === "classes") {
            const id = getClassIdForCharacter(character, rules);
            return id !== null && state.classCounts[id] < rules.classes[id].max;
          }
          return true;
        });
  if (remaining > 0 && finalCandidates.length === 0) return false;
  const middleSlots = Math.max(0, remaining - 1);

  const occurrenceLimit = rules.repetition.maxOccurrencesPerCharacter;
  if (occurrenceLimit !== null) {
    const remainingCapacity = [...rules.availableCharacters].reduce(
      (capacity, character) =>
        capacity + Math.max(0, occurrenceLimit - (state.characterCounts.get(character) ?? 0)),
      0,
    );
    if (remainingCapacity < remaining) return false;

    for (const character of rules.availableCharacters) {
      const forcedSlots = finalCandidates.length === 1 && finalCandidates[0] === character ? 1 : 0;
      if ((state.characterCounts.get(character) ?? 0) + forcedSlots > occurrenceLimit) {
        return false;
      }
    }
  }

  if (rules.characterMode !== "classes") return true;

  let minimumNeeded = 0;
  let maximumCapacity = 0;
  const guaranteedDistinct = new Set(state.distinctClasses);
  const optionalDistinct: CharacterClassId[] = [];

  for (const id of CHARACTER_CLASS_IDS) {
    const classRule = rules.classes[id];
    const used = state.classCounts[id];
    if (used > classRule.max) return false;
    const needed = Math.max(0, classRule.min - used);
    minimumNeeded += needed;
    maximumCapacity += Math.max(0, classRule.max - used);
    if (needed > 0) guaranteedDistinct.add(id);
    if (used === 0 && needed === 0 && classRule.max > 0 && classRule.characters.length > 0) {
      optionalDistinct.push(id);
    }

    const finalClasses = finalCandidates.map((character) =>
      getClassIdForCharacter(character, rules),
    );
    const possibleSlots =
      middleSlots + (finalClasses.some((candidateId) => candidateId === id) ? 1 : 0);
    const forcedSlots =
      finalClasses.length > 0 && finalClasses.every((candidateId) => candidateId === id) ? 1 : 0;
    if (used + possibleSlots < classRule.min || used + forcedSlots > classRule.max) {
      return false;
    }
  }

  const extraDistinctNeeded = Math.max(0, rules.minimumDistinctClasses - guaranteedDistinct.size);
  if (extraDistinctNeeded > optionalDistinct.length) return false;
  if (minimumNeeded + extraDistinctNeeded > remaining) return false;
  return maximumCapacity >= remaining;
}

function placementPriority(character: string, rules: NormalizedRules, state: SearchState): number {
  if (rules.characterMode !== "classes") return 0;
  const id = getClassIdForCharacter(character, rules);
  if (id === null) return 0;
  let priority = 0;
  if (state.classCounts[id] < rules.classes[id].min) priority += 4;
  if (!state.distinctClasses.has(id) && state.distinctClasses.size < rules.minimumDistinctClasses) {
    priority += 2;
  }
  return priority;
}

function place(character: string, rules: NormalizedRules, state: SearchState): void {
  state.characters.push(character);
  state.characterCounts.set(character, (state.characterCounts.get(character) ?? 0) + 1);
  if (rules.characterMode === "classes") {
    const id = getClassIdForCharacter(character, rules);
    if (id !== null) {
      state.classCounts[id] += 1;
      state.distinctClasses.add(id);
    }
  }
}

function unplace(character: string, rules: NormalizedRules, state: SearchState): void {
  state.characters.pop();
  const occurrence = (state.characterCounts.get(character) ?? 1) - 1;
  if (occurrence === 0) state.characterCounts.delete(character);
  else state.characterCounts.set(character, occurrence);

  if (rules.characterMode === "classes") {
    const id = getClassIdForCharacter(character, rules);
    if (id !== null) {
      state.classCounts[id] -= 1;
      if (state.classCounts[id] === 0) state.distinctClasses.delete(id);
    }
  }
}

function constructPassword(
  length: number,
  rules: NormalizedRules,
  random: RandomSource,
  budget: SearchBudget,
): string | null {
  const state: SearchState = {
    characters: [],
    classCounts: emptyClassCounts(),
    characterCounts: new Map(),
    distinctClasses: new Set(),
  };

  const visit = (): string | null => {
    if (state.characters.length === length) {
      const password = state.characters.join("");
      return validatePassword(password, rules).isValid ? password : null;
    }

    const index = state.characters.length;
    const baseCandidates = [...candidatesAtPosition(index, length, rules)];
    const candidates = shuffleWithRandom(baseCandidates, random).sort(
      (left, right) =>
        placementPriority(right, rules, state) - placementPriority(left, rules, state),
    );

    for (const character of candidates) {
      if (budget.visitedNodes >= MAX_BACKTRACK_NODES) {
        budget.exhausted = true;
        return null;
      }
      budget.visitedNodes += 1;
      if (!canPlaceCharacter(character, rules, state)) continue;

      place(character, rules, state);
      if (canStillSatisfy(length, rules, state)) {
        const result = visit();
        if (result !== null) return result;
      }
      unplace(character, rules, state);
    }
    return null;
  };

  return visit();
}

export function generatePassword(rulesInput: RulesInput, randomSource?: RandomSource): string {
  const analysis = analyzeRules(rulesInput);
  if (!analysis.isValid) throw new InvalidRulesError(analysis.errors);

  const rules = analysis.normalizedRules;
  const random = randomSource ?? createCryptoRandomSource();
  const lengths = getPossibleLengths(rules);
  if (lengths.length === 0) throw new GenerationError(0, 0);

  const budget: SearchBudget = { visitedNodes: 0, exhausted: false };
  let attempts = 0;
  let lengthOrder = shuffleWithRandom(lengths, random);
  while (attempts < MAX_GENERATION_ATTEMPTS && !budget.exhausted) {
    attempts += 1;
    const length = lengthOrder.pop();
    if (length === undefined) {
      lengthOrder = shuffleWithRandom(lengths, random);
      continue;
    }
    const password = constructPassword(length, rules, random, budget);
    if (password !== null) return password;
  }

  throw new GenerationError(attempts, budget.visitedNodes);
}
