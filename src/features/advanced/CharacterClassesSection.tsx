import type { CharacterClassId, PasswordRules } from "../../core/types";

interface CharacterClassesSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
  showEnabledToggles?: boolean;
}

const CLASS_LABELS: Record<CharacterClassId, { name: string; sample: string }> = {
  lowercase: { name: "小写字母", sample: "a–z" },
  uppercase: { name: "大写字母", sample: "A–Z" },
  digits: { name: "数字", sample: "0–9" },
  symbols: { name: "特殊字符", sample: "自定义白名单" },
};

const CLASS_IDS = Object.keys(CLASS_LABELS) as CharacterClassId[];

function parseCount(value: string, fallback: number): number {
  if (value.trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

export function CharacterClassesSection({
  rules,
  onChange,
  showEnabledToggles = true,
}: CharacterClassesSectionProps) {
  const updateClass = (
    id: CharacterClassId,
    patch: Partial<PasswordRules["classes"][CharacterClassId]>,
  ): void => {
    onChange({
      ...rules,
      classes: {
        ...rules.classes,
        [id]: { ...rules.classes[id], ...patch },
      },
    });
  };

  return (
    <fieldset id="character-classes-section" className="rule-section">
      <legend>
        <span className="section-number">02</span>
        字符类别与组合
      </legend>
      <p className="field-help">为每类字符设置允许、最少和最多数量。最少与最多相同即为精确数量。</p>

      <div className="class-table" role="group" aria-label="字符类别数量">
        <div className="class-table-header" aria-hidden="true">
          <span>类别</span>
          <span>最少</span>
          <span>最多</span>
        </div>
        {CLASS_IDS.map((id) => {
          const value = rules.classes[id];
          return (
            <div className="class-row" key={id}>
              {showEnabledToggles ? (
                <label className="class-toggle">
                  <input
                    id={`class-${id}`}
                    type="checkbox"
                    checked={value.enabled}
                    onChange={(event) => updateClass(id, { enabled: event.currentTarget.checked })}
                  />
                  <span>
                    <strong>{CLASS_LABELS[id].name}</strong>
                    <small>{CLASS_LABELS[id].sample}</small>
                  </span>
                </label>
              ) : (
                <div className="class-toggle">
                  <span>
                    <strong>{CLASS_LABELS[id].name}</strong>
                    <small>{CLASS_LABELS[id].sample}</small>
                  </span>
                </div>
              )}
              <label>
                <span className="mobile-field-label">最少</span>
                <input
                  aria-label={`${CLASS_LABELS[id].name}最少数量`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={256}
                  value={value.min}
                  disabled={!value.enabled}
                  onChange={(event) =>
                    updateClass(id, { min: parseCount(event.currentTarget.value, 0) })
                  }
                />
              </label>
              <label>
                <span className="mobile-field-label">最多</span>
                <input
                  aria-label={`${CLASS_LABELS[id].name}最多数量，留空表示不限`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={256}
                  placeholder="不限"
                  value={value.max ?? ""}
                  disabled={!value.enabled}
                  onChange={(event) =>
                    updateClass(id, {
                      max:
                        event.currentTarget.value === ""
                          ? null
                          : parseCount(event.currentTarget.value, value.min),
                    })
                  }
                />
              </label>
            </div>
          );
        })}
      </div>

      <label className="field-row" htmlFor="minimum-distinct-classes">
        <span>
          <strong>至少使用的类别数</strong>
          <small>允许“任选四类中的三类”，无需预先指定是哪三类。</small>
        </span>
        <select
          id="minimum-distinct-classes"
          value={rules.minimumDistinctClasses}
          onChange={(event) =>
            onChange({ ...rules, minimumDistinctClasses: Number(event.currentTarget.value) })
          }
        >
          <option value={1}>至少 1 类</option>
          <option value={2}>至少 2 类</option>
          <option value={3}>至少 3 类</option>
          <option value={4}>必须使用全部 4 类</option>
        </select>
      </label>
    </fieldset>
  );
}
