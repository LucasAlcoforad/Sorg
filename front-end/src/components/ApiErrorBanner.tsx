"use client";

export function ApiErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] px-4 py-3 text-xs text-[var(--fin-negative)]"
    >
      <span className="font-medium">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-[6px] border border-[var(--fin-negative)]/50 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--fin-negative)]"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
