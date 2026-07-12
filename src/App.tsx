import { useCallback, useMemo, useRef, useState } from "react";
import { AppFooter } from "./components/AppFooter";
import { AppHeader } from "./components/AppHeader";
import { ModeTabs } from "./components/ModeTabs";
import { PasswordOutput } from "./components/PasswordOutput";
import { summarizeRules } from "./core";
import type { PasswordRules } from "./core/types";
import { AdvancedMode } from "./features/advanced/AdvancedMode";
import type { ComplianceItem } from "./features/compliance/ComplianceReport";
import { SimpleMode } from "./features/simple/SimpleMode";
import { DEFAULT_PASSWORD_RULES } from "./features/simple/simplePresets";
import { useAppearance } from "./hooks/useAppearance";
import { useClipboard } from "./hooks/useClipboard";
import { usePageVisibility } from "./hooks/usePageVisibility";
import { usePasswordGenerator } from "./hooks/usePasswordGenerator";
import { loadPresets, savePresets, type UserPreset } from "./storage/presets";
import type { GeneratorMode } from "./app/actions";

function cloneRules(rules: PasswordRules): PasswordRules {
  return structuredClone(rules);
}

function withoutPrivateFragments(rules: PasswordRules): PasswordRules {
  return {
    ...cloneRules(rules),
    forbiddenSubstrings: [],
    forbiddenSubstringCaseSensitive: false,
  };
}

function createPresetId(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return `preset-${[...bytes].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function usedCharacterClasses(password: string | null): string[] {
  if (!password) return [];
  const classes: string[] = [];
  if (/[a-z]/.test(password)) classes.push("小写");
  if (/[A-Z]/.test(password)) classes.push("大写");
  if (/[0-9]/.test(password)) classes.push("数字");
  if (/[^A-Za-z0-9]/.test(password)) classes.push("特殊字符");
  return classes;
}

export default function App() {
  const { appearance, setAppearance } = useAppearance();
  const { copyText } = useClipboard();
  const {
    state,
    setRules,
    regenerate,
    setMode,
    setVisibility,
    toggleVisibility,
    setCopyStatus,
    clearResult,
  } = usePasswordGenerator(cloneRules(DEFAULT_PASSWORD_RULES));
  const [presets, setPresets] = useState<UserPreset[]>(loadPresets);
  const [presetStatusMessage, setPresetStatusMessage] = useState("");
  const simpleRulesRef = useRef<PasswordRules>(cloneRules(DEFAULT_PASSWORD_RULES));
  const advancedRulesRef = useRef<PasswordRules>(cloneRules(DEFAULT_PASSWORD_RULES));

  const hidePassword = useCallback((): void => setVisibility("hidden"), [setVisibility]);
  usePageVisibility(hidePassword);

  const summary = useMemo(() => {
    try {
      return summarizeRules(state.rules);
    } catch {
      return ["当前规则需要修正后才能生成完整摘要。"];
    }
  }, [state.rules]);

  const complianceItems = useMemo<ComplianceItem[]>(
    () =>
      state.validation?.checks.map((check) => ({
        id: check.id,
        label: check.label,
        passed: check.passed,
        detail: check.message,
      })) ?? [],
    [state.validation],
  );

  const switchMode = (mode: GeneratorMode): void => {
    if (mode === state.mode) return;
    if (mode === "advanced") {
      setMode(mode);
      setRules(cloneRules(advancedRulesRef.current));
      return;
    }

    advancedRulesRef.current = cloneRules(state.rules);
    setMode(mode);
    setRules(cloneRules(simpleRulesRef.current));
  };

  const selectSimplePreset = (rules: PasswordRules): void => {
    simpleRulesRef.current = cloneRules(rules);
    setRules(rules);
  };

  const updateAdvancedRules = (rules: PasswordRules): void => {
    advancedRulesRef.current = cloneRules(rules);
    setRules(rules);
    setPresetStatusMessage("");
  };

  const saveCurrentPreset = (name: string): void => {
    try {
      const now = new Date().toISOString();
      const cleanRules = withoutPrivateFragments(state.rules);
      const existingIndex = presets.findIndex(
        (preset) => preset.name.localeCompare(name, "zh-CN", { sensitivity: "base" }) === 0,
      );
      const next = [...presets];

      if (existingIndex >= 0) {
        const existing = next[existingIndex];
        if (!existing) return;
        next[existingIndex] = { ...existing, name, rules: cleanRules, updatedAt: now };
      } else {
        next.push({
          id: createPresetId(),
          name,
          rules: cleanRules,
          createdAt: now,
          updatedAt: now,
        });
      }

      savePresets(next);
      setPresets(next);
      setPresetStatusMessage(existingIndex >= 0 ? "已更新同名预设。" : "预设已保存在本机。");
    } catch {
      setPresetStatusMessage("保存失败：本地存储不可用、安全随机不可用或空间不足。");
    }
  };

  const selectSavedPreset = (preset: UserPreset): void => {
    const nextRules: PasswordRules = {
      ...cloneRules(preset.rules),
      forbiddenSubstrings: [...state.rules.forbiddenSubstrings],
      forbiddenSubstringCaseSensitive: state.rules.forbiddenSubstringCaseSensitive,
    };
    advancedRulesRef.current = cloneRules(nextRules);
    setRules(nextRules);
    setPresetStatusMessage(`已载入“${preset.name}”；临时禁止片段保持不变。`);
  };

  const deletePreset = (id: string): void => {
    const target = presets.find((preset) => preset.id === id);
    const next = presets.filter((preset) => preset.id !== id);
    try {
      savePresets(next);
      setPresets(next);
      setPresetStatusMessage(target ? `已删除“${target.name}”。` : "预设已删除。");
    } catch {
      setPresetStatusMessage("删除失败：无法更新本地预设。");
    }
  };

  const copyPassword = async (): Promise<void> => {
    if (state.generationStatus !== "valid" || !state.password) return;
    const copied = await copyText(state.password);
    setCopyStatus(copied ? "copied" : "failed");
  };

  const usedClasses = useMemo(
    () => usedCharacterClasses(state.generationStatus === "valid" ? state.password : null),
    [state.generationStatus, state.password],
  );

  return (
    <div className="app-shell">
      <AppHeader appearance={appearance} onAppearanceChange={setAppearance} />

      <main className="page-main">
        <section className="hero" aria-labelledby="page-title">
          <p className="hero-kicker">LOCAL UTILITY / 01</p>
          <h1 id="page-title">按规则，生成一条真正能用的密码。</h1>
          <p className="hero-description">
            为普通网站直接生成，也能处理长度、字符类别、允许符号、重复限制和首尾位置等复杂要求。
          </p>
          <ul className="trust-list" aria-label="工具特性">
            <li>Web Crypto</li>
            <li>完全本地</li>
            <li>不保存密码</li>
          </ul>
        </section>

        <section className="workbench" aria-label="密码生成工作台">
          <ModeTabs value={state.mode} onChange={switchMode} />
          <PasswordOutput
            password={state.password}
            visibility={state.visibility}
            generationStatus={state.generationStatus}
            copyStatus={state.copyStatus}
            usedClasses={usedClasses}
            passedChecks={state.validation?.passedCount ?? 0}
            totalChecks={state.validation?.totalCount ?? 0}
            onCopy={() => void copyPassword()}
            onRegenerate={regenerate}
            onToggleVisibility={toggleVisibility}
            onClear={clearResult}
          />

          {state.mode === "simple" ? (
            <SimpleMode rules={state.rules} onSelectPreset={selectSimplePreset} />
          ) : (
            <AdvancedMode
              rules={state.rules}
              diagnostics={state.diagnostics}
              summary={summary}
              complianceItems={complianceItems}
              resultIsCurrent={state.generationStatus === "valid"}
              presets={presets}
              presetStatusMessage={presetStatusMessage}
              onRulesChange={updateAdvancedRules}
              onSavePreset={saveCurrentPreset}
              onSelectPreset={selectSavedPreset}
              onDeletePreset={deletePreset}
            />
          )}
        </section>

        <section className="privacy-section" aria-labelledby="privacy-title">
          <div className="privacy-intro">
            <p className="eyebrow">PRIVACY / ALGORITHM</p>
            <h2 id="privacy-title">边界写清楚，结果才可信。</h2>
          </div>
          <article className="principle">
            <h3>只在当前页面处理</h3>
            <p>
              页面资源加载完成后不再请求外部服务。密码不进入 URL、浏览器存储、Cookie、日志或预设。
            </p>
          </article>
          <article className="principle">
            <h3>生成与验证相互独立</h3>
            <p>
              所有随机选择都来自 crypto.getRandomValues()；结果只有通过独立规则验证器后才允许复制。
            </p>
          </article>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
