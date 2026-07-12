import { useCallback, useEffect, useState } from "react";
import {
  applyAppearance,
  APPEARANCE_STORAGE_KEY,
  readAppearance,
  writeAppearance,
  type AppearancePreference,
} from "../storage/appearance";

export type { AppearancePreference } from "../storage/appearance";

export function useAppearance(): {
  appearance: AppearancePreference;
  setAppearance: (appearance: AppearancePreference) => void;
} {
  const [appearance, setAppearanceState] = useState<AppearancePreference>(readAppearance);

  useEffect(() => {
    const syncStoredAppearance = (event: StorageEvent): void => {
      if (event.key === APPEARANCE_STORAGE_KEY) setAppearanceState(readAppearance());
    };
    window.addEventListener("storage", syncStoredAppearance);
    return () => window.removeEventListener("storage", syncStoredAppearance);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = (): void => applyAppearance(appearance, media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [appearance]);

  const setAppearance = useCallback((next: AppearancePreference): void => {
    setAppearanceState(next);
    try {
      writeAppearance(next);
    } catch {
      // The theme still applies for this visit when storage is unavailable.
    }
  }, []);

  return { appearance, setAppearance };
}
