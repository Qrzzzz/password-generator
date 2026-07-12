export interface ComplianceItem {
  id: string;
  label: string;
  passed: boolean;
  detail?: string;
}

interface ComplianceReportProps {
  items: ComplianceItem[];
  isCurrent: boolean;
}

export function ComplianceReport({ items, isCurrent }: ComplianceReportProps) {
  const passed = items.filter((item) => item.passed).length;

  return (
    <section className="compliance-report" aria-labelledby="compliance-title">
      <div className="section-heading compact-heading">
        <div>
          <p className="eyebrow">独立复核</p>
          <h2 id="compliance-title">合规性报告</h2>
        </div>
        <p>{isCurrent ? `${passed} / ${items.length} 通过` : "等待有效结果"}</p>
      </div>

      {isCurrent && items.length > 0 ? (
        <ul className="compliance-list">
          {items.map((item) => (
            <li className={item.passed ? "is-passed" : "is-failed"} key={item.id}>
              <span className="compliance-mark" aria-hidden="true">
                {item.passed ? "✓" : "×"}
              </span>
              <span>
                <strong>{item.label}</strong>
                {item.detail ? <small>{item.detail}</small> : null}
              </span>
              <span className="compliance-state">{item.passed ? "通过" : "未通过"}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state report-empty">
          只有通过分析器并完成生成的结果，才会进入独立验证器复核。
        </p>
      )}
    </section>
  );
}
