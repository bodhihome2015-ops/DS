const STATUS_TONES: Record<string, string> = {
  已完成: "success",
  已签约: "success",
  已收款: "success",
  已通过: "success",
  已关闭: "neutral",
  进行中: "info",
  待处理: "warning",
  待审核: "warning",
  待确认: "warning",
  已驳回: "danger",
  已逾期: "danger",
};

export function StatusBadge({ status }: { status?: string }) {
  const label = status || "待处理";
  const tone = STATUS_TONES[label] || "neutral";

  return (
    <span className={`status-badge status-badge--${tone}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
