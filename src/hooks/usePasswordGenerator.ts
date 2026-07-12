import { useCallback, useEffect, useReducer, useRef } from "react";
import { generatorReducer } from "../app/reducer";
import { createInitialState } from "../app/state";
import type { CopyStatus, GeneratorMode, PasswordVisibility } from "../app/actions";
import { analyzeRules, generatePassword, validatePassword } from "../core";
import type { PasswordRules, RuleDiagnostic } from "../core/types";

const REGENERATION_DELAY_MS = 180;

function supportsSecureRandom(): boolean {
  return typeof globalThis.crypto?.getRandomValues === "function";
}

export function usePasswordGenerator(initialRules: PasswordRules) {
  const [state, dispatch] = useReducer(generatorReducer, initialRules, createInitialState);
  const firstRun = useRef(true);
  const generationVersion = useRef(0);

  const runGeneration = useCallback((rules: PasswordRules, version: number): void => {
    if (!supportsSecureRandom()) {
      if (version === generationVersion.current) dispatch({ type: "generation-unsupported" });
      return;
    }

    const analysis = analyzeRules(rules);
    if (version !== generationVersion.current) return;

    if (!analysis.isValid) {
      dispatch({
        type: "generation-invalid",
        diagnostics: analysis.diagnostics,
        normalizedRules: analysis.normalizedRules,
      });
      return;
    }

    try {
      const password = generatePassword(analysis.normalizedRules);
      const validation = validatePassword(password, analysis.normalizedRules);
      if (version !== generationVersion.current) return;

      if (!validation.isValid) {
        const diagnostic: RuleDiagnostic = {
          severity: "error",
          code: "independent-validation-failed",
          message: "生成结果未通过独立验证",
          reason: "生成器返回的结果与当前结构化规则不一致。",
          suggestion: "请重新生成；如果问题持续出现，请报告此问题。",
          fieldId: "character-classes-section",
        };
        dispatch({
          type: "generation-invalid",
          diagnostics: [...analysis.diagnostics, diagnostic],
          normalizedRules: analysis.normalizedRules,
        });
        return;
      }

      dispatch({
        type: "generation-succeeded",
        password,
        validation,
        diagnostics: analysis.diagnostics,
        normalizedRules: analysis.normalizedRules,
      });
    } catch {
      const diagnostic: RuleDiagnostic = {
        severity: "error",
        code: "generation-space-exhausted",
        message: "当前构造空间过于狭窄",
        reason: "规则没有明显的静态冲突，但生成器在安全上限内未找到可用结果。",
        suggestion: "请放宽字符集、位置、禁止片段或重复限制。",
        fieldId: "repetition-section",
      };
      dispatch({
        type: "generation-invalid",
        diagnostics: [...analysis.diagnostics, diagnostic],
        normalizedRules: analysis.normalizedRules,
      });
    }
  }, []);

  useEffect(() => {
    const version = ++generationVersion.current;
    const analysis = analyzeRules(state.rules);
    if (!analysis.isValid) {
      dispatch({
        type: "generation-invalid",
        diagnostics: analysis.diagnostics,
        normalizedRules: analysis.normalizedRules,
      });
      return;
    }
    const delay = firstRun.current ? 0 : REGENERATION_DELAY_MS;
    firstRun.current = false;
    if (delay > 0) dispatch({ type: "generation-pending" });
    const timer = window.setTimeout(() => runGeneration(state.rules, version), delay);
    return () => window.clearTimeout(timer);
  }, [runGeneration, state.rules]);

  const setRules = useCallback((rules: PasswordRules): void => {
    dispatch({ type: "set-rules", rules });
  }, []);

  const regenerate = useCallback((): void => {
    const version = ++generationVersion.current;
    dispatch({ type: "generation-pending" });
    runGeneration(state.rules, version);
  }, [runGeneration, state.rules]);

  const setMode = useCallback((mode: GeneratorMode): void => {
    dispatch({ type: "set-mode", mode });
  }, []);

  const setVisibility = useCallback((visibility: PasswordVisibility): void => {
    dispatch({ type: "set-visibility", visibility });
  }, []);

  const toggleVisibility = useCallback((): void => {
    dispatch({ type: "toggle-visibility" });
  }, []);

  const setCopyStatus = useCallback((status: CopyStatus): void => {
    dispatch({ type: "set-copy-status", status });
  }, []);

  const clearResult = useCallback((): void => {
    generationVersion.current += 1;
    dispatch({ type: "clear-result" });
  }, []);

  return {
    state,
    setRules,
    regenerate,
    setMode,
    setVisibility,
    toggleVisibility,
    setCopyStatus,
    clearResult,
  };
}
