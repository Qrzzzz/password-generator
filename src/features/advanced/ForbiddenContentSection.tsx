import { useState } from "react";
import type { PasswordRules } from "../../core/types";

interface ForbiddenContentSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
}

function parseForbiddenDraft(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((fragment) => fragment.trim())
    .filter((fragment) => fragment.length > 0);
}

export function ForbiddenContentSection({ rules, onChange }: ForbiddenContentSectionProps) {
  const [draft, setDraft] = useState(() => rules.forbiddenSubstrings.join("\n"));

  return (
    <fieldset id="forbidden-content-section" className="rule-section">
      <legend>
        <span className="section-number">06</span>
        禁止片段
      </legend>
      <p className="field-help">
        每行一个，例如用户名、邮箱前缀或网站名称。此处内容只留在当前内存，刷新后清除，也不会进入预设。
      </p>

      <label className="text-field" htmlFor="forbidden-substrings">
        <span>
          <strong>密码不得包含</strong>
          <small>{rules.forbiddenSubstrings.length} 个临时片段</small>
        </span>
        <textarea
          id="forbidden-substrings"
          rows={4}
          value={draft}
          autoComplete="off"
          spellCheck={false}
          placeholder={"用户名\n邮箱前缀\n网站名称"}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setDraft(value);
            onChange({
              ...rules,
              forbiddenSubstrings: parseForbiddenDraft(value),
            });
          }}
        />
      </label>

      <div className="segmented-options" role="radiogroup" aria-label="禁止片段大小写规则">
        <label>
          <input
            type="radio"
            name="forbidden-case"
            checked={rules.forbiddenSubstringCaseSensitive}
            onChange={() => onChange({ ...rules, forbiddenSubstringCaseSensitive: true })}
          />
          区分大小写
        </label>
        <label>
          <input
            type="radio"
            name="forbidden-case"
            checked={!rules.forbiddenSubstringCaseSensitive}
            onChange={() => onChange({ ...rules, forbiddenSubstringCaseSensitive: false })}
          />
          不区分大小写
        </label>
      </div>

      <p className="privacy-note">
        <strong>临时隐私字段：</strong>禁止片段不会保存到 localStorage、URL、日志或自定义预设。
      </p>
    </fieldset>
  );
}
