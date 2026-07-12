import type {
  NormalizedRules,
  PasswordRules,
  RuleDiagnostic,
  ValidationResult,
} from "../core/types";
import type { CopyStatus, GenerationStatus, PasswordVisibility } from "./actions";

export interface GeneratorState {
  rules: PasswordRules;
  normalizedRules: NormalizedRules | null;
  diagnostics: RuleDiagnostic[];
  password: string | null;
  validation: ValidationResult | null;
  visibility: PasswordVisibility;
  generationStatus: GenerationStatus;
  copyStatus: CopyStatus;
}

export function createInitialState(rules: PasswordRules): GeneratorState {
  return {
    rules,
    normalizedRules: null,
    diagnostics: [],
    password: null,
    validation: null,
    visibility: "shown",
    generationStatus: "idle",
    copyStatus: "idle",
  };
}
