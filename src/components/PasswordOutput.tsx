import { useRef } from "react";
import type { CopyStatus, GenerationStatus, PasswordVisibility } from "../app/actions";
import { CopyButton } from "./CopyButton";
import { StatusMessage } from "./StatusMessage";

interface PasswordOutputProps {
  password: string | null;
  visibility: PasswordVisibility;
  generationStatus: GenerationStatus;
  copyStatus: CopyStatus;
  usedClasses: string[];
  passedChecks: number;
  totalChecks: number;
  onCopy: () => void;
  onToggleVisibility: () => void;
  onClear: () => void;
}

function resultStatusText(status: GenerationStatus): string {
  if (status === "pending") return "规则正在检查，旧结果暂不可复制。";
  if (status === "invalid") return "当前规则存在冲突，请修正后再生成。";
  if (status === "unsupported") return "当前浏览器不支持所需的安全随机源，因此无法生成密码。";
  if (status === "idle") return "结果已清除。重新生成可获得一条新密码。";
  return "已通过检查";
}

export function PasswordOutput({
  password,
  visibility,
  generationStatus,
  copyStatus,
  usedClasses,
  passedChecks,
  totalChecks,
  onCopy,
  onToggleVisibility,
  onClear,
}: PasswordOutputProps) {
  const outputRef = useRef<HTMLOutputElement>(null);
  const isCurrent = generationStatus === "valid" && password !== null;
  const shouldMask = visibility === "hidden" || !isCurrent;
  const displayValue = password
    ? shouldMask
      ? "•".repeat(password.length)
      : password
    : "尚无结果";

  const selectOutput = (): void => {
    if (!outputRef.current || shouldMask || !password) return;
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(outputRef.current);
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  return (
    <section
      className={`password-output status-${generationStatus}`}
      aria-labelledby="password-result-title"
    >
      <h2 id="password-result-title" className="sr-only">
        当前密码
      </h2>
      <span className="result-label" aria-hidden="true">
        <i /> 已生成密码
      </span>
      <div className="password-primary-row">
        <output
          ref={outputRef}
          className={shouldMask ? "is-masked" : undefined}
          aria-label={shouldMask ? "密码已遮挡" : "当前生成的密码"}
          aria-live="off"
          tabIndex={0}
          onDoubleClick={selectOutput}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              selectOutput();
            }
          }}
          aria-keyshortcuts="Enter"
        >
          {displayValue}
        </output>
        <button
          className="text-button result-visibility"
          type="button"
          onClick={onToggleVisibility}
          disabled={!password}
          aria-pressed={visibility === "shown"}
        >
          {visibility === "shown" ? "隐藏" : "显示"}
        </button>
        <CopyButton disabled={!isCurrent} status={copyStatus} onClick={onCopy} />
        <details className="result-menu">
          <summary aria-label="更多结果操作">···</summary>
          <div className="result-menu-panel">
            <dl>
              <div>
                <dt>随机源</dt>
                <dd>系统级加密安全随机</dd>
              </div>
              <div>
                <dt>规则检查</dt>
                <dd>{totalChecks > 0 ? `${passedChecks} / ${totalChecks} 通过` : "等待生成"}</dd>
              </div>
            </dl>
            <button
              className="button button-quiet"
              type="button"
              onClick={onClear}
              disabled={!password}
            >
              清除结果
            </button>
          </div>
        </details>
      </div>

      <StatusMessage
        tone={
          generationStatus === "invalid" || generationStatus === "unsupported"
            ? "error"
            : generationStatus === "valid"
              ? "success"
              : "neutral"
        }
      >
        {copyStatus === "copied"
          ? "已复制到剪贴板。"
          : copyStatus === "failed"
            ? "无法写入剪贴板。请显示密码，聚焦结果后按 Enter 选择并手动复制。"
            : generationStatus === "valid"
              ? `${password?.length ?? 0} 位 · ${usedClasses.join("、")} · ${resultStatusText(generationStatus)}`
              : resultStatusText(generationStatus)}
      </StatusMessage>
    </section>
  );
}
