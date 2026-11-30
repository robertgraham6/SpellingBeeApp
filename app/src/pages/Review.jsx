import { useState, useMemo, memo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { wasEverMissed } from '../lib/normalize.js';
import {
  getStoredReviewFilters,
  setStoredReviewFilters,
  extractBundles,
  applyWordFilters
} from '../lib/filters.js';
import WordDetailModal from '../components/WordDetailModal.jsx';
import Layout from '../components/Layout.jsx';
import PracticeFilterBar from '../components/PracticeFilterBar.jsx';
import PracticeFilterModal from '../components/PracticeFilterModal.jsx';


/* ── Memoized word card ───────────────────────────────────────────
   Only re-renders when THIS word's status, rating, or missed flag
   changes — not on every filter/sort of the full list.            */
const WordCard = memo(function WordCard({ w, status, rating, missed, onClick }) {
  return (
    <div
      key={w.wordId}
      className={`word-card ${status || 'untested'}`}
      onClick={onClick}
    >
      <div>{w.word}</div>
      <div className="word-card-badges">
        {rating > 0 && <span className="badge badge-star">{rating}★</span>}
        {missed && status !== 'incorrect' && (
          <span className="badge badge-prior" style={{ fontSize:'0.7rem' }}>⚠ prior</span>
        )}
      </div>
    </div>
  );
}, (prev, next) =>
  prev.status === next.status &&
  prev.rating === next.rating &&
  prev.missed === next.missed &&
  prev.w.wordId === next.w.wordId
);

export default function Review() {
  const { wordList, history, initialHistory, ratings, activeChild, childList, selectChild, childLoading } = useApp();
  const navigate = useNavigate();

  const initialSaved = useMemo(() => getStoredReviewFilters(activeChild?.id), [activeChild?.id]);

  const [statusFilters, setStatusFilters] = useState(() => {
    if (Array.isArray(initialSaved?.statusFilters)) return initialSaved.statusFilters;
    const s = initialSaved?.statusFilter;
    return (s && s !== 'all') ? [s] : [];
  });
  const [bundleFilters, setBundleFilters] = useState(() => {
    if (Array.isArray(initialSaved?.bundleFilters)) return initialSaved.bundleFilters.map(String);
    const b = initialSaved?.bundleFilter;
    return (b && b !== 'all') ? [String(b)] : [];
  });
  const [ratingFilters, setRatingFilters] = useState(() => {
    if (Array.isArray(initialSaved?.ratingFilters)) return initialSaved.ratingFilters.map(Number);
    const r = Number(initialSaved?.ratingFilter);
    return r > 0 ? [r] : [];
  });
  const [sortType,     setSortType]     = useState(() => (initialSaved?.sortType === 'random' ? 'random' : 'alpha'));
  // Stable random order captured on shuffle click — not recalculated on every filter change
  const [randomOrder,  setRandomOrder]  = useState(() => Array.isArray(initialSaved?.randomOrder) ? initialSaved.randomOrder : null);
  const [detailIdx,    setDetailIdx]    = useState(null);
  const [modalWords,   setModalWords]   = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);

  const isAllStatus = statusFilters.length === 0 || statusFilters.length === 3;
  const activeFiltersCount = (!isAllStatus && statusFilters.length > 0 ? 1 : 0) +
                             (bundleFilters.length > 0 ? 1 : 0) +
                             (ratingFilters.length > 0 ? 1 : 0) +
                             (sortType === 'random' ? 1 : 0);

  // Sync state if active child changes while Review is mounted
  const currentChildIdRef = useRef(activeChild?.id);
  useEffect(() => {
    if (activeChild?.id && activeChild.id !== currentChildIdRef.current) {
      currentChildIdRef.current = activeChild.id;
      const saved = getStoredReviewFilters(activeChild.id);
      if (saved) {
        setStatusFilters(Array.isArray(saved.statusFilters) ? saved.statusFilters : (saved.statusFilter && saved.statusFilter !== 'all' ? [saved.statusFilter] : []));
        setBundleFilters(Array.isArray(saved.bundleFilters) ? saved.bundleFilters.map(String) : (saved.bundleFilter && saved.bundleFilter !== 'all' ? [String(saved.bundleFilter)] : []));
        setRatingFilters(Array.isArray(saved.ratingFilters) ? saved.ratingFilters.map(Number) : (Number(saved.ratingFilter) > 0 ? [Number(saved.ratingFilter)] : []));
        setSortType(saved.sortType === 'random' ? 'random' : 'alpha');
        setRandomOrder(Array.isArray(saved.randomOrder) ? saved.randomOrder : null);
      } else {
        setStatusFilters([]);
        setBundleFilters([]);
        setRatingFilters([]);
        setSortType('alpha');
        setRandomOrder(null);
      }
    }
  }, [activeChild?.id]);

  // Persist current filters whenever they change
  useEffect(() => {
    if (!activeChild?.id) return;
    setStoredReviewFilters(activeChild.id, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
  }, [activeChild?.id, statusFilters, bundleFilters, ratingFilters, sortType, randomOrder]);

  const bundles = useMemo(() => extractBundles(wordList), [wordList]);

  const missedWordIds = useMemo(() => {
    const set = new Set();
    wordList.forEach(w => {
      if (wasEverMissed(w, initialHistory)) set.add(w.wordId);
    });
    return set;
  }, [initialHistory, wordList]);

  const filtered = useMemo(() => {
    return applyWordFilters(wordList, history, ratings, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
  }, [wordList, history, ratings, statusFilters, bundleFilters, ratingFilters, sortType, randomOrder]);

  function handleShuffle() {
    // Capture a new random order and switch to random sort
    const shuffled = [...wordList].map(w => w.wordId).sort(() => Math.random() - 0.5);
    setRandomOrder(shuffled);
    setSortType('random');
  }

  function applyNewFilters({
    statusFilters: newStatus = statusFilters,
    bundleFilters: newBundles = bundleFilters,
    ratingFilters: newRatings = ratingFilters,
    sortType: newSort = sortType,
    randomOrder: newRandom = randomOrder
  }) {
    setStatusFilters(newStatus);
    setBundleFilters(newBundles);
    setRatingFilters(newRatings);
    setSortType(newSort);
    setRandomOrder(newRandom);
  }

  function handleQuickFilter(target) {
    if (target === 'all') {
      applyNewFilters({
        statusFilters: [],
        bundleFilters: [],
        ratingFilters: [],
        sortType: 'alpha',
        randomOrder: null
      });
    } else if (target === 'incorrect') {
      applyNewFilters({
        statusFilters: ['incorrect'],
        bundleFilters: [],
        ratingFilters: []
      });
    } else if (target === 'untested') {
      applyNewFilters({
        statusFilters: ['untested'],
        bundleFilters: [],
        ratingFilters: []
      });
    } else if (target === 'correct') {
      applyNewFilters({
        statusFilters: ['correct'],
        bundleFilters: [],
        ratingFilters: []
      });
    }
  }

  function handleRemoveStatus(st) {
    const updated = statusFilters.filter(s => s !== st);
    applyNewFilters({ statusFilters: updated });
  }

  function handleRemoveBundle(b) {
    const updated = bundleFilters.filter(item => String(item) !== String(b));
    applyNewFilters({ bundleFilters: updated });
  }

  function handleRemoveRating(r) {
    const updated = ratingFilters.filter(item => Number(item) !== Number(r));
    applyNewFilters({ ratingFilters: updated });
  }

  function handleRemoveShuffle() {
    applyNewFilters({ sortType: 'alpha', randomOrder: null });
  }

  function handleResetAllFilters() {
    applyNewFilters({
      statusFilters: [],
      bundleFilters: [],
      ratingFilters: [],
      sortType: 'alpha',
      randomOrder: null
    });
  }

  // If a bundle was deleted or list changed, fallback gracefully
  useEffect(() => {
    if (bundleFilters.length > 0 && bundles.length > 0) {
      const valid = bundleFilters.filter(b => bundles.includes(b));
      if (valid.length !== bundleFilters.length) {
        setBundleFilters(valid);
      }
    }
  }, [bundles, bundleFilters]);

  function saveCurrentFilters() {
    if (!activeChild?.id) return;
    setStoredReviewFilters(activeChild.id, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
  }

  function handlePracticeFromWord(index) {
    saveCurrentFilters();
    const list = modalWords || filtered;
    const targetWord = list[index];
    sessionStorage.setItem('practiceFilter', JSON.stringify({
      wordIds: list.map(w => w.wordId),
      startWordId: targetWord?.wordId,
      startIndex: index,
      mode: 'spelling',
      filters: { statusFilters, bundleFilters, ratingFilters, sortType, randomOrder }
    }));
    navigate('/practice');
  }

  const totals = useMemo(() => {
    const correct   = wordList.filter(w => history[w.wordId] === 'correct').length;
    const incorrect = wordList.filter(w => history[w.wordId] === 'incorrect').length;
    return { correct, incorrect, untested: wordList.length - correct - incorrect };
  }, [wordList, history]);

  if (childLoading) {
    return (
      <Layout>
        <div className="loading-screen" style={{ minHeight: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
          <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Loading words…</p>
        </div>
      </Layout>
    );
  }

  if (!activeChild) {
    if (childList.length > 0) {
      return (
        <Layout>
          <div style={{ maxWidth: 480, margin: '0 auto' }}>
            <h1 style={{ textAlign: 'center', marginBottom: 8 }}>Who's reviewing?</h1>
            <p style={{ textAlign: 'center', marginBottom: 32, color: 'var(--text-muted)' }}>
              Select a child to review words.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {childList.map(child => (
                <div
                  key={child.id}
                  className="card card-clickable"
                  onClick={() => selectChild(child)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 16, padding: '18px 22px',
                    border: '1px solid var(--border)',
                    opacity: childLoading ? 0.6 : 1, pointerEvents: childLoading ? 'none' : 'auto'
                  }}
                >
                  <div style={{ fontSize: '2.4rem', flexShrink: 0 }}>{child.avatar}</div>
                  <div>
                    <h3 style={{ marginBottom: 2 }}>{child.name}</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {child.access_type === 'email' ? child.email : 'Local account'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Layout>
      );
    }

    return <Layout><div className="empty-state"><div className="icon">👧</div>
      <h3>No child selected</h3><p>Add a child profile from Home to get started.</p></div></Layout>;
  }

  return (
    <Layout>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center', marginBottom:16 }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setShowFilterModal(true)}
          style={{ display:'flex', alignItems:'center', gap:5, fontWeight:600 }}
          title="Change how words are filtered"
        >
          <span>⚙️</span>
          <span>Filter Words</span>
          {activeFiltersCount > 0 && (
            <span style={{
              background: 'var(--primary)',
              color: '#ffffff',
              borderRadius: '50%',
              width: 17,
              height: 17,
              fontSize: '0.68rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: 2
            }}>
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Stats bar */}
      <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
        {[
          { label:'Correct',   count:totals.correct,   color:'var(--secondary)' },
          { label:'Incorrect', count:totals.incorrect, color:'var(--danger)' },
          { label:'Untested',  count:totals.untested,  color:'var(--text-muted)' }
        ].map(s => (
          <div key={s.label} className="card" style={{ flex:'1 1 120px', padding:'14px 16px', textAlign:'center' }}>
            <div style={{ fontSize:'1.5rem', fontWeight:700, color:s.color }}>{s.count}</div>
            <div style={{ fontSize:'0.82rem', color:'var(--text-muted)', fontWeight:600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Inline One-Click Filter Bar */}
      <PracticeFilterBar
        label="Reviewing:"
        wordList={wordList}
        history={history}
        ratings={ratings}
        statusFilters={statusFilters}
        bundleFilters={bundleFilters}
        ratingFilters={ratingFilters}
        sortType={sortType}
        onQuickFilter={handleQuickFilter}
        onOpenModal={() => setShowFilterModal(true)}
        onRemoveStatus={handleRemoveStatus}
        onRemoveBundle={handleRemoveBundle}
        onRemoveRating={handleRemoveRating}
        onRemoveShuffle={handleRemoveShuffle}
        onResetAll={handleResetAllFilters}
      />

      {/* Word grid or Empty State */}
      {filtered.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', margin: '20px 0' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 10 }}>🔍</div>
          <h3 style={{ marginBottom: 6 }}>No words match your filters</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 18 }}>
            {statusFilters.includes('incorrect') && !statusFilters.includes('correct') && !statusFilters.includes('untested')
              ? 'There are no missed words in this list! Great job!'
              : 'Try clearing your filters or select a different preset.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn btn-primary btn-sm" onClick={() => handleQuickFilter('all')}>
              Show All Words
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => setShowFilterModal(true)}>
              Adjust Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="word-grid">
          {filtered.map((w, i) => (
            <WordCard
              key={w.wordId}
              w={w}
              status={history[w.wordId]}
              rating={ratings[w.wordId] || 0}
              missed={missedWordIds.has(w.wordId)}
              onClick={() => {
                setModalWords([...filtered]);
                setDetailIdx(i);
              }}
            />
          ))}
        </div>
      )}

      {detailIdx !== null && (modalWords || filtered)[detailIdx] && (
        <WordDetailModal
          word={(modalWords || filtered)[detailIdx]}
          position={{ current: detailIdx + 1, total: (modalWords || filtered).length }}
          onClose={() => { setDetailIdx(null); setModalWords(null); }}
          onPrev={detailIdx > 0 ? () => setDetailIdx(i => i - 1) : null}
          onNext={detailIdx < (modalWords || filtered).length - 1 ? () => setDetailIdx(i => i + 1) : null}
          onPractice={() => handlePracticeFromWord(detailIdx)}
        />
      )}

      {/* Filter Modal */}
      <PracticeFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        wordList={wordList}
        history={history}
        ratings={ratings}
        bundles={bundles}
        currentFilters={{
          statusFilters,
          bundleFilters,
          ratingFilters,
          sortType,
          randomOrder
        }}
        onApply={applyNewFilters}
        onReset={handleResetAllFilters}
        title="⚙️ Filter Review Words"
        subtitle={`Choose which words to display in review for ${activeChild.name}.`}
        applyLabel="Apply Filters"
        listSizeLabel="Filtered Words:"
      />
    </Layout>
  );
}
