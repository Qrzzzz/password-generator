export type CharacterClassId = "lowercase" | "uppercase" | "digits" | "symbols";

export interface CountRule {
  enabled: boolean;
  min: number;
  max: number | null;
}

export interface LengthRule {
  mode: "fixed" | "range";
  fixed: number;
  min: number;
  max: number;
  rangeStrategy: "maximum" | "random";
}

export type PositionRule =
  | { type: "any" }
  | { type: "letter" }
  | { type: "lowercase" }
  | { type: "uppercase" }
  | { type: "digit" }
  | { type: "symbol" }
  | { type: "not-symbol" }
  | { type: "custom"; characters: string };

export interface PasswordRules {
  schemaVersion: 1;
  length: LengthRule;
  characterMode: "classes" | "custom";
  classes: Record<CharacterClassId, CountRule>;
  minimumDistinctClasses: number;
  symbolCharacters: string;
  customCharacters: string;
  excludedCharacters: string;
  excludeAmbiguousCharacters: boolean;
  firstCharacter: PositionRule;
  lastCharacter: PositionRule;
  repetition: {
    allowAdjacentDuplicates: boolean;
    maxOccurrencesPerCharacter: number | null;
    blockAscendingLetters: boolean;
    blockDescendingLetters: boolean;
    blockAscendingDigits: boolean;
    blockDescendingDigits: boolean;
  };
  forbiddenSubstrings: string[];
  forbiddenSubstringCaseSensitive: boolean;
}

export interface NormalizedCountRule {
  enabled: boolean;
  min: number;
  max: number;
  characters: string;
}

export interface NormalizedPositionRule {
  rule: PositionRule;
  candidates: string;
}

export interface NormalizedRules {
  readonly normalized: true;
  schemaVersion: 1;
  length: LengthRule & { effectiveMin: number; effectiveMax: number };
  characterMode: "classes" | "custom";
  classes: Record<CharacterClassId, NormalizedCountRule>;
  minimumDistinctClasses: number;
  symbolCharacters: string;
  customCharacters: string;
  excludedCharacters: string;
  availableCharacters: string;
  firstCharacter: NormalizedPositionRule;
  lastCharacter: NormalizedPositionRule;
  repetition: PasswordRules["repetition"];
  forbiddenSubstrings: string[];
  forbiddenSubstringCaseSensitive: boolean;
}

export type RuleDiagnosticSeverity = "error" | "warning" | "info";

export interface RuleDiagnostic {
  severity: RuleDiagnosticSeverity;
  code: string;
  message: string;
  reason: string;
  suggestion: string;
  fieldId: string;
}

export interface RuleAnalysis {
  normalizedRules: NormalizedRules;
  diagnostics: RuleDiagnostic[];
  isValid: boolean;
  errors: RuleDiagnostic[];
  warnings: RuleDiagnostic[];
  infos: RuleDiagnostic[];
}

export interface ValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  message: string;
  fieldId: string;
}

export interface ValidationResult {
  isValid: boolean;
  checks: ValidationCheck[];
  passedCount: number;
  totalCount: number;
  failures: ValidationCheck[];
}

export interface RandomSource {
  nextInt(maxExclusive: number): number;
}

export interface RandomValuesSource {
  getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer>;
}

export interface BuiltInPreset {
  id: string;
  name: string;
  description: string;
  rules: PasswordRules;
}

export type RulesInput = PasswordRules | NormalizedRules;
