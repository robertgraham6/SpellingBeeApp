import { useState, useMemo, useEffect } from 'react';
import { BUNDLE_LABEL, applyWordFilters } from '../lib/filters.js';

export default function PracticeFilterModal({
  isOpen,
  onClose,
  wordList = [],
  history = {},
  ratings = {},
  bundles = [],
  currentFilters = {},
  onApply,
  onReset,
  title = '⚙️ Filter Practice Words',
  subtitle = 'Choose which words appear in this practice session.',
  applyLabel = 'Apply & Practice',
  listSizeLabel = 'Filtered Words:'
}) {
  const [tempStatus, setTempStatus]   = useState(currentFilters.statusFilters || []);
  const [tempBundles, setTempBundles] = useState(currentFilters.bundleFilters || []);
  const [tempRatings, setTempRatings] = useState(currentFilters.ratingFilters || []);
  const [tempSort, setTempSort]       = useState(currentFilters.sortType || 'alpha');
  const [tempRandom, setTempRandom]   = useState(currentFilters.randomOrder || null);

  // Sync temp state whenever modal opens or currentFilters change
  useEffect(() => {
    if (isOpen) {
      setTempStatus(currentFilters.statusFilters || []);
      setTempBundles(currentFilters.bundleFilters || []);
      setTempRatings(currentFilters.ratingFilters || []);
      setTempSort(currentFilters.sortType || 'alpha');
      setTempRandom(currentFilters.randomOrder || null);
    }
  }, [isOpen, currentFilters]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Compute live matching words with temp filters
  const matchingWords = useMemo(() => {
    return applyWordFilters(wordList, history, ratings, {
      statusFilters: tempStatus,
      bundleFilters: tempBundles,
      ratingFilters: tempRatings,
      sortType: tempSort,
      randomOrder: tempRandom
    });
  }, [wordList, history, ratings, tempStatus, tempBundles, tempRatings, tempSort, tempRandom]);

  const matchingStats = useMemo(() => {
    const total = matchingWords.length;
    const correct = matchingWords.filter(w => history[w.wordId] === 'correct').length;
    const incorrect = matchingWords.filter(w => history[w.wordId] === 'incorrect').length;
    const untested = Math.max(0, total - correct - incorrect);
    const pctCorrect = total > 0 ? Math.round((correct / total) * 100) : 0;
    const pctIncorrect = total > 0 ? Math.round((incorrect / total) * 100) : 0;
    return { total, correct, incorrect, untested, pctCorrect, pctIncorrect };
  }, [matchingWords, history]);

  if (!isOpen) return null;

  function handleToggleStatus(st) {
    if (st === 'all') {
      setTempStatus([]);
      return;
    }
    const current = new Set(tempStatus);
    if (current.has(st)) current.delete(st);
    else current.add(st);
    setTempStatus(Array.from(current));
  }

  function handleToggleBundle(b) {
    if (b === 'all') {
      setTempBundles([]);
      return;
    }
    const bStr = String(b);
    const current = new Set(tempBundles.map(String));
    if (current.has(bStr)) current.delete(bStr);
    else current.add(bStr);
    setTempBundles(Array.from(current));
  }

  function handleToggleRating(r) {
    if (r === 'all') {
      setTempRatings([]);
      return;
    }
    const num = Number(r);
    const current = new Set(tempRatings.map(Number));
    if (current.has(num)) current.delete(num);
    else current.add(num);
    setTempRatings(Array.from(current));
  }

  function handleShuffle() {
    const shuffled = [...wordList].map(w => w.wordId).sort(() => Math.random() - 0.5);
    setTempRandom(shuffled);
    setTempSort('random');
  }

  function handleApply() {
    onApply({
      statusFilters: tempStatus,
      bundleFilters: tempBundles,
      ratingFilters: tempRatings,
      sortType: tempSort,
      randomOrder: tempRandom
    });
    onClose();
  }

  function handleResetAll() {
    setTempStatus([]);
    setTempBundles([]);
    setTempRatings([]);
    setTempSort('alpha');
    setTempRandom(null);
    onReset();
    onClose();
  }

  const isAllStatus = tempStatus.length === 0 || tempStatus.length === 3;
  const isAllBundles = tempBundles.length === 0;
  const isAllRatings = tempRatings.length === 0;

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 5000 }}>
      <div
        className="modal"
        style={{ maxWidth: 520, padding: '24px 26px', position: 'relative' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header with Title and Always-Visible Close Button */}
        <div style={{
          position: 'sticky',
          top: -24,
          margin: '-24px -26px 18px -26px',
          padding: '16px 26px 14px 26px',
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 40,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
        }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 2px', color: 'var(--text)' }}>
              {title}
            </h2>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close (Esc)"
            style={{
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              borderRadius: '50%',
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              cursor: 'pointer',
              flexShrink: 0,
              marginLeft: 14,
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={e => {
              e.currentTarget.style.color = 'var(--text)';
              e.currentTarget.style.borderColor = 'var(--border-hover)';
              e.currentTarget.style.background = 'var(--surface)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = 'var(--text-muted)';
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.background = 'var(--surface-alt)';
            }}
          >
            ✕
          </button>
        </div>

        {/* Section 1: Word Status */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <label className="field-label" style={{ margin: 0 }}>Word Status</label>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Multi-select</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            <button
              type="button"
              className={`filter-btn ${isAllStatus ? 'active' : ''}`}
              onClick={() => handleToggleStatus('all')}
              style={{ padding: '8px 12px', fontSize: '0.84rem', textAlign: 'center', borderRadius: 8 }}
            >
              All Words
            </button>
            <button
              type="button"
              className={`filter-btn ${tempStatus.includes('incorrect') ? 'active' : ''}`}
              onClick={() => handleToggleStatus('incorrect')}
              style={{
                padding: '8px 12px', fontSize: '0.84rem', textAlign: 'center', borderRadius: 8,
                border: tempStatus.includes('incorrect') ? '1px solid var(--danger)' : '1px solid var(--border)',
                background: tempStatus.includes('incorrect') ? 'var(--danger)' : 'var(--surface)',
                color: tempStatus.includes('incorrect') ? '#ffffff' : 'var(--danger)'
              }}
            >
              {tempStatus.includes('incorrect') ? '✓ ' : ''}✘ Missed
            </button>
            <button
              type="button"
              className={`filter-btn ${tempStatus.includes('untested') ? 'active' : ''}`}
              onClick={() => handleToggleStatus('untested')}
              style={{
                padding: '8px 12px', fontSize: '0.84rem', textAlign: 'center', borderRadius: 8,
                border: tempStatus.includes('untested') ? '1px solid var(--text)' : '1px solid var(--border)',
                background: tempStatus.includes('untested') ? 'var(--text)' : 'var(--surface)',
                color: tempStatus.includes('untested') ? '#ffffff' : 'var(--text)'
              }}
            >
              {tempStatus.includes('untested') ? '✓ ' : ''}⏳ Untested
            </button>
            <button
              type="button"
              className={`filter-btn ${tempStatus.includes('correct') ? 'active' : ''}`}
              onClick={() => handleToggleStatus('correct')}
              style={{
                padding: '8px 12px', fontSize: '0.84rem', textAlign: 'center', borderRadius: 8,
                border: tempStatus.includes('correct') ? '1px solid var(--secondary)' : '1px solid var(--border)',
                background: tempStatus.includes('correct') ? 'var(--secondary)' : 'var(--surface)',
                color: tempStatus.includes('correct') ? '#ffffff' : 'var(--secondary)'
              }}
            >
              {tempStatus.includes('correct') ? '✓ ' : ''}✔ Correct
            </button>
          </div>
        </div>

        {/* Section 2: Bee (if any) */}
        {bundles.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <label className="field-label" style={{ marginBottom: 8 }}>Bee</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`filter-btn ${isAllBundles ? 'active' : ''}`}
                onClick={() => handleToggleBundle('all')}
                style={{ fontSize: '0.8rem', padding: '6px 12px', borderRadius: 8 }}
              >
                All Bees
              </button>
              {bundles.map(b => {
                const isSelected = tempBundles.map(String).includes(String(b));
                return (
                  <button
                    key={b}
                    type="button"
                    className={`filter-btn ${isSelected ? 'active' : ''}`}
                    onClick={() => handleToggleBundle(b)}
                    style={{ fontSize: '0.8rem', padding: '6px 12px', borderRadius: 8 }}
                  >
                    {isSelected ? '✓ ' : ''}{BUNDLE_LABEL(b)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Section 3: Confidence Star Ratings */}
        <div style={{ marginBottom: 18 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>Confidence Rating</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`filter-btn ${isAllRatings ? 'active' : ''}`}
              onClick={() => handleToggleRating('all')}
              style={{ fontSize: '0.8rem', padding: '6px 12px', borderRadius: 8 }}
            >
              Any Rating
            </button>
            {[2, 3, 4, 5].map(r => {
              const isSelected = tempRatings.map(Number).includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  className={`filter-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => handleToggleRating(r)}
                  style={{
                    fontSize: '0.8rem', padding: '6px 12px', borderRadius: 8,
                    color: isSelected ? '#ffffff' : 'var(--warning)',
                    background: isSelected ? 'var(--warning)' : 'var(--surface)',
                    borderColor: isSelected ? 'var(--warning)' : 'var(--border)'
                  }}
                >
                  {isSelected ? '✓ ' : ''}{r}★
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 4: Word Ordering */}
        <div style={{ marginBottom: 20 }}>
          <label className="field-label" style={{ marginBottom: 8 }}>Order</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`filter-btn ${tempSort === 'alpha' ? 'active' : ''}`}
              onClick={() => { setTempSort('alpha'); setTempRandom(null); }}
              style={{ flex: 1, padding: '7px 12px', fontSize: '0.82rem', borderRadius: 8 }}
            >
              Difficulty
            </button>
            <button
              type="button"
              className={`filter-btn ${tempSort === 'random' ? 'active' : ''}`}
              onClick={handleShuffle}
              style={{ flex: 1, padding: '7px 12px', fontSize: '0.82rem', borderRadius: 8 }}
            >
              🔀 Shuffle
            </button>
          </div>
        </div>

        {/* Matching Words Impact Preview */}
        <div style={{
          background: 'var(--surface-alt)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          marginBottom: 20
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text)' }}>
              {listSizeLabel}
            </span>
            <span style={{
              fontSize: '0.9rem',
              fontWeight: 700,
              color: matchingStats.total > 0 ? 'var(--primary)' : 'var(--danger)'
            }}>
              {matchingStats.total} of {wordList.length} word{wordList.length !== 1 ? 's' : ''}
            </span>
          </div>

          {matchingStats.total > 0 ? (
            <>
              <div style={{ display: 'flex', height: 6, borderRadius: 50, overflow: 'hidden', background: 'var(--border)', marginBottom: 6 }}>
                <div style={{ width: `${matchingStats.pctCorrect}%`, background: 'var(--secondary)' }} title={`${matchingStats.correct} Correct`} />
                <div style={{ width: `${matchingStats.pctIncorrect}%`, background: 'var(--danger)' }} title={`${matchingStats.incorrect} Incorrect`} />
              </div>
              <div style={{ display: 'flex', gap: 12, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>✔ {matchingStats.correct} correct</span>
                <span style={{ color: 'var(--danger)', fontWeight: 600 }}>✘ {matchingStats.incorrect} incorrect</span>
                <span>⏳ {matchingStats.untested} untested</span>
              </div>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--danger)' }}>
              No words match these filters. Try deselecting a filter or click Reset below.
            </p>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div style={{
          position: 'sticky',
          bottom: -24,
          margin: '16px -26px -24px -26px',
          padding: '14px 26px 16px 26px',
          background: 'var(--surface)',
          borderTop: '1px solid var(--border)',
          borderRadius: '0 0 var(--radius-lg) var(--radius-lg)',
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          zIndex: 40,
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.03)'
        }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleResetAll}
            style={{ marginRight: 'auto' }}
          >
            Reset All
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onClose}
          >
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleApply}
            disabled={matchingStats.total === 0}
            style={{ fontWeight: 700, minHeight: 36, padding: '7px 18px' }}
          >
            {typeof applyLabel === 'function' ? applyLabel(matchingStats.total) : applyLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
