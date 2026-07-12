export const APPEARANCE_STORAGE_KEY = "vitepress-theme-appearance";

export type AppearancePreference = "auto" | "light" | "dark";
export type ResolvedAppearance = "light" | "dark";

export function isAppearancePreference(value: unknown): value is AppearancePreference {
  return value === "auto" || value === "light" || value === "dark";
}

export function readAppearance(storage?: Pick<Storage, "getItem">): AppearancePreference {
  try {
    const target = storage ?? window.localStorage;
    const value = target.getItem(APPEARANCE_STORAGE_KEY);
    return isAppearancePreference(value) ? value : "auto";
  } catch {
    return "auto";
  }
}

export function writeAppearance(
  preference: AppearancePreference,
  storage?: Pick<Storage, "setItem">,
): void {
  const target = storage ?? window.localStorage;
  target.setItem(APPEARANCE_STORAGE_KEY, preference);
}

export function resolveAppearance(
  preference: AppearancePreference,
  systemPrefersDark: boolean,
): ResolvedAppearance {
  return preference === "auto" ? (systemPrefersDark ? "dark" : "light") : preference;
}

export function applyAppearance(
  preference: AppearancePreference,
  systemPrefersDark: boolean,
): void {
  const resolved = resolveAppearance(preference, systemPrefersDark);
  document.documentElement.dataset.appearance = preference;
  document.documentElement.dataset.theme = resolved;

  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  themeColor?.setAttribute("content", resolved === "dark" ? "#111214" : "#f5f4ef");
}
