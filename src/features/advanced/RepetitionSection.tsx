import type { PasswordRules } from "../../core/types";

interface RepetitionSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
}

type RepetitionMode = "allow" | "no-adjacent" | "limited" | "unique";

function getMode(rules: PasswordRules): RepetitionMode {
  if (rules.repetition.maxOccurrencesPerCharacter === 1) return "unique";
  if (rules.repetition.maxOccurrencesPerCharacter !== null) return "limited";
  if (!rules.repetition.allowAdjacentDuplicates) return "no-adjacent";
  return "allow";
}

export function RepetitionSection({ rules, onChange }: RepetitionSectionProps) {
  const update = (patch: Partial<PasswordRules["repetition"]>): void => {
    onChange({ ...rules, repetition: { ...rules.repetition, ...patch } });
  };

  const setMode = (mode: RepetitionMode): void => {
    if (mode === "allow")
      update({ allowAdjacentDuplicates: true, maxOccurrencesPerCharacter: null });
    if (mode === "no-adjacent")
      update({ allowAdjacentDuplicates: false, maxOccurrencesPerCharacter: null });
    if (mode === "limited")
      update({ allowAdjacentDuplicates: true, maxOccurrencesPerCharacter: 2 });
    if (mode === "unique")
      update({ allowAdjacentDuplicates: false, maxOccurrencesPerCharacter: 1 });
  };

  const mode = getMode(rules);

  return (
    <fieldset id="repetition-section" className="rule-section">
      <legend>
        <span className="section-number">05</span>
        重复与连续规则
      </legend>
      <p className="field-help">
        限制相同字符出现方式，并可阻止 abc、CBA、123、765 这类三位连续序列。
      </p>

      <div className="radio-stack" role="radiogroup" aria-label="重复规则">
        <label>
          <input
            type="radio"
            name="repetition-mode"
            checked={mode === "allow"}
            onChange={() => setMode("allow")}
          />
          允许重复
        </label>
        <label>
          <input
            type="radio"
            name="repetition-mode"
            checked={mode === "no-adjacent"}
            onChange={() => setMode("no-adjacent")}
          />
          相同字符不得相邻
        </label>
        <label>
          <input
            type="radio"
            name="repetition-mode"
            checked={mode === "limited"}
            onChange={() => setMode("limited")}
          />
          每个字符最多出现 N 次
        </label>
        {mode === "limited" ? (
          <label className="inline-number" htmlFor="max-occurrences">
            <span>最多次数</span>
            <input
              id="max-occurrences"
              type="number"
              inputMode="numeric"
              min={2}
              max={256}
              value={rules.repetition.maxOccurrencesPerCharacter ?? 2}
              onChange={(event) =>
                update({
                  maxOccurrencesPerCharacter: Math.min(
                    256,
                    Math.max(2, Math.trunc(event.currentTarget.valueAsNumber || 2)),
                  ),
                })
              }
            />
          </label>
        ) : null}
        <label>
          <input
            type="radio"
            name="repetition-mode"
            checked={mode === "unique"}
            onChange={() => setMode("unique")}
          />
          完全不允许重复
        </label>
      </div>

      <div className="subfield">
        <span className="subfield-label">禁止三位及以上连续序列</span>
        <div className="check-grid">
          <label>
            <input
              type="checkbox"
              checked={rules.repetition.blockAscendingLetters}
              onChange={(event) => update({ blockAscendingLetters: event.currentTarget.checked })}
            />
            递增字母（abc）
          </label>
          <label>
            <input
              type="checkbox"
              checked={rules.repetition.blockDescendingLetters}
              onChange={(event) => update({ blockDescendingLetters: event.currentTarget.checked })}
            />
            递减字母（CBA）
          </label>
          <label>
            <input
              type="checkbox"
              checked={rules.repetition.blockAscendingDigits}
              onChange={(event) => update({ blockAscendingDigits: event.currentTarget.checked })}
            />
            递增数字（123）
          </label>
          <label>
            <input
              type="checkbox"
              checked={rules.repetition.blockDescendingDigits}
              onChange={(event) => update({ blockDescendingDigits: event.currentTarget.checked })}
            />
            递减数字（765）
          </label>
        </div>
      </div>
    </fieldset>
  );
}
