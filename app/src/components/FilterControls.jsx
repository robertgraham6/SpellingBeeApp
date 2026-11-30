import { useState, useRef, useEffect } from 'react';
import { BUNDLE_LABEL } from '../lib/filters.js';

export default function FilterControls({
  statusFilters = [],
  onStatusChange,
  bundleFilters = [],
  onBundleChange,
  ratingFilters = [],
  onRatingChange,
  sortType = 'alpha',
  onSortChange,
  onShuffle,
  bundles = [],
  onReset
}) {
  const [bundleOpen, setBundleOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);

  const bundleRef = useRef(null);
  const ratingRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleOutsideClick(e) {
      if (bundleRef.current && !bundleRef.current.contains(e.target)) {
        setBundleOpen(false);
      }
      if (ratingRef.current && !ratingRef.current.contains(e.target)) {
        setRatingOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Status toggle handler
  function toggleStatus(st) {
    if (st === 'all') {
      onStatusChange([]);
      return;
    }
    const current = new Set(statusFilters);
    if (current.has(st)) {
      current.delete(st);
    } else {
      current.add(st);
    }
    onStatusChange(Array.from(current));
  }

  // Bundle toggle handler
  function toggleBundle(b) {
    if (b === 'all') {
      onBundleChange([]);
      return;
    }
    const bStr = String(b);
    const current = new Set(bundleFilters.map(String));
    if (current.has(bStr)) {
      current.delete(bStr);
    } else {
      current.add(bStr);
    }
    onBundleChange(Array.from(current));
  }

  // Rating toggle handler
  function toggleRating(r) {
    if (r === 'all') {
      onRatingChange([]);
      return;
    }
    const num = Number(r);
    const current = new Set(ratingFilters.map(Number));
    if (current.has(num)) {
      current.delete(num);
    } else {
      current.add(num);
    }
    onRatingChange(Array.from(current));
  }

  const isAllStatus = statusFilters.length === 0 || statusFilters.length === 3;
  const isBundleActive = bundleFilters.length > 0;
  const isRatingActive = ratingFilters.length > 0;
  const hasAnyFilterActive = (!isAllStatus && statusFilters.length > 0) || isBundleActive || isRatingActive || sortType === 'random';

  // Bee button label
  let bundleButtonLabel = 'All Bees';
  if (bundleFilters.length === 1) {
    bundleButtonLabel = BUNDLE_LABEL(bundleFilters[0]);
  } else if (bundleFilters.length > 1) {
    bundleButtonLabel = `${bundleFilters.length} Bees`;
  }

  // Rating button label
  let ratingButtonLabel = 'Any Rating';
  if (ratingFilters.length === 1) {
    ratingButtonLabel = ratingFilters[0] === 0 ? 'Unrated' : `${ratingFilters[0]}★`;
  } else if (ratingFilters.length > 1) {
    ratingButtonLabel = `${ratingFilters.length} Ratings`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        
        {/* Status Multi-Select Pills */}
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-btn ${isAllStatus ? 'active' : ''}`}
            onClick={() => toggleStatus('all')}
            style={{ fontWeight: 600, fontSize: '0.82rem', padding: '5px 11px' }}
          >
            All Statuses
          </button>

          <button
            type="button"
            className={`filter-btn ${statusFilters.includes('untested') ? 'active' : ''}`}
            onClick={() => toggleStatus('untested')}
            style={{
              fontWeight: 600, fontSize: '0.82rem', padding: '5px 11px',
              border: statusFilters.includes('untested') ? '1px solid var(--text)' : '1px solid var(--border)',
              background: statusFilters.includes('untested') ? 'var(--text)' : 'var(--surface)',
              color: statusFilters.includes('untested') ? '#ffffff' : 'var(--text-muted)'
            }}
          >
            {statusFilters.includes('untested') ? '✓ ' : ''}Untested
          </button>

          <button
            type="button"
            className={`filter-btn ${statusFilters.includes('incorrect') ? 'active' : ''}`}
            onClick={() => toggleStatus('incorrect')}
            style={{
              fontWeight: 600, fontSize: '0.82rem', padding: '5px 11px',
              border: statusFilters.includes('incorrect') ? '1px solid var(--danger)' : '1px solid var(--border)',
              background: statusFilters.includes('incorrect') ? 'var(--danger)' : 'var(--surface)',
              color: statusFilters.includes('incorrect') ? '#ffffff' : 'var(--danger)'
            }}
          >
            {statusFilters.includes('incorrect') ? '✓ ' : ''}Incorrect
          </button>

          <button
            type="button"
            className={`filter-btn ${statusFilters.includes('correct') ? 'active' : ''}`}
            onClick={() => toggleStatus('correct')}
            style={{
              fontWeight: 600, fontSize: '0.82rem', padding: '5px 11px',
              border: statusFilters.includes('correct') ? '1px solid var(--secondary)' : '1px solid var(--border)',
              background: statusFilters.includes('correct') ? 'var(--secondary)' : 'var(--surface)',
              color: statusFilters.includes('correct') ? '#ffffff' : 'var(--secondary)'
            }}
          >
            {statusFilters.includes('correct') ? '✓ ' : ''}Correct
          </button>
        </div>

        {/* Bundle Multi-Select Dropdown */}
        {bundles.length > 0 && (
          <div ref={bundleRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => { setBundleOpen(o => !o); setRatingOpen(false); }}
              style={{
                padding: '6px 12px', borderRadius: 20,
                border: isBundleActive ? '1px solid var(--primary)' : '1px solid var(--border)',
                fontFamily: 'var(--font)', fontWeight: 600, fontSize: '0.82rem',
                boxShadow: 'var(--shadow-sm)',
                background: isBundleActive ? 'var(--primary-subtle)' : 'var(--surface)',
                color: isBundleActive ? 'var(--primary)' : 'var(--text-muted)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
              }}
            >
              <span>{bundleButtonLabel}</span>
              <span style={{ fontSize: '0.72rem' }}>{bundleOpen ? '▲' : '▼'}</span>
            </button>

            {bundleOpen && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, marginTop: 6,
                background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)',
                padding: 8, zIndex: 110, minWidth: 190, maxHeight: 250,
                overflowY: 'auto'
              }}>
                <div
                  onClick={() => toggleBundle('all')}
                  style={{
                    padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
                    fontSize: '0.82rem', fontWeight: 600,
                    display: 'flex', alignItems: 'center', gap: 8,
                    background: !isBundleActive ? 'var(--primary-subtle)' : 'transparent',
                    color: !isBundleActive ? 'var(--primary)' : 'var(--text)'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={!isBundleActive}
                    onChange={() => {}}
                    style={{ pointerEvents: 'none', accentColor: 'var(--primary)' }}
                  />
                  <span>All Bees</span>
                </div>
                <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
                {bundles.map(b => {
                  const isChecked = bundleFilters.map(String).includes(String(b));
                  return (
                    <div
                      key={b}
                      onClick={() => toggleBundle(b)}
                      style={{
                        padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
                        fontSize: '0.82rem', fontWeight: 500,
                        display: 'flex', alignItems: 'center', gap: 8,
                        background: isChecked ? 'var(--primary-subtle)' : 'transparent',
                        color: isChecked ? 'var(--primary)' : 'var(--text)'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        style={{ pointerEvents: 'none', accentColor: 'var(--primary)' }}
                      />
                      <span>{BUNDLE_LABEL(b)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Rating Multi-Select Dropdown */}
        <div ref={ratingRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => { setRatingOpen(o => !o); setBundleOpen(false); }}
            style={{
              padding: '6px 12px', borderRadius: 20,
              border: isRatingActive ? '1px solid var(--primary)' : '1px solid var(--border)',
              fontFamily: 'var(--font)', fontWeight: 600, fontSize: '0.82rem',
              boxShadow: 'var(--shadow-sm)',
              background: isRatingActive ? 'var(--primary-subtle)' : 'var(--surface)',
              color: isRatingActive ? 'var(--primary)' : 'var(--text-muted)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
            }}
          >
            <span>{ratingButtonLabel}</span>
            <span style={{ fontSize: '0.72rem' }}>{ratingOpen ? '▲' : '▼'}</span>
          </button>

          {ratingOpen && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, marginTop: 6,
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)',
              padding: 8, zIndex: 110, minWidth: 160
            }}>
              <div
                onClick={() => toggleRating('all')}
                style={{
                  padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
                  fontSize: '0.82rem', fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: !isRatingActive ? 'var(--primary-subtle)' : 'transparent',
                  color: !isRatingActive ? 'var(--primary)' : 'var(--text)'
                }}
              >
                <input
                  type="checkbox"
                  checked={!isRatingActive}
                  onChange={() => {}}
                  style={{ pointerEvents: 'none', accentColor: 'var(--primary)' }}
                />
                <span>Any Rating</span>
              </div>
              <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
              {[2, 3, 4, 5].map(r => {
                const isChecked = ratingFilters.map(Number).includes(r);
                return (
                  <div
                    key={r}
                    onClick={() => toggleRating(r)}
                    style={{
                      padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
                      fontSize: '0.82rem', fontWeight: 500,
                      display: 'flex', alignItems: 'center', gap: 8,
                      background: isChecked ? 'var(--primary-subtle)' : 'transparent',
                      color: isChecked ? 'var(--primary)' : 'var(--text)'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      style={{ pointerEvents: 'none', accentColor: 'var(--primary)' }}
                    />
                    <span>{r} ★</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sort controls */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`filter-btn ${sortType === 'alpha' ? 'active' : ''}`}
            onClick={() => onSortChange('alpha')}
            style={{ fontSize: '0.82rem', padding: '5px 10px' }}
          >
            Difficulty
          </button>
          <button
            type="button"
            className={`filter-btn ${sortType === 'random' ? 'active' : ''}`}
            onClick={onShuffle}
            style={{ fontSize: '0.82rem', padding: '5px 10px' }}
          >
            🔀 Shuffle
          </button>
        </div>
      </div>

      {/* Active Filter Badges and Reset Button */}
      {hasAnyFilterActive && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-subtle)', fontWeight: 600 }}>Active filters:</span>
            {statusFilters.map(s => (
              <span key={s} className="badge" style={{
                fontSize: '0.72rem', textTransform: 'capitalize',
                background: s === 'correct' ? 'var(--secondary-light)' : s === 'incorrect' ? 'var(--danger-light)' : 'var(--surface-alt)',
                color: s === 'correct' ? 'var(--secondary)' : s === 'incorrect' ? 'var(--danger)' : 'var(--text)'
              }}>
                {s} ✕
              </span>
            ))}
            {bundleFilters.map(b => (
              <span key={b} className="badge" style={{ fontSize: '0.72rem', background: 'var(--primary-subtle)', color: 'var(--primary)' }}>
                {BUNDLE_LABEL(b)} ✕
              </span>
            ))}
            {ratingFilters.map(r => (
              <span key={r} className="badge badge-star" style={{ fontSize: '0.72rem' }}>
                {r}★ ✕
              </span>
            ))}
            {sortType === 'random' && (
              <span className="badge" style={{ fontSize: '0.72rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
                🔀 Shuffled
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ fontSize: '0.78rem', padding: '2px 8px', color: 'var(--danger)' }}
            onClick={onReset}
          >
            ✕ Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}
