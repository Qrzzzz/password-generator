import type {
  NormalizedRules,
  PasswordRules,
  RuleDiagnostic,
  ValidationResult,
} from "../core/types";

export type GeneratorMode = "simple" | "advanced";
export type PasswordVisibility = "shown" | "hidden";
export type GenerationStatus = "idle" | "pending" | "valid" | "invalid" | "unsupported";
export type CopyStatus = "idle" | "copied" | "failed";

export type GeneratorAction =
  | { type: "set-mode"; mode: GeneratorMode }
  | { type: "set-rules"; rules: PasswordRules }
  | { type: "generation-pending" }
  | {
      type: "generation-invalid";
      diagnostics: RuleDiagnostic[];
      normalizedRules: NormalizedRules | null;
    }
  | {
      type: "generation-succeeded";
      password: string;
      validation: ValidationResult;
      diagnostics: RuleDiagnostic[];
      normalizedRules: NormalizedRules;
    }
  | { type: "generation-unsupported" }
  | { type: "set-visibility"; visibility: PasswordVisibility }
  | { type: "toggle-visibility" }
  | { type: "set-copy-status"; status: CopyStatus }
  | { type: "clear-result" };
