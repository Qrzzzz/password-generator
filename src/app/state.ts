import type {
  NormalizedRules,
  PasswordRules,
  RuleDiagnostic,
  ValidationResult,
} from "../core/types";
import type { CopyStatus, GenerationStatus, GeneratorMode, PasswordVisibility } from "./actions";

export interface GeneratorState {
  mode: GeneratorMode;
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
    mode: "simple",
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
