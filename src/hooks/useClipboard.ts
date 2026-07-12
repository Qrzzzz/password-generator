import { useCallback } from "react";

export function useClipboard(): {
  copyText: (value: string) => Promise<boolean>;
} {
  const copyText = useCallback(async (value: string): Promise<boolean> => {
    if (!navigator.clipboard?.writeText) return false;

    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { copyText };
}
