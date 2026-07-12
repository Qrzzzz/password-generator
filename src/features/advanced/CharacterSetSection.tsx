import { normalizeRules, sanitizePrintableAscii } from "../../core";
import type { PasswordRules } from "../../core/types";

interface CharacterSetSectionProps {
  rules: PasswordRules;
  onChange: (rules: PasswordRules) => void;
}

const SYMBOL_OPTIONS = "!@#$%*_-+^&=?.,:;~".split("");

export function CharacterSetSection({ rules, onChange }: CharacterSetSectionProps) {
  const normalized = normalizeRules(rules);
  const updateSymbols = (value: string): void => {
    onChange({
      ...rules,
      symbolCharacters: sanitizePrintableAscii(value, {
        allowSpace: false,
        punctuationOnly: true,
      }),
    });
  };

  const toggleSymbol = (symbol: string): void => {
    updateSymbols(
      rules.symbolCharacters.includes(symbol)
        ? rules.symbolCharacters.replaceAll(symbol, "")
        : `${rules.symbolCharacters}${symbol}`,
    );
  };

  return (
    <fieldset id="character-set-section" className="rule-section">
      <legend>
        <span className="section-number">03</span>
        字符范围
      </legend>
      <p className="field-help">
        v1.0 仅使用可打印 ASCII；输入自动去重，特殊字符白名单不接受空格。
      </p>

      <div className="segmented-options" role="radiogroup" aria-label="字符集模式">
        <label>
          <input
            type="radio"
            name="character-mode"
            checked={rules.characterMode === "classes"}
            onChange={() => onChange({ ...rules, characterMode: "classes" })}
          />
          内置字符类别
        </label>
        <label>
          <input
            type="radio"
            name="character-mode"
            checked={rules.characterMode === "custom"}
            onChange={() => onChange({ ...rules, characterMode: "custom" })}
          />
          完全自定义
        </label>
      </div>

      {rules.characterMode === "classes" ? (
        <div className="field-stack">
          <label className="text-field" htmlFor="symbol-characters">
            <span>
              <strong>特殊字符白名单</strong>
              <small>最终可用 {normalized.symbolCharacters.length} 个字符</small>
            </span>
            <input
              id="symbol-characters"
              className="monospace-input"
              type="text"
              value={rules.symbolCharacters}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => updateSymbols(event.currentTarget.value)}
            />
          </label>
          <div className="character-picker" aria-label="逐字符选择特殊字符">
            {SYMBOL_OPTIONS.map((symbol) => (
              <label key={symbol}>
                <input
                  type="checkbox"
                  checked={rules.symbolCharacters.includes(symbol)}
                  onChange={() => toggleSymbol(symbol)}
                />
                <span>{symbol}</span>
              </label>
            ))}
          </div>
        </div>
      ) : (
        <label className="text-field" htmlFor="custom-characters">
          <span>
            <strong>自定义字符集</strong>
            <small>最终可用 {normalized.customCharacters.length} 个不重复字符</small>
          </span>
          <textarea
            id="custom-characters"
            className="monospace-input"
            rows={4}
            value={rules.customCharacters}
            spellCheck={false}
            autoComplete="off"
            placeholder={"abcdefghijkmnopqrstuvwxyz\nABCDEFGHJKLMNPQRSTUVWXYZ\n23456789\n@_-"}
            onChange={(event) =>
              onChange({
                ...rules,
                customCharacters: sanitizePrintableAscii(event.currentTarget.value),
              })
            }
          />
        </label>
      )}
    </fieldset>
  );
}
