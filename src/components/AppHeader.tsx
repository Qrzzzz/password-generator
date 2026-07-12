import type { AppearancePreference } from "../hooks/useAppearance";
import { AppearanceMenu } from "./AppearanceMenu";

interface AppHeaderProps {
  appearance: AppearancePreference;
  onAppearanceChange: (value: AppearancePreference) => void;
}

export function AppHeader({ appearance, onAppearanceChange }: AppHeaderProps) {
  return (
    <header className="site-header">
      <a className="brand" href="./" aria-label="密码规则生成器首页">
        <span>Qrzzzz</span>
        <span aria-hidden="true">/</span>
        <strong>Password Generator</strong>
      </a>
      <nav className="header-actions" aria-label="站点导航">
        <a href="https://qrzzzz.github.io/tools/">工具索引</a>
        <a href="https://github.com/Qrzzzz/password-generator">源代码</a>
        <AppearanceMenu value={appearance} onChange={onAppearanceChange} />
      </nav>
    </header>
  );
}
