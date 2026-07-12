import type { AppearancePreference } from "../hooks/useAppearance";

interface AppearanceMenuProps {
  value: AppearancePreference;
  onChange: (value: AppearancePreference) => void;
}

export function AppearanceMenu({ value, onChange }: AppearanceMenuProps) {
  return (
    <label className="appearance-menu">
      <span className="sr-only">外观</span>
      <select
        aria-label="外观"
        value={value}
        onChange={(event) => onChange(event.target.value as AppearancePreference)}
      >
        <option value="auto">外观：自动</option>
        <option value="light">外观：浅色</option>
        <option value="dark">外观：深色</option>
      </select>
    </label>
  );
}
