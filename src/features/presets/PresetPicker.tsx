import { BUILT_IN_PRESETS } from "../../core";
import type { PasswordRules } from "../../core/types";

interface PresetPickerProps {
  onSelect: (rules: PasswordRules) => void;
}

export function PresetPicker({ onSelect }: PresetPickerProps) {
  return (
    <div className="preset-picker">
      <label htmlFor="built-in-preset">
        <strong>从内置预设开始</strong>
      </label>
      <select
        id="built-in-preset"
        defaultValue=""
        onChange={(event) => {
          const preset = BUILT_IN_PRESETS.find((item) => item.id === event.currentTarget.value);
          if (!preset) return;
          onSelect(structuredClone(preset.rules));
          event.currentTarget.value = "";
        }}
      >
        <option value="" disabled>
          选择预设…
        </option>
        {BUILT_IN_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name} — {preset.description}
          </option>
        ))}
      </select>
    </div>
  );
}
