import clsx from "clsx";

interface ProgressBarProps {
  value: number;
  max?: number;
  /** Accessible name, e.g. "Month 1 milestone". Required: a bar without a name is meaningless to screen readers. */
  label: string;
  /** Show the label and percentage above the bar. */
  showValue?: boolean;
  className?: string;
}

export function progressPercent(value: number, max = 100): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.round(Math.min(Math.max(value / max, 0), 1) * 100);
}

export function ProgressBar({ value, max = 100, label, showValue = false, className }: ProgressBarProps) {
  const percent = progressPercent(value, max);
  return (
    <div className={className}>
      {showValue ? (
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-primary">{label}</span>
          <span className="font-mono text-secondary">{percent}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%`}
        className="h-2 w-full overflow-hidden rounded-full bg-subtle"
      >
        <div className={clsx("h-full rounded-full bg-accent")} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
