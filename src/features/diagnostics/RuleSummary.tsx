interface RuleSummaryProps {
  lines: string[];
}

export function RuleSummary({ lines }: RuleSummaryProps) {
  return (
    <section className="side-panel summary-panel" aria-labelledby="rule-summary-title">
      <p className="eyebrow">当前配置</p>
      <h2 id="rule-summary-title">规则摘要</h2>
      {lines.length > 0 ? (
        <ul>
          {lines.map((line, index) => (
            <li key={`${index}-${line}`}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">修改规则后将在这里生成自然语言摘要。</p>
      )}
    </section>
  );
}
