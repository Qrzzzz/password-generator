import type { ReactNode } from "react";

interface StatusMessageProps {
  tone?: "neutral" | "success" | "warning" | "error";
  children: ReactNode;
}

export function StatusMessage({ tone = "neutral", children }: StatusMessageProps) {
  return (
    <p className={`status-message status-${tone}`} role="status" aria-live="polite">
      {children}
    </p>
  );
}
