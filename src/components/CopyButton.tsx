import type { CopyStatus } from "../app/actions";

interface CopyButtonProps {
  disabled: boolean;
  status: CopyStatus;
  onClick: () => void;
}

export function CopyButton({ disabled, status, onClick }: CopyButtonProps) {
  const label = status === "copied" ? "已复制" : status === "failed" ? "复制失败" : "复制密码";
  return (
    <button
      className="button button-primary copy-button"
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
