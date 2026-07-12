import { useCallback, useMemo, useState } from "react";
import { AppFooter } from "./components/AppFooter";
import { AppHeader } from "./components/AppHeader";
import { PasswordOutput } from "./components/PasswordOutput";
import type { PasswordRules } from "./core/types";
import { ProgressiveGenerator } from "./features/progressive/ProgressiveGenerator";
import { DEFAULT_PASSWORD_RULES } from "./features/simple/simplePresets";
import { useAppearance } from "./hooks/useAppearance";
import { useClipboard } from "./hooks/useClipboard";
import { usePageVisibility } from "./hooks/usePageVisibility";
import { usePasswordGenerator } from "./hooks/usePasswordGenerator";
import { loadPresets, savePresets, type UserPreset } from "./storage/presets";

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
    setVisibility,
    toggleVisibility,
    setCopyStatus,
    clearResult,
  } = usePasswordGenerator(cloneRules(DEFAULT_PASSWORD_RULES));
  const [presets, setPresets] = useState<UserPreset[]>(loadPresets);
  const [presetStatusMessage, setPresetStatusMessage] = useState("");
  const [moreRulesOpen, setMoreRulesOpen] = useState(false);

  const hidePassword = useCallback((): void => setVisibility("hidden"), [setVisibility]);
  usePageVisibility(hidePassword);

  const updateRules = (rules: PasswordRules): void => {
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

      <main className={`page-main${moreRulesOpen ? " has-more-rules" : ""}`}>
        <section
          className={`workbench${moreRulesOpen ? " is-expanded" : ""}`}
          aria-label="密码生成工作台"
        >
          <nav className="workbench-tabs" aria-label="生成器板块">
            <button
              className={`workbench-tab${moreRulesOpen ? "" : " is-active"}`}
              type="button"
              aria-label="快速生成"
              aria-current={moreRulesOpen ? undefined : "page"}
              aria-controls="quick-rules-panel"
              onClick={() => setMoreRulesOpen(false)}
            >
              <span className="tab-icon tab-icon-spark" aria-hidden="true">
                ✦
              </span>
              <span className="tab-copy">
                <strong>快速生成</strong>
                <small>常用设置</small>
              </span>
            </button>
            <button
              id="more-rules-tab"
              className={`workbench-tab${moreRulesOpen ? " is-active" : ""}`}
              type="button"
              aria-label="更多规则"
              aria-expanded={moreRulesOpen}
              aria-controls="more-rules-panel"
              onClick={() => setMoreRulesOpen((open) => !open)}
            >
              <span className="tab-icon tab-icon-sliders" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="tab-copy">
                <strong>更多规则</strong>
                <small>精细约束</small>
              </span>
              <span className="tab-state" aria-hidden="true">
                {moreRulesOpen ? "收起" : "展开"}
              </span>
            </button>
          </nav>

          <PasswordOutput
            password={state.password}
            visibility={state.visibility}
            generationStatus={state.generationStatus}
            copyStatus={state.copyStatus}
            usedClasses={usedClasses}
            passedChecks={state.validation?.passedCount ?? 0}
            totalChecks={state.validation?.totalCount ?? 0}
            onCopy={() => void copyPassword()}
            onToggleVisibility={toggleVisibility}
            onClear={clearResult}
          />

          <ProgressiveGenerator
            moreRulesOpen={moreRulesOpen}
            onMoreRulesOpenChange={setMoreRulesOpen}
            rules={state.rules}
            diagnostics={state.diagnostics}
            presets={presets}
            presetStatusMessage={presetStatusMessage}
            onRulesChange={updateRules}
            onRegenerate={regenerate}
            regenerateDisabled={state.generationStatus === "unsupported"}
            onSavePreset={saveCurrentPreset}
            onSelectPreset={selectSavedPreset}
            onDeletePreset={deletePreset}
          />
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
