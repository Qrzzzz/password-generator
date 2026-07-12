import { useState } from "react";
import type { UserPreset } from "../../storage/presets";

interface PresetManagerProps {
  presets: UserPreset[];
  statusMessage: string;
  onSave: (name: string) => void;
  onSelect: (preset: UserPreset) => void;
  onDelete: (id: string) => void;
}

export function PresetManager({
  presets,
  statusMessage,
  onSave,
  onSelect,
  onDelete,
}: PresetManagerProps) {
  const [name, setName] = useState("");

  const save = (): void => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setName("");
  };

  return (
    <details className="preset-manager">
      <summary>
        自定义预设 <span>{presets.length}</span>
      </summary>
      <div className="preset-manager-body">
        <div className="preset-save-row">
          <label htmlFor="preset-name" className="sr-only">
            预设名称
          </label>
          <input
            id="preset-name"
            type="text"
            value={name}
            maxLength={40}
            autoComplete="off"
            placeholder="例如：公司 VPN"
            onChange={(event) => setName(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                save();
              }
            }}
          />
          <button
            className="button button-secondary"
            type="button"
            disabled={!name.trim()}
            onClick={save}
          >
            保存当前规则
          </button>
        </div>
        <p className="field-help">只保存规则；密码、禁止片段和显示状态不会写入预设。</p>
        {statusMessage ? (
          <p className="preset-status" role="status" aria-live="polite">
            {statusMessage}
          </p>
        ) : null}

        {presets.length > 0 ? (
          <ul className="saved-presets">
            {presets.map((preset) => (
              <li key={preset.id}>
                <button
                  className="saved-preset-name"
                  type="button"
                  onClick={() => onSelect(preset)}
                >
                  {preset.name}
                </button>
                <button
                  className="icon-text-button"
                  type="button"
                  aria-label={`删除预设 ${preset.name}`}
                  onClick={() => onDelete(preset.id)}
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">尚未保存自定义预设。</p>
        )}
      </div>
    </details>
  );
}
