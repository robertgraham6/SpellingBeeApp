import { useMemo } from 'react';
import { BUNDLE_LABEL } from '../lib/filters.js';

export default function PracticeFilterBar({
  label = 'Practicing:',
  wordList = [],
  history = {},
  ratings = {},
  statusFilters = [],
  bundleFilters = [],
  ratingFilters = [],
  sortType = 'alpha',
  onQuickFilter,
  onOpenModal,
  onRemoveStatus,
  onRemoveBundle,
  onRemoveRating,
  onRemoveShuffle,
  onResetAll
}) {
  // Counts in whole wordList
  const counts = useMemo(() => {
    const total = wordList.length;
    const correct = wordList.filter(w => history[w.wordId] === 'correct').length;
    const incorrect = wordList.filter(w => history[w.wordId] === 'incorrect').length;
    const untested = Math.max(0, total - correct - incorrect);
    return { total, correct, incorrect, untested };
  }, [wordList, history]);

  const isAll = (statusFilters.length === 0 || statusFilters.length === 3) &&
                bundleFilters.length === 0 &&
                ratingFilters.length === 0 &&
                sortType !== 'random';

  const isOnlyMissed = statusFilters.length === 1 && statusFilters.includes('incorrect') &&
                       bundleFilters.length === 0 && ratingFilters.length === 0;

  const isOnlyUntested = statusFilters.length === 1 && statusFilters.includes('untested') &&
                         bundleFilters.length === 0 && ratingFilters.length === 0;

  const isOnlyMastered = statusFilters.length === 1 && statusFilters.includes('correct') &&
                         bundleFilters.length === 0 && ratingFilters.length === 0;

  // Active advanced filters count
  const advancedCount = (bundleFilters.length > 0 ? 1 : 0) +
                        (ratingFilters.length > 0 ? 1 : 0) +
                        (sortType === 'random' ? 1 : 0) +
                        (!isAll && !isOnlyMissed && !isOnlyUntested && !isOnlyMastered ? 1 : 0);

  const hasAnyCustomFilters = !isAll;

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      padding: '10px 14px',
      marginBottom: 16,
      boxShadow: 'var(--shadow-sm)'
    }}>
      {/* Top row: Label & Presets */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {label}
          </span>
        </div>

        {/* Quick Presets Segmented Group */}
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`filter-btn ${isAll ? 'active' : ''}`}
            onClick={() => onQuickFilter('all')}
            style={{ fontSize: '0.78rem', padding: '4px 10px', borderRadius: 6 }}
            title="Show all words"
          >
            All
          </button>

          <button
            type="button"
            className={`filter-btn ${isOnlyMissed ? 'active' : ''}`}
            onClick={() => onQuickFilter('incorrect')}
            style={{
              fontSize: '0.78rem', padding: '4px 10px', borderRadius: 6,
              border: isOnlyMissed ? '1px solid var(--danger)' : '1px solid var(--border)',
              background: isOnlyMissed ? 'var(--danger)' : 'var(--surface)',
              color: isOnlyMissed ? '#ffffff' : (counts.incorrect > 0 ? 'var(--danger)' : 'var(--text-muted)')
            }}
            title="Show missed/incorrect words"
          >
            ✘ Missed
          </button>

          <button
            type="button"
            className={`filter-btn ${isOnlyUntested ? 'active' : ''}`}
            onClick={() => onQuickFilter('untested')}
            style={{
              fontSize: '0.78rem', padding: '4px 10px', borderRadius: 6,
              border: isOnlyUntested ? '1px solid var(--text)' : '1px solid var(--border)',
              background: isOnlyUntested ? 'var(--text)' : 'var(--surface)',
              color: isOnlyUntested ? '#ffffff' : 'var(--text-muted)'
            }}
            title="Show words not tested yet"
          >
            ⏳ Untested
          </button>

          <button
            type="button"
            className={`filter-btn ${isOnlyMastered ? 'active' : ''}`}
            onClick={() => onQuickFilter('correct')}
            style={{
              fontSize: '0.78rem', padding: '4px 10px', borderRadius: 6,
              border: isOnlyMastered ? '1px solid var(--secondary)' : '1px solid var(--border)',
              background: isOnlyMastered ? 'var(--secondary)' : 'var(--surface)',
              color: isOnlyMastered ? '#ffffff' : (counts.correct > 0 ? 'var(--secondary)' : 'var(--text-muted)')
            }}
            title="Practice correct words"
          >
            ✔ Correct
          </button>

          {/* More Filters Modal Trigger */}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onOpenModal}
            style={{
              fontSize: '0.78rem',
              padding: '4px 9px',
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              borderColor: advancedCount > 0 ? 'var(--primary)' : 'var(--border)',
              color: advancedCount > 0 ? 'var(--primary)' : 'var(--text)'
            }}
            title="Open advanced filter options (bees, ratings, shuffle)"
          >
            <span>⚙️</span>
            <span>Filters</span>
            {advancedCount > 0 && (
              <span style={{
                background: 'var(--primary)',
                color: '#ffffff',
                borderRadius: '50%',
                width: 16,
                height: 16,
                fontSize: '0.65rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginLeft: 2
              }}>
                {advancedCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Second Row: Specific active filter pills (if customized beyond standard presets) */}
      {hasAnyCustomFilters && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 6,
          marginTop: 8,
          paddingTop: 8,
          borderTop: '1px dashed var(--border)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Active filters:
            </span>

            {/* Status tags if multiple selected */}
            {!isAll && !isOnlyMissed && !isOnlyUntested && !isOnlyMastered && statusFilters.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => onRemoveStatus(s)}
                className="badge"
                style={{
                  fontSize: '0.72rem', textTransform: 'capitalize', cursor: 'pointer',
                  border: '1px solid transparent',
                  background: s === 'correct' ? 'var(--secondary-light)' : s === 'incorrect' ? 'var(--danger-light)' : 'var(--surface-alt)',
                  color: s === 'correct' ? 'var(--secondary)' : s === 'incorrect' ? 'var(--danger)' : 'var(--text)'
                }}
                title={`Remove ${s} filter`}
              >
                {s} ✕
              </button>
            ))}

            {/* Bundles */}
            {bundleFilters.map(b => (
              <button
                key={b}
                type="button"
                onClick={() => onRemoveBundle(b)}
                className="badge"
                style={{
                  fontSize: '0.72rem', cursor: 'pointer',
                  background: 'var(--primary-subtle)', color: 'var(--primary)',
                  border: '1px solid rgba(15, 118, 110, 0.25)'
                }}
                title={`Remove bee ${BUNDLE_LABEL(b)}`}
              >
                {BUNDLE_LABEL(b)} ✕
              </button>
            ))}

            {/* Ratings */}
            {ratingFilters.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => onRemoveRating(r)}
                className="badge badge-star"
                style={{ fontSize: '0.72rem', cursor: 'pointer' }}
                title={`Remove ${r}★ filter`}
              >
                {r}★ ✕
              </button>
            ))}

            {/* Shuffled */}
            {sortType === 'random' && (
              <button
                type="button"
                onClick={onRemoveShuffle}
                className="badge"
                style={{
                  fontSize: '0.72rem', cursor: 'pointer',
                  background: 'var(--surface-alt)', border: '1px solid var(--border)',
                  color: 'var(--text)'
                }}
                title="Reset to difficulty order"
              >
                🔀 Shuffled ✕
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResetAll}
            style={{ fontSize: '0.74rem', padding: '2px 6px', color: 'var(--text-muted)' }}
          >
            Reset to All
          </button>
        </div>
      )}
    </div>
  );
}
