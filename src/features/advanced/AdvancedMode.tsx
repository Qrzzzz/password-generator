import type { PasswordRules, RuleDiagnostic } from "../../core/types";
import type { UserPreset } from "../../storage/presets";
import { ComplianceReport, type ComplianceItem } from "../compliance/ComplianceReport";
import { RuleDiagnostics } from "../diagnostics/RuleDiagnostics";
import { RuleSummary } from "../diagnostics/RuleSummary";
import { PresetManager } from "../presets/PresetManager";
import { PresetPicker } from "../presets/PresetPicker";
import { CharacterClassesSection } from "./CharacterClassesSection";
import { CharacterSetSection } from "./CharacterSetSection";
import { ForbiddenContentSection } from "./ForbiddenContentSection";
import { LengthSection } from "./LengthSection";
import { PositionSection } from "./PositionSection";
import { RepetitionSection } from "./RepetitionSection";

interface AdvancedModeProps {
  rules: PasswordRules;
  diagnostics: RuleDiagnostic[];
  summary: string[];
  complianceItems: ComplianceItem[];
  resultIsCurrent: boolean;
  presets: UserPreset[];
  presetStatusMessage: string;
  onRulesChange: (rules: PasswordRules) => void;
  onSavePreset: (name: string) => void;
  onSelectPreset: (preset: UserPreset) => void;
  onDeletePreset: (id: string) => void;
}

export function AdvancedMode({
  rules,
  diagnostics,
  summary,
  complianceItems,
  resultIsCurrent,
  presets,
  presetStatusMessage,
  onRulesChange,
  onSavePreset,
  onSelectPreset,
  onDeletePreset,
}: AdvancedModeProps) {
  return (
    <section
      id="advanced-mode-panel"
      className="advanced-mode"
      role="tabpanel"
      aria-labelledby="advanced-mode-tab"
    >
      <div className="advanced-toolbar">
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
      </div>

      <div className="advanced-layout">
        <div className="rule-editor" aria-label="高级规则设置">
          <div className="section-heading editor-heading">
            <div>
              <p className="eyebrow">高级模式</p>
              <h2>规则设置</h2>
            </div>
            <p>规则变化后会等待 180ms，再分析、生成并独立复核。</p>
          </div>
          <LengthSection rules={rules} onChange={onRulesChange} />
          <CharacterClassesSection rules={rules} onChange={onRulesChange} />
          <CharacterSetSection rules={rules} onChange={onRulesChange} />
          <PositionSection rules={rules} onChange={onRulesChange} />
          <RepetitionSection rules={rules} onChange={onRulesChange} />
          <ForbiddenContentSection rules={rules} onChange={onRulesChange} />
        </div>

        <aside className="rule-sidebar" aria-label="规则分析">
          <RuleSummary lines={summary} />
          <RuleDiagnostics diagnostics={diagnostics} />
        </aside>
      </div>

      <ComplianceReport items={complianceItems} isCurrent={resultIsCurrent} />
    </section>
  );
}
