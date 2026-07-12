import type { GeneratorAction } from "./actions";
import type { GeneratorState } from "./state";

export function generatorReducer(state: GeneratorState, action: GeneratorAction): GeneratorState {
  switch (action.type) {
    case "set-mode":
      return { ...state, mode: action.mode, copyStatus: "idle" };
    case "set-rules":
      return {
        ...state,
        rules: action.rules,
        generationStatus: "pending",
        copyStatus: "idle",
        validation: null,
      };
    case "generation-pending":
      return {
        ...state,
        generationStatus: "pending",
        copyStatus: "idle",
        validation: null,
      };
    case "generation-invalid":
      return {
        ...state,
        generationStatus: "invalid",
        diagnostics: action.diagnostics,
        normalizedRules: action.normalizedRules,
        validation: null,
        copyStatus: "idle",
      };
    case "generation-succeeded":
      return {
        ...state,
        generationStatus: "valid",
        password: action.password,
        validation: action.validation,
        diagnostics: action.diagnostics,
        normalizedRules: action.normalizedRules,
        copyStatus: "idle",
      };
    case "generation-unsupported":
      return {
        ...state,
        generationStatus: "unsupported",
        password: null,
        validation: null,
        copyStatus: "idle",
      };
    case "set-visibility":
      return { ...state, visibility: action.visibility };
    case "toggle-visibility":
      return {
        ...state,
        visibility: state.visibility === "shown" ? "hidden" : "shown",
      };
    case "set-copy-status":
      return { ...state, copyStatus: action.status };
    case "clear-result":
      return {
        ...state,
        password: null,
        validation: null,
        visibility: "hidden",
        generationStatus: "idle",
        copyStatus: "idle",
      };
    default:
      return state;
  }
}
