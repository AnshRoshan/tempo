import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from 'lucide-react';
import { queryLibraryItems } from '../lib/libraryData';
import type { LibraryCategory, PaginatedLibraryResult } from '../lib/libraryData';
import { computeProteinRange } from '../lib/tempoLogic';
import type { TrainingProfile } from '../lib/tempoTypes';
import { EmptyState, ListRowSkeleton, useDebouncedValue } from './UiPrimitives';

const CATEGORIES: Array<{ id: 'all' | LibraryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'movement', label: 'Movement' },
  { id: 'focus', label: 'Focus' },
  { id: 'recovery', label: 'Recovery' },
  { id: 'fuel', label: 'Fuel' },
  { id: 'safety', label: 'Safety' },
];

const CATEGORY_LABEL: Record<LibraryCategory, string> = {
  movement: 'Movement',
  focus: 'Focus',
  recovery: 'Recovery',
  fuel: 'Fuel',
  safety: 'Safety',
};

export const GuideView: React.FC<{ profile: TrainingProfile }> = ({ profile }) => {
  const [searchText, setSearchText] = useState('');
  const debouncedQuery = useDebouncedValue(searchText, 280);
  const [category, setCategory] = useState<'all' | LibraryCategory>('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PaginatedLibraryResult>(() =>
    queryLibraryItems({ category: 'all', page: 1, limit: 6 })
  );

  const proteinRange =
    profile.weight && profile.safety === 'none' ? computeProteinRange(profile.weight) : null;

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, category]);

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_SERVER_API !== 'true') {
      setResult(queryLibraryItems({ q: debouncedQuery, category, page, limit:6 }));
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    setLoading(true);

    const params = new URLSearchParams({
      q: debouncedQuery,
      category,
      page: String(page),
      limit: '6',
    });

    fetch(`/api/library?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Library request failed');
        return res.json() as Promise<PaginatedLibraryResult>;
      })
      .then((data) => {
        setResult(data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Offline-first fallback using bundled dataset
        setResult(queryLibraryItems({ q: debouncedQuery, category, page, limit: 6 }));
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [debouncedQuery, category, page]);

  const clearFilters = () => {
    setSearchText('');
    setCategory('all');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="tempo-view-intro">
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
          Library · Searchable & offline-ready
        </p>
        <h1 className="text-[30px] sm:text-[38px] font-extrabold leading-[1.08] mt-1.5">
          Field guide
        </h1>
        <p className="text-[14px] text-[var(--sub)] mt-1">
          Search movements, focus rituals, recovery habits and nutrition fundamentals.
        </p>
      </div>

      {/* Search & Segmented Category Bar */}
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--sub)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search squat, pomodoro, sleep, water, posture…"
              aria-label="Search field guide"
              className="w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--tint)]/35 pl-10 pr-9 text-[14px] outline-none focus:border-[var(--blue)]"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-lg grid place-items-center text-[var(--sub)] hover:bg-[var(--tint)] absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </label>
          <span className="text-[12.5px] text-[var(--sub)] tabular-nums whitespace-nowrap shrink-0">
            {result.total} {result.total === 1 ? 'guide' : 'guides'}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Filter guide category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-[var(--blue)] text-[var(--accent-ink)]'
                    : 'bg-[var(--tint)]/60 text-[var(--sub)] hover:text-[var(--ink)] hover:bg-[var(--tint)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Results */}
        {loading ? (
          <ListRowSkeleton rows={4} />
        ) : result.items.length === 0 ? (
          <EmptyState
            icon={<Search className="w-6 h-6" />}
            title="No matching guides"
            description="Try a simpler keyword like walk, sleep, focus, or protein, or reset the active category filter."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="tempo-guide-grid">
            {result.items.map((item) => (
              <details key={item.id} data-category={item.category} className="tempo-guide-card group">
                <summary className="cursor-pointer list-none flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2"><span className="tempo-guide-category">{CATEGORY_LABEL[item.category]}</span><span className="text-[12px] text-[var(--sub)]">{item.duration}</span></div>
                    <h2 className="text-[15px] font-bold text-[var(--ink)] group-hover:text-[var(--blue)] transition-colors">{item.title}</h2>
                  </div>
                  <ChevronRight className="w-5 h-5 shrink-0 text-[var(--sub)] group-open:rotate-90 group-open:text-[var(--blue)] transition-transform" aria-hidden="true"/>
                </summary>
                <div className="mt-3 space-y-2 text-[13.5px] text-[var(--sub)] leading-relaxed">
                  <p>{item.summary}</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {item.steps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>
        )}

        {/* Pagination */}
        {result.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-[var(--line)]">
            <button
              type="button"
              disabled={result.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg border border-[var(--line)] text-[12.5px] font-semibold hover:bg-[var(--tint)] disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <span className="text-[12.5px] text-[var(--sub)] tabular-nums">
              Page {result.page} of {result.totalPages}
            </span>
            <button
              type="button"
              disabled={!result.hasMore}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg border border-[var(--line)] text-[12.5px] font-semibold hover:bg-[var(--tint)] disabled:opacity-40 whitespace-nowrap"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Secondary editorial references */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Fuel & personal notes
            </p>
            <h2 className="text-[20px] font-bold mt-1">Food first</h2>
          </div>
          <p className="text-[14px] text-[var(--sub)] leading-relaxed">
            Eat regular meals with everyday protein sources such as dal, chana, tofu, paneer, eggs, curd or fish. No crash diet or supplement purchase is required.
          </p>
          {proteinRange ? (
            <p className="text-[13.5px] text-[var(--sub)] leading-relaxed rounded-xl bg-[var(--tint)] p-3.5 tabular-nums">
              Rough planning range at <strong className="text-[var(--ink)]">{profile.weight} kg</strong>:{' '}
              <strong className="text-[var(--ink)]">{proteinRange.low}–{proteinRange.high} g protein/day</strong>.
            </p>
          ) : (
            <p className="text-[13px] text-[var(--sub)]">
              Add your optional starting weight and complete the safety check in Profile to view a rough daily protein range.
            </p>
          )}
          {profile.customExercises.length > 0 && (
            <div className="pt-3 border-t border-[var(--line)]">
              <p className="text-[12px] font-semibold text-[var(--sub)] mb-2">Your custom exercises</p>
              <ul className="space-y-1.5 text-[13.5px]">
                {profile.customExercises.map((ex) => (
                  <li key={ex.id} className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--ink)] truncate">{ex.name}</span>
                    <span className="text-[12px] text-[var(--sub)] tabular-nums shrink-0">
                      {ex.sets} × {ex.repsRange}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Trusted public references
            </p>
            <h2 className="text-[20px] font-bold mt-1">Source notes</h2>
          </div>
          <p className="text-[14px] text-[var(--sub)] leading-relaxed">
            General adult starter guidance, not medical advice. Links open only when selected.
          </p>
          <ul className="space-y-2 text-[14px]">
            {[
              ['https://www.nhs.uk/live-well/exercise/strength-exercises/', 'NHS · Beginner strength exercises'],
              ['https://www.cdc.gov/physical-activity-basics/adding-adults/', 'CDC · Adding physical activity as an adult'],
              ['https://www.who.int/news-room/fact-sheets/detail/physical-activity', 'WHO · Physical activity'],
              ['https://ods.od.nih.gov/factsheets/ExerciseandAthleticPerformance-Consumer/', 'NIH ODS · Exercise and athletic performance'],
            ].map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--blue)] hover:underline underline-offset-2"
                >
                  <span>{label}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
