import React, { useEffect, useState } from 'react';

/** Debounces rapidly changing values (e.g., search input) to prevent excess API calls. */
export function useDebouncedValue<T>(value: T, delayMs = 280): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Geometry-matched skeleton placeholder while lazy views or search results load (zero CLS). */
export const ViewSkeleton: React.FC = () => (
  <div className="space-y-5 animate-view-in" aria-busy="true" aria-label="Loading view">
    <div className="space-y-2.5">
      <div className="h-3.5 w-36 rounded-md skeleton-shimmer" />
      <div className="h-9 w-64 rounded-lg skeleton-shimmer" />
      <div className="h-4 w-80 max-w-full rounded-md skeleton-shimmer" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] gap-5">
      <div className="space-y-4">
        <div className="h-44 rounded-2xl border border-[var(--line)] skeleton-shimmer" />
        <div className="h-56 rounded-2xl border border-[var(--line)] skeleton-shimmer" />
      </div>
      <div className="space-y-4">
        <div className="h-60 rounded-2xl border border-[var(--line)] skeleton-shimmer" />
      </div>
    </div>
  </div>
);

/** Matching row skeleton for paginated lists & debounced search results. */
export const ListRowSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="Loading results">
    {Array.from({ length: rows }, (_, i) => (
      <div
        key={i}
        className="h-[78px] rounded-xl border border-[var(--line)] p-4 flex flex-col justify-between skeleton-shimmer"
      >
        <div className="h-4 w-44 rounded bg-[var(--line)]/50" />
        <div className="h-3 w-3/4 rounded bg-[var(--line)]/40" />
      </div>
    ))}
  </div>
);

/** Reusable, restrained empty state following Taste & Hallmark clarity principles. */
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--tint)]/30 px-5 py-8 text-center">
    {icon && <div className="mx-auto mb-2.5 w-fit text-[var(--sub)]">{icon}</div>}
    <p className="text-[14.5px] font-semibold text-[var(--ink)]">{title}</p>
    <p className="text-[13px] text-[var(--sub)] mt-1 max-w-[380px] mx-auto leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center justify-center min-h-[38px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[12.5px] font-semibold hover:opacity-95 transition whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
