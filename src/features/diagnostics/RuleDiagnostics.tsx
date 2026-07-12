import { useEffect } from "react";
import type { RuleDiagnostic } from "../../core/types";

interface RuleDiagnosticsProps {
  diagnostics: RuleDiagnostic[];
}

const FALLBACK_TARGETS: Record<string, string> = {
  length: "fixed-length",
  fixedLength: "fixed-length",
  minimumLength: "minimum-length",
  maximumLength: "maximum-length",
  classes: "class-lowercase",
  "character-classes": "class-lowercase",
  minimumDistinctClasses: "minimum-distinct-classes",
  symbolCharacters: "symbol-characters",
  customCharacters: "custom-characters",
  excludedCharacters: "excluded-characters",
  firstCharacter: "first-character",
  lastCharacter: "last-character",
  repetition: "repetition-section",
  forbiddenSubstrings: "forbidden-substrings",
};

function findDiagnosticTarget(fieldId: string | null | undefined): HTMLElement | null {
  if (!fieldId) return null;
  const targetId = FALLBACK_TARGETS[fieldId] ?? fieldId;
  const element = document.getElementById(targetId);
  if (!element) return null;
  return element.matches("input, select, textarea, button")
    ? element
    : (element.querySelector<HTMLElement>("input, select, textarea, button") ?? element);
}

function focusDiagnostic(fieldId: string | null | undefined): void {
  const element = findDiagnosticTarget(fieldId);
  if (!element) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  window.setTimeout(() => element.focus({ preventScroll: true }), 180);
}

const LABELS = {
  error: "错误",
  warning: "警告",
  info: "提示",
} as const;

export function RuleDiagnostics({ diagnostics }: RuleDiagnosticsProps) {
  const errors = diagnostics.filter((item) => item.severity === "error");
  const warnings = diagnostics.filter((item) => item.severity === "warning");
  const infos = diagnostics.filter((item) => item.severity === "info");

  useEffect(() => {
    const originals = new Map<HTMLElement, string | null>();
    diagnostics.forEach((diagnostic, index) => {
      const target = findDiagnosticTarget(diagnostic.fieldId);
      if (!target) return;
      const descriptionId = `rule-diagnostic-${index}`;
      if (!originals.has(target)) originals.set(target, target.getAttribute("aria-describedby"));
      const ids = new Set(
        (target.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean),
      );
      ids.add(descriptionId);
      target.setAttribute("aria-describedby", [...ids].join(" "));
      if (diagnostic.severity === "error") target.setAttribute("aria-invalid", "true");
    });

    return () => {
      originals.forEach((description, target) => {
        if (description === null) target.removeAttribute("aria-describedby");
        else target.setAttribute("aria-describedby", description);
        target.removeAttribute("aria-invalid");
      });
    };
  }, [diagnostics]);

  return (
    <section className="side-panel diagnostics-panel" aria-labelledby="diagnostics-title">
      <div className="side-panel-heading">
        <div>
          <p className="eyebrow">实时分析</p>
          <h2 id="diagnostics-title">规则诊断</h2>
        </div>
        <span className={errors.length > 0 ? "count-badge has-errors" : "count-badge"}>
          {errors.length > 0 ? `${errors.length} 个错误` : "可生成"}
        </span>
      </div>

      {diagnostics.length === 0 ? (
        <p className="diagnostics-clear">
          <span aria-hidden="true">✓</span> 未发现冲突或提醒。
        </p>
      ) : (
        <div className="diagnostic-groups" aria-live="polite">
          {([errors, warnings, infos] as RuleDiagnostic[][]).map((group) =>
            group.length > 0 ? (
              <div
                className={`diagnostic-group severity-${group[0]?.severity}`}
                key={group[0]?.severity}
              >
                <h3>{group[0] ? LABELS[group[0].severity] : "诊断"}</h3>
                <ul>
                  {group.map((diagnostic) => {
                    const diagnosticIndex = diagnostics.indexOf(diagnostic);
                    return (
                      <li key={`${diagnostic.code}-${diagnostic.message}`}>
                        <button
                          id={`rule-diagnostic-${diagnosticIndex}`}
                          type="button"
                          onClick={() => focusDiagnostic(diagnostic.fieldId)}
                          disabled={!diagnostic.fieldId}
                        >
                          <strong>{diagnostic.message}</strong>
                          <span>{diagnostic.reason}</span>
                          <small>建议：{diagnostic.suggestion}</small>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null,
          )}
        </div>
      )}
    </section>
  );
}
