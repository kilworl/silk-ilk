export function ProgressBar({
  value,
  color = 'bg-blue-600',
  label,
}: {
  /** 0–100 */
  value: number;
  color?: string;
  label?: string;
}) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}
