import type { AppearancePreference } from "../hooks/useAppearance";
import { AppearanceMenu } from "./AppearanceMenu";

interface AppHeaderProps {
  appearance: AppearancePreference;
  onAppearanceChange: (value: AppearancePreference) => void;
}

export function AppHeader({ appearance, onAppearanceChange }: AppHeaderProps) {
  return (
    <header className="site-header">
      <h1 className="brand">密码生成器</h1>
      <div className="header-actions">
        <span className="settings-label">设置</span>
        <AppearanceMenu value={appearance} onChange={onAppearanceChange} />
      </div>
    </header>
  );
}
