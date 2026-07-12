import type { PasswordRules } from "../../core/types";

interface LengthSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
}

function clampLength(value: number): number {
  return Number.isFinite(value) ? Math.trunc(value) : 0;
}

export function LengthSection({ rules, onChange }: LengthSectionProps) {
  const updateLength = (patch: Partial<PasswordRules["length"]>): void => {
    onChange({ ...rules, length: { ...rules.length, ...patch } });
  };

  return (
    <fieldset id="length-section" className="rule-section">
      <legend>
        <span className="section-number">01</span>
        长度
      </legend>
      <p className="field-help">固定一个长度，或允许在范围内选择。有效范围为 1–256 位。</p>

      <div className="segmented-options" role="radiogroup" aria-label="长度模式">
        <label>
          <input
            type="radio"
            name="length-mode"
            value="fixed"
            checked={rules.length.mode === "fixed"}
            onChange={() => updateLength({ mode: "fixed" })}
          />
          固定长度
        </label>
        <label>
          <input
            type="radio"
            name="length-mode"
            value="range"
            checked={rules.length.mode === "range"}
            onChange={() => updateLength({ mode: "range" })}
          />
          长度范围
        </label>
      </div>

      {rules.length.mode === "fixed" ? (
        <label className="field-row" htmlFor="fixed-length">
          <span>
            <strong>固定为</strong>
            <small>少于 8 位会给出提醒，但仍可生成。</small>
          </span>
          <span className="number-with-unit">
            <input
              id="fixed-length"
              type="number"
              inputMode="numeric"
              min={1}
              max={256}
              value={rules.length.fixed}
              onChange={(event) =>
                updateLength({ fixed: clampLength(event.currentTarget.valueAsNumber) })
              }
            />
            <span aria-hidden="true">位</span>
          </span>
        </label>
      ) : (
        <div className="field-stack">
          <label className="field-row" htmlFor="minimum-length">
            <span>
              <strong>最短长度</strong>
            </span>
            <span className="number-with-unit">
              <input
                id="minimum-length"
                type="number"
                inputMode="numeric"
                min={1}
                max={256}
                value={rules.length.min}
                onChange={(event) =>
                  updateLength({ min: clampLength(event.currentTarget.valueAsNumber) })
                }
              />
              <span aria-hidden="true">位</span>
            </span>
          </label>
          <label className="field-row" htmlFor="maximum-length">
            <span>
              <strong>最长长度</strong>
            </span>
            <span className="number-with-unit">
              <input
                id="maximum-length"
                type="number"
                inputMode="numeric"
                min={1}
                max={256}
                value={rules.length.max}
                onChange={(event) =>
                  updateLength({ max: clampLength(event.currentTarget.valueAsNumber) })
                }
              />
              <span aria-hidden="true">位</span>
            </span>
          </label>
          <div className="subfield">
            <span className="subfield-label">范围选择方式</span>
            <div className="radio-stack">
              <label>
                <input
                  type="radio"
                  name="range-strategy"
                  checked={rules.length.rangeStrategy === "maximum"}
                  onChange={() => updateLength({ rangeStrategy: "maximum" })}
                />
                始终使用允许的最长长度
              </label>
              <label>
                <input
                  type="radio"
                  name="range-strategy"
                  checked={rules.length.rangeStrategy === "random"}
                  onChange={() => updateLength({ rangeStrategy: "random" })}
                />
                在范围内安全随机选择长度
              </label>
            </div>
          </div>
        </div>
      )}
    </fieldset>
  );
}
