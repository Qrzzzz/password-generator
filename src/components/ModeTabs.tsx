import { useRef } from "react";
import type { KeyboardEvent } from "react";
import type { GeneratorMode } from "../app/actions";

interface ModeTabsProps {
  value: GeneratorMode;
  onChange: (mode: GeneratorMode) => void;
}

const MODES: { value: GeneratorMode; label: string }[] = [
  { value: "simple", label: "简单模式" },
  { value: "advanced", label: "高级模式" },
];

export function ModeTabs({ value, onChange }: ModeTabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + MODES.length) % MODES.length;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % MODES.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = MODES.length - 1;
    const nextMode = MODES[nextIndex];
    if (!nextMode) return;
    onChange(nextMode.value);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div className="mode-tabs" role="tablist" aria-label="生成模式">
      {MODES.map((mode, index) => (
        <button
          key={mode.value}
          ref={(node) => {
            refs.current[index] = node;
          }}
          id={`${mode.value}-mode-tab`}
          className={value === mode.value ? "is-active" : undefined}
          type="button"
          role="tab"
          aria-selected={value === mode.value}
          aria-controls={`${mode.value}-mode-panel`}
          tabIndex={value === mode.value ? 0 : -1}
          onClick={() => onChange(mode.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
