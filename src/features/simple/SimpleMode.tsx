import type { PasswordRules } from "../../core/types";
import { SIMPLE_PRESETS } from "./simplePresets";

interface SimpleModeProps {
  rules: PasswordRules;
  onSelectPreset: (rules: PasswordRules) => void;
}

function presetIsActive(current: PasswordRules, candidate: PasswordRules): boolean {
  return (
    current.characterMode === candidate.characterMode &&
    current.length.mode === candidate.length.mode &&
    current.length.fixed === candidate.length.fixed &&
    current.minimumDistinctClasses === candidate.minimumDistinctClasses &&
    current.classes.symbols.enabled === candidate.classes.symbols.enabled &&
    current.symbolCharacters === candidate.symbolCharacters &&
    current.excludeAmbiguousCharacters === candidate.excludeAmbiguousCharacters
  );
}

export function SimpleMode({ rules, onSelectPreset }: SimpleModeProps) {
  const facts = [
    `${rules.length.fixed} 位 · 小写字母、大写字母与数字${rules.classes.symbols.enabled ? "、常见符号" : ""}`,
    rules.classes.symbols.enabled
      ? `特殊字符只使用 ${rules.symbolCharacters.split("").join(" ")}`
      : "不使用特殊字符",
    rules.excludeAmbiguousCharacters ? "排除易混淆字符 0 O 1 I l |" : "保留外观相近的字符",
    rules.firstCharacter.type === "letter" ? "首字符必须为字母" : "首字符不限制类别",
  ];

  return (
    <section
      id="simple-mode-panel"
      className="simple-mode"
      role="tabpanel"
      aria-labelledby="simple-mode-tab"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">快速方案</p>
          <h2>选择用途，立即换一条</h2>
        </div>
        <p>每次切换都会重新生成；密码不会保存到浏览器存储。</p>
      </div>

      <div className="quick-presets" aria-label="快速方案">
        {SIMPLE_PRESETS.map((preset) => {
          const active = presetIsActive(rules, preset.rules);
          return (
            <button
              key={preset.id}
              className={active ? "quick-preset is-active" : "quick-preset"}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPreset(structuredClone(preset.rules))}
            >
              <strong>{preset.name}</strong>
              <span>{preset.description}</span>
            </button>
          );
        })}
      </div>

      <div className="simple-facts">
        <h3>当前基本规则</h3>
        <ul>
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
