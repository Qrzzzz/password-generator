import type { PasswordRules, PositionRule } from "../../core/types";

interface PositionSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
}

const FIRST_OPTIONS: { value: PositionRule["type"]; label: string }[] = [
  { value: "any", label: "任意字符" },
  { value: "letter", label: "字母" },
  { value: "lowercase", label: "小写字母" },
  { value: "uppercase", label: "大写字母" },
  { value: "digit", label: "数字" },
  { value: "symbol", label: "特殊字符" },
  { value: "custom", label: "自定义集合" },
];

const LAST_OPTIONS: { value: PositionRule["type"]; label: string }[] = [
  ...FIRST_OPTIONS,
  { value: "not-symbol", label: "不得是特殊字符" },
];

function positionRule(type: PositionRule["type"], current: PositionRule): PositionRule {
  return type === "custom"
    ? { type: "custom", characters: current.type === "custom" ? current.characters : "" }
    : { type };
}

function printableAscii(value: string): string {
  return [
    ...new Set(
      [...value].filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 32 && code <= 126;
      }),
    ),
  ].join("");
}

export function PositionSection({ rules, onChange }: PositionSectionProps) {
  return (
    <fieldset id="position-section" className="rule-section">
      <legend>
        <span className="section-number">04</span>
        排除与首尾位置
      </legend>
      <p className="field-help">排除项会先从所有候选字符中移除，再应用首字符和末字符规则。</p>

      <label className="check-field">
        <input
          id="exclude-ambiguous"
          type="checkbox"
          checked={rules.excludeAmbiguousCharacters}
          onChange={(event) =>
            onChange({ ...rules, excludeAmbiguousCharacters: event.currentTarget.checked })
          }
        />
        <span>
          <strong>排除易混淆字符</strong>
          <small>0 O 1 I l |</small>
        </span>
      </label>

      <label className="text-field" htmlFor="excluded-characters">
        <span>
          <strong>自定义排除字符</strong>
          <small>输入要从所有候选中移除的字符</small>
        </span>
        <input
          id="excluded-characters"
          className="monospace-input"
          type="text"
          value={rules.excludedCharacters}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) =>
            onChange({ ...rules, excludedCharacters: printableAscii(event.currentTarget.value) })
          }
        />
      </label>

      <div className="two-column-fields">
        <div className="field-stack compact-stack">
          <label htmlFor="first-character">
            <strong>第一个字符</strong>
          </label>
          <select
            id="first-character"
            value={rules.firstCharacter.type}
            onChange={(event) =>
              onChange({
                ...rules,
                firstCharacter: positionRule(
                  event.currentTarget.value as PositionRule["type"],
                  rules.firstCharacter,
                ),
              })
            }
          >
            {FIRST_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {rules.firstCharacter.type === "custom" ? (
            <label className="text-field" htmlFor="first-custom-characters">
              <span className="sr-only">首字符自定义集合</span>
              <input
                id="first-custom-characters"
                className="monospace-input"
                type="text"
                placeholder="允许作为首字符的字符"
                value={rules.firstCharacter.characters}
                onChange={(event) =>
                  onChange({
                    ...rules,
                    firstCharacter: {
                      type: "custom",
                      characters: printableAscii(event.currentTarget.value),
                    },
                  })
                }
              />
            </label>
          ) : null}
        </div>

        <div className="field-stack compact-stack">
          <label htmlFor="last-character">
            <strong>最后一个字符</strong>
          </label>
          <select
            id="last-character"
            value={rules.lastCharacter.type}
            onChange={(event) =>
              onChange({
                ...rules,
                lastCharacter: positionRule(
                  event.currentTarget.value as PositionRule["type"],
                  rules.lastCharacter,
                ),
              })
            }
          >
            {LAST_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {rules.lastCharacter.type === "custom" ? (
            <label className="text-field" htmlFor="last-custom-characters">
              <span className="sr-only">末字符自定义集合</span>
              <input
                id="last-custom-characters"
                className="monospace-input"
                type="text"
                placeholder="允许作为末字符的字符"
                value={rules.lastCharacter.characters}
                onChange={(event) =>
                  onChange({
                    ...rules,
                    lastCharacter: {
                      type: "custom",
                      characters: printableAscii(event.currentTarget.value),
                    },
                  })
                }
              />
            </label>
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}
