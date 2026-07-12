import { useMemo, useState } from "react";
import type { CharacterClassId, PasswordRules, RuleDiagnostic } from "../../core/types";
import type { UserPreset } from "../../storage/presets";
import { CharacterClassesSection } from "../advanced/CharacterClassesSection";
import { CharacterSetSection } from "../advanced/CharacterSetSection";
import { ForbiddenContentSection } from "../advanced/ForbiddenContentSection";
import { LengthSection } from "../advanced/LengthSection";
import { PositionSection } from "../advanced/PositionSection";
import { RepetitionSection } from "../advanced/RepetitionSection";
import { PresetManager } from "../presets/PresetManager";
import { PresetPicker } from "../presets/PresetPicker";
import { SIMPLE_PRESETS } from "../simple/simplePresets";

interface ProgressiveGeneratorProps {
  moreRulesOpen: boolean;
  onMoreRulesOpenChange: (open: boolean) => void;
  rules: PasswordRules;
  diagnostics: RuleDiagnostic[];
  presets: UserPreset[];
  presetStatusMessage: string;
  onRulesChange: (rules: PasswordRules) => void;
  onRegenerate: () => void;
  regenerateDisabled: boolean;
  onSavePreset: (name: string) => void;
  onSelectPreset: (preset: UserPreset) => void;
  onDeletePreset: (id: string) => void;
}

const CLASS_OPTIONS: Array<{ id: CharacterClassId; label: string }> = [
  { id: "lowercase", label: "小写" },
  { id: "uppercase", label: "大写" },
  { id: "digits", label: "数字" },
  { id: "symbols", label: "符号" },
];

type RuleGroupId = "counts" | "position" | "repetition" | "forbidden" | "presets";

function comparableRules(rules: PasswordRules): string {
  return JSON.stringify({
    ...rules,
    forbiddenSubstrings: [],
    forbiddenSubstringCaseSensitive: false,
  });
}

function groupForField(fieldId: string): RuleGroupId {
  if (/first|last|position|excluded|ambiguous/.test(fieldId)) return "position";
  if (/repeat|sequence|occurrence/.test(fieldId)) return "repetition";
  if (/forbidden/.test(fieldId)) return "forbidden";
  if (/preset|schema/.test(fieldId)) return "presets";
  return "counts";
}

function InlineMessages({ diagnostics }: { diagnostics: RuleDiagnostic[] }) {
  const visible = diagnostics.filter((item) => item.severity !== "info");
  if (visible.length === 0) return null;

  return (
    <div className="inline-diagnostics" aria-live="polite">
      {visible.map((diagnostic) => (
        <p
          className={`inline-diagnostic severity-${diagnostic.severity}`}
          key={`${diagnostic.code}-${diagnostic.message}`}
        >
          <strong>{diagnostic.severity === "error" ? "需要调整：" : "提醒："}</strong>
          {diagnostic.message}
        </p>
      ))}
    </div>
  );
}

export function ProgressiveGenerator({
  moreRulesOpen,
  onMoreRulesOpenChange,
  rules,
  diagnostics,
  presets,
  presetStatusMessage,
  onRulesChange,
  onRegenerate,
  regenerateDisabled,
  onSavePreset,
  onSelectPreset,
  onDeletePreset,
}: ProgressiveGeneratorProps) {
  const [openGroup, setOpenGroup] = useState<RuleGroupId | null>(null);

  const activePreset = useMemo(
    () =>
      SIMPLE_PRESETS.find((preset) => comparableRules(preset.rules) === comparableRules(rules))
        ?.id ?? "custom",
    [rules],
  );

  const updateFixedLength = (value: number): void => {
    onRulesChange({
      ...rules,
      length: { ...rules.length, mode: "fixed", fixed: value, min: value, max: value },
    });
  };

  const toggleClass = (id: CharacterClassId, enabled: boolean): void => {
    const current = rules.classes[id];
    const classes = {
      ...rules.classes,
      [id]: enabled
        ? {
            enabled: true,
            min: Math.max(1, current.min),
            max: current.max === 0 ? null : current.max,
          }
        : { enabled: false, min: 0, max: 0 },
    };
    const enabledCount = Object.values(classes).filter((item) => item.enabled).length;
    onRulesChange({
      ...rules,
      classes,
      minimumDistinctClasses: Math.min(rules.minimumDistinctClasses, enabledCount),
    });
  };

  const basicLengthDiagnostics = diagnostics.filter((item) => /length/.test(item.fieldId));
  const basicClassDiagnostics = diagnostics.filter((item) =>
    /class|symbol|character/.test(item.fieldId),
  );
  const errors = diagnostics.filter((item) => item.severity === "error");

  const revealDiagnostic = (diagnostic: RuleDiagnostic): void => {
    const group = groupForField(diagnostic.fieldId);
    onMoreRulesOpenChange(true);
    setOpenGroup(group);
    window.setTimeout(() => {
      const target = document.getElementById(diagnostic.fieldId);
      const focusable = target?.matches("input, select, textarea, button")
        ? target
        : target?.querySelector<HTMLElement>("input, select, textarea, button");
      focusable?.focus();
      focusable?.scrollIntoView({ block: "center" });
    });
  };

  const toggleGroup = (group: RuleGroupId): void => {
    setOpenGroup((current) => (current === group ? null : group));
  };

  return (
    <>
      <section id="quick-rules-panel" className="generator-controls" aria-label="快速密码规则">
        <header className="generator-panel-heading">
          <div>
            <p className="panel-kicker">QUICK SETUP</p>
            <h2>恰到好处的随机性</h2>
          </div>
          <p>选择方案，再按需要微调长度与字符组合。</p>
        </header>

        <div className="preset-row">
          <label htmlFor="quick-preset">方案</label>
          <select
            id="quick-preset"
            value={activePreset}
            onChange={(event) => {
              const preset = SIMPLE_PRESETS.find((item) => item.id === event.currentTarget.value);
              if (preset) onRulesChange(structuredClone(preset.rules));
            }}
          >
            {SIMPLE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
            <option value="custom">自定义</option>
          </select>
        </div>

        <div className="length-control">
          <label htmlFor="password-length">
            <span>长度</span>
            <span className="length-value" aria-live="polite">
              {rules.length.mode === "fixed"
                ? rules.length.fixed
                : `${rules.length.min}–${rules.length.max}`}
            </span>
          </label>
          <input
            id="password-length"
            type="range"
            min={1}
            max={64}
            value={
              rules.length.mode === "fixed"
                ? Math.min(64, Math.max(1, rules.length.fixed))
                : Math.min(64, Math.max(1, rules.length.max))
            }
            onChange={(event) => updateFixedLength(Number(event.currentTarget.value))}
          />
          <InlineMessages diagnostics={basicLengthDiagnostics} />
        </div>

        <div className="basic-class-toggles" role="group" aria-label="使用的字符类别">
          {CLASS_OPTIONS.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                checked={rules.classes[option.id].enabled}
                disabled={rules.characterMode === "custom"}
                onChange={(event) => toggleClass(option.id, event.currentTarget.checked)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {rules.characterMode === "custom" ? (
          <p className="custom-mode-note">当前使用自定义字符池，请在“更多规则”中调整。</p>
        ) : null}
        <InlineMessages diagnostics={basicClassDiagnostics} />

        <div className="regenerate-row">
          <button
            className="button button-secondary"
            type="button"
            onClick={onRegenerate}
            disabled={regenerateDisabled}
          >
            重新生成
          </button>
        </div>

        {errors.length > 0 ? (
          <div className="rule-conflict" role="alert">
            <span>当前规则互相冲突，无法生成密码。</span>
            <button
              className="text-button"
              type="button"
              onClick={() => revealDiagnostic(errors[0]!)}
            >
              查看冲突项
            </button>
          </div>
        ) : null}
      </section>

      {moreRulesOpen ? (
        <aside id="more-rules-panel" className="more-rules-panel" aria-labelledby="more-rules-tab">
          <header className="advanced-panel-heading">
            <div>
              <p className="panel-kicker">RULE STUDIO</p>
              <h2>精细规则</h2>
            </div>
            <span className="advanced-count">5 组</span>
          </header>
          <p className="advanced-panel-description">
            按网站要求逐项展开；未启用的规则不会影响当前密码。
          </p>

          <div className="rule-accordion">
            <button
              type="button"
              aria-expanded={openGroup === "counts"}
              aria-controls="rule-group-counts"
              onClick={() => toggleGroup("counts")}
            >
              <span>长度、字符数量与允许符号</span>
              <span aria-hidden="true">›</span>
            </button>
            {openGroup === "counts" ? (
              <div id="rule-group-counts" className="rule-group-panel">
                <LengthSection rules={rules} onChange={onRulesChange} />
                <CharacterClassesSection
                  rules={rules}
                  onChange={onRulesChange}
                  showEnabledToggles={false}
                />
                <CharacterSetSection rules={rules} onChange={onRulesChange} />
                <InlineMessages
                  diagnostics={diagnostics.filter(
                    (item) => groupForField(item.fieldId) === "counts",
                  )}
                />
              </div>
            ) : null}

            <button
              type="button"
              aria-expanded={openGroup === "position"}
              aria-controls="rule-group-position"
              onClick={() => toggleGroup("position")}
            >
              <span>首尾字符限制</span>
              <span aria-hidden="true">›</span>
            </button>
            {openGroup === "position" ? (
              <div id="rule-group-position" className="rule-group-panel">
                <PositionSection rules={rules} onChange={onRulesChange} />
                <InlineMessages
                  diagnostics={diagnostics.filter(
                    (item) => groupForField(item.fieldId) === "position",
                  )}
                />
              </div>
            ) : null}

            <button
              type="button"
              aria-expanded={openGroup === "repetition"}
              aria-controls="rule-group-repetition"
              onClick={() => toggleGroup("repetition")}
            >
              <span>重复与连续字符</span>
              <span aria-hidden="true">›</span>
            </button>
            {openGroup === "repetition" ? (
              <div id="rule-group-repetition" className="rule-group-panel">
                <RepetitionSection rules={rules} onChange={onRulesChange} />
                <InlineMessages
                  diagnostics={diagnostics.filter(
                    (item) => groupForField(item.fieldId) === "repetition",
                  )}
                />
              </div>
            ) : null}

            <button
              type="button"
              aria-expanded={openGroup === "forbidden"}
              aria-controls="rule-group-forbidden"
              onClick={() => toggleGroup("forbidden")}
            >
              <span>禁止出现的内容</span>
              <span aria-hidden="true">›</span>
            </button>
            {openGroup === "forbidden" ? (
              <div id="rule-group-forbidden" className="rule-group-panel">
                <ForbiddenContentSection rules={rules} onChange={onRulesChange} />
                <InlineMessages
                  diagnostics={diagnostics.filter(
                    (item) => groupForField(item.fieldId) === "forbidden",
                  )}
                />
              </div>
            ) : null}

            <button
              type="button"
              aria-expanded={openGroup === "presets"}
              aria-controls="rule-group-presets"
              onClick={() => toggleGroup("presets")}
            >
              <span>保存或载入规则方案</span>
              <span aria-hidden="true">›</span>
            </button>
            {openGroup === "presets" ? (
              <div id="rule-group-presets" className="rule-group-panel preset-rule-group">
                <PresetPicker
                  onSelect={(presetRules) =>
                    onRulesChange({
                      ...presetRules,
                      forbiddenSubstrings: [...rules.forbiddenSubstrings],
                      forbiddenSubstringCaseSensitive: rules.forbiddenSubstringCaseSensitive,
                    })
                  }
                />
                <PresetManager
                  presets={presets}
                  statusMessage={presetStatusMessage}
                  onSave={onSavePreset}
                  onSelect={onSelectPreset}
                  onDelete={onDeletePreset}
                />
                <InlineMessages
                  diagnostics={diagnostics.filter(
                    (item) => groupForField(item.fieldId) === "presets",
                  )}
                />
              </div>
            ) : null}
          </div>
        </aside>
      ) : (
        <aside
          id="more-rules-panel"
          className="more-rules-panel"
          aria-labelledby="more-rules-tab"
          hidden
        />
      )}
    </>
  );
}
