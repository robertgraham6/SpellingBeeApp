import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import Layout from '../components/Layout.jsx';
import FilterControls from '../components/FilterControls.jsx';
import { playWordAudio, stopCurrentAudio } from '../lib/audio.js';
import {
  getStoredReviewFilters,
  setStoredReviewFilters,
  extractBundles,
  applyWordFilters
} from '../lib/filters.js';
import { exportToExcel } from '../lib/export.js';
import PracticeFilterModal from '../components/PracticeFilterModal.jsx';
import WordDetailsTable from '../components/WordDetailsTable.jsx';

/* ── Audio helper — reuses one Audio instance per session ─────── */
let _audioTimer = null;

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isOptionalSeparator(ch) {
  return ch === '-' || ch === ' ';
}

function matchesSpelling(candidate, attempt) {
  let ci = 0;
  let ai = 0;
  while (ci < candidate.length && ai < attempt.length) {
    if (candidate[ci] === attempt[ai]) {
      ci++;
      ai++;
    } else if (isOptionalSeparator(candidate[ci])) {
      ci++;
    } else {
      return false;
    }
  }
  while (ci < candidate.length && isOptionalSeparator(candidate[ci])) ci++;
  return ci === candidate.length && ai === attempt.length;
}

function buildLetterDiff(target, attempt, isCorrect) {
  if (isCorrect) {
    return [...attempt].map(ch => ({ letter: ch.toUpperCase(), ok: true }));
  }
  const diff = [];
  let ti = 0;
  let ai = 0;
  while (ai < attempt.length) {
    while (ti < target.length && isOptionalSeparator(target[ti]) && attempt[ai] !== target[ti]) {
      ti++;
    }
    const ok = ti < target.length && attempt[ai] === target[ti];
    diff.push({ letter: attempt[ai].toUpperCase(), ok });
    ti++;
    ai++;
  }
  while (ti < target.length) {
    if (!isOptionalSeparator(target[ti])) {
      diff.push({ letter: '_', ok: false });
    }
    ti++;
  }
  return diff;
}

function playAudio(word, btnRef, immediate = false) {
  if (!word) return;
  if (_audioTimer) { clearTimeout(_audioTimer); _audioTimer = null; }
  stopCurrentAudio();
  if (btnRef?.current) btnRef.current.disabled = true;

  const fire = () => {
    playWordAudio(word, {
      btnRef,
      onStart: () => { if (btnRef?.current) btnRef.current.disabled = true; },
      onEnd:   () => { if (btnRef?.current) btnRef.current.disabled = false; },
      onError: () => { if (btnRef?.current) btnRef.current.disabled = false; },
    });
  };

  if (immediate) { fire(); }
  else { _audioTimer = setTimeout(() => { _audioTimer = null; fire(); }, 1000); }
}

/* ── Progress bar ─────────────────────────────────────────────── */
function ProgressBar({ current, total, streak, stats, headerRight }) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  const streakColor = streak >= 10 ? 'var(--warning)' : streak >= 5 ? '#0e7490' : streak >= 3 ? 'var(--warning-dark)' : 'var(--primary)';
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: 'var(--text)' }}>
            Word <strong style={{ color: 'var(--primary)' }}>{current}</strong> of <strong>{total}</strong>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: 6, fontWeight: 500 }}>(Filtered)</span>
          </span>
          {streak > 1 && <span style={{ color: streakColor }}>🔥 {streak} streak</span>}
        </div>
        {headerRight}
      </div>
      <div className="progress-bar" style={{ marginBottom: stats ? 5 : 0 }}>
        <div className="progress-fill" style={{ width: `${pct}%`, background: streakColor }} />
      </div>
      {stats && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          <span>Filtered words progress:</span>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>✔ {stats.correct}</span>
            <span style={{ color: 'var(--danger)', fontWeight: 600 }}>✘ {stats.incorrect}</span>
            <span>⏳ {stats.untested}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Rating buttons ───────────────────────────────────────────── */
function RatingButtons({ wordId, ratings, onRate }) {
  return (
    <div style={{ display:'flex', gap:5, justifyContent:'center' }}>
      {[2,3,4,5].map(r => (
        <button key={r} onClick={() => onRate(wordId, ratings[wordId] === r ? 0 : r)} style={{
          padding:'4px 10px', borderRadius:7, fontWeight:700, fontSize:'0.8rem',
          border:`2px solid ${ratings[wordId] === r ? 'var(--warning)' : 'var(--border)'}`,
          background: ratings[wordId] === r ? 'var(--warning-light)' : 'transparent',
          color:      ratings[wordId] === r ? 'var(--warning)' : 'var(--text-muted)',
          cursor:'pointer', fontFamily:'var(--font)', transition:'all 0.15s'
        }}>{r}★</button>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   SPELLING BEE MODE
   Keeps letter-diff UI feedback showing correct/incorrect letters.
════════════════════════════════════════════════════════════════ */
function SpellingBee({ word, onResult, ratings, onRate, wordIndex, totalWords, streak, stats, headerRight }) {
  const [input,    setInput]    = useState('');
  const [result,   setResult]   = useState(null); // null | 'correct' | 'incorrect'
  const [feedback, setFeedback] = useState([]);   // [{ letter, ok }] — per-letter diff
  const inputRef   = useRef();
  const playBtnRef = useRef();
  const nextBtnRef = useRef();
  const submittedAtRef = useRef(0);
  const hasAdvancedRef = useRef(false);
  const wordId = word.wordId;

  useEffect(() => {
    setInput(''); setResult(null); setFeedback([]);
    submittedAtRef.current = 0;
    hasAdvancedRef.current = false;
    setTimeout(() => {
      playAudio(word, playBtnRef);
      inputRef.current?.focus();
    }, 200);
  }, [word]);

  const handleNext = useCallback(() => {
    if (hasAdvancedRef.current) return;
    hasAdvancedRef.current = true;
    onResult(word, null, true);
  }, [word, onResult]);

  useEffect(() => {
    if (result === null) return;

    // Delay focus on the Next button to ensure the submit key event has completed
    const focusTimer = setTimeout(() => {
      nextBtnRef.current?.focus();
    }, 250);

    const handleKeyDown = (e) => {
      if (e.key === 'Enter' && !e.repeat) {
        // Prevent the submit Enter keypress from accidentally advancing
        if (Date.now() - submittedAtRef.current < 300) {
          return;
        }
        // If the next button already has focus, its native click will handle it
        if (e.target === nextBtnRef.current) {
          return;
        }
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [result, handleNext]);

  function submit() {
    const val    = input.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!val) return;
    submittedAtRef.current = Date.now();
    const target = word.word.trim().toLowerCase().replace(/\s+/g, ' ');
    const valid  = [target, ...(word.allowableSpellings || '').split(',').map(s => s.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean)];
    const correct = valid.some(candidate => matchesSpelling(candidate, val));

    // Build per-letter diff for visual feedback (kept per user request)
    const diff = buildLetterDiff(target, val, correct);
    setFeedback(diff);
    setResult(correct ? 'correct' : 'incorrect');
    onResult(word, correct ? 'correct' : 'incorrect');
  }

  const displaySentence = useMemo(() => {
    if (!word?.sentence) return '';
    if (result !== null) return word.sentence;
    const terms = [
      word.word,
      ...(word.allowableSpellings || '').split(',').map(s => s.trim()).filter(Boolean)
    ].filter(Boolean);
    if (terms.length === 0) return word.sentence;
    const pattern = new RegExp(`\\b(${terms.map(escapeRegex).join('|')})\\b`, 'gi');
    const masked = word.sentence.replace(pattern, '___');
    return masked === word.sentence
      ? word.sentence.replace(new RegExp(escapeRegex(word.word.trim()), 'gi'), '___')
      : masked;
  }, [word, result]);

  const hasHomonym = String(word.homonym || '').trim().toLowerCase() === 'yes';

  const detailRows = [
    ['Pronunciation', word.pronunciation],
    ['Part of Speech', word.partOfSpeech],
    ['Definition', word.definition],
    ['Origin', word.origin],
    ['Sentence', displaySentence],
  ].filter(([, v]) => v);

  if (hasHomonym) {
    detailRows.push(['Homonym', 'Yes']);
  }

  return (
    <div>
      <ProgressBar current={wordIndex + 1} total={totalWords} streak={streak} stats={stats} headerRight={headerRight} />

      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 12,
        padding: '8px 12px',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
      }}>
        <button ref={playBtnRef} className="btn btn-outline btn-sm"
          style={{ padding: '7px 14px', fontSize: '0.88rem', fontWeight: 700 }}
          onClick={() => playAudio(word, playBtnRef, true)}>
          ▶️ Play Word
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            Confidence Rating:
          </span>
          <RatingButtons wordId={wordId} ratings={ratings} onRate={onRate} />
        </div>
      </div>

      {result === null && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input ref={inputRef} className="input"
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Type the word…"
            style={{ maxWidth:300, textAlign:'center', fontSize:'1.05rem', letterSpacing:2, padding:'8px 12px' }}
            autoComplete="off" autoCorrect="off" spellCheck={false} />
          <button className="btn btn-primary" onClick={submit} disabled={!input.trim()}>
            Submit
          </button>
        </div>
      )}

      {result !== null && (
        <div style={{ textAlign:'center', marginBottom: 12 }}>
          {/* Per-letter diff UI — kept intentionally */}
          <div style={{ fontSize:'1.1rem', marginBottom:8, letterSpacing:4 }}>
            {feedback.map((f, i) => (
              <span key={i} style={{ color: f.ok ? 'var(--secondary)' : 'var(--danger)', fontWeight:700 }}>
                {f.letter}
              </span>
            ))}
          </div>
          {result === 'incorrect' && (
            <div style={{ marginBottom:10 }}>
              <p style={{ color:'var(--text-muted)', fontSize:'0.82rem', marginBottom:2 }}>
                Correct spelling:
              </p>
              <div style={{ fontSize:'1.1rem', letterSpacing:4, fontWeight:700, color:'var(--text)' }}>
                {word.word}
              </div>
            </div>
          )}
          {result === 'correct' && (
            <p style={{ color:'var(--secondary)', fontWeight:700, marginBottom:8 }}>Correct! 🎉</p>
          )}
          <button
            ref={nextBtnRef}
            className="btn btn-primary btn-sm"
            style={{ padding: '7px 18px', fontSize: '0.88rem' }}
            onClick={handleNext}
          >
            {wordIndex < totalWords - 1 ? 'Next Word →' : 'Finish Session →'}
          </button>
        </div>
      )}

      {detailRows.length > 0 && (
        <div className="card" style={{ marginTop: 10, padding: '16px 24px' }}>
          <WordDetailsTable rows={detailRows} />
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   FLASHCARD MODE
════════════════════════════════════════════════════════════════ */
function Flashcard({ word, onResult, ratings, onRate, wordIndex, totalWords, streak, stats }) {
  const [revealed, setRevealed] = useState(false);
  const playBtnRef = useRef();
  const wordId = word.wordId;

  useEffect(() => {
    setRevealed(false);
    setTimeout(() => playAudio(word, playBtnRef), 200);
  }, [word]);

  return (
    <div>
      <ProgressBar current={wordIndex + 1} total={totalWords} streak={streak} stats={stats} />
      <RatingButtons wordId={wordId} ratings={ratings} onRate={onRate} />

      <div className="card" style={{ marginTop:20, textAlign:'center' }}>
        {word.pronunciation && (
          <p style={{ color:'var(--text-muted)', fontSize:'0.9rem', marginBottom:8 }}>{word.pronunciation}</p>
        )}
        <p style={{ fontSize:'1rem', marginBottom:12 }}>{word.definition || 'No definition.'}</p>
        {word.partOfSpeech && <span className="badge badge-untested">{word.partOfSpeech}</span>}
        {word.origin && (
          <p style={{ fontSize:'0.82rem', color:'var(--text-muted)', marginTop:8 }}>Origin: {word.origin}</p>
        )}
        {word.sentence && (
          <p style={{ fontSize:'0.85rem', fontStyle:'italic', color:'var(--text-muted)', marginTop:8 }}>
            "{word.sentence.replace(new RegExp(escapeRegex(word.word), 'gi'), '___')}"
          </p>
        )}
        <div style={{ marginTop:20 }}>
          <button ref={playBtnRef} className="btn btn-outline btn-sm" style={{ marginBottom:12 }}
            onClick={() => playAudio(word, playBtnRef, true)}>▶️ Audio</button>
        </div>
        {!revealed ? (
          <button className="btn btn-primary btn-full" onClick={() => setRevealed(true)}>
            Reveal Word
          </button>
        ) : (
          <div>
            <h2 style={{ fontSize:'2rem', margin:'16px 0', color:'var(--primary)' }}>{word.word}</h2>
            <div style={{ display:'flex', gap:12, justifyContent:'center' }}>
              <button className="btn btn-danger"    onClick={() => onResult(word, 'incorrect', true)}>✘ Missed it</button>
              <button className="btn btn-secondary" onClick={() => onResult(word, 'correct',   true)}>✔ Got it</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   MULTIPLE CHOICE MODE
════════════════════════════════════════════════════════════════ */
/* ════════════════════════════════════════════════════════════════
   PRACTICE PAGE
════════════════════════════════════════════════════════════════ */
const ENABLE_FLASHCARDS = false;
const MODES = [
  { id:'spelling',  label:'Spelling Bee', emoji:'🐝', desc:'Type the word from audio — just like the real thing.' },
  ...(ENABLE_FLASHCARDS
    ? [{ id:'flashcard', label:'Flashcards',   emoji:'🃏', desc:'See the definition, then reveal the word.' }]
    : []),
];

export default function Practice() {
  const { wordList, history, ratings, recordHistoryLocal, recordRating,
          activeChild, selectChild, childList, childLoading,
          saveSettings, flushHistoryBatch, profile } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  // Accumulate history writes during session; flush in one batch at session end
  const pendingWritesRef = useRef({});
  const flushPendingRef   = useRef(null);
  const sessionChildIdRef = useRef(activeChild?.id || null);
  useEffect(() => {
    if (activeChild?.id) sessionChildIdRef.current = activeChild.id;
  }, [activeChild?.id]);

  // Resolve the practice word list from the filter descriptor stored by Review,
  // or fall back to the full word list from context.
  // Uses wordList from context so it always has the up-to-date data even if
  // the user navigated here directly (not via Review).
  useEffect(() => {
    return () => {
      sessionStorage.removeItem('practiceFilter');
      flushPendingRef.current?.();
      if (_audioTimer) { clearTimeout(_audioTimer); _audioTimer = null; }
      stopCurrentAudio();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [sessionConfig] = useState(() => {
    if (location.state && (location.state.mode || location.state.childConfirmed)) {
      return location.state;
    }
    try {
      const stored = sessionStorage.getItem('practiceFilter');
      if (stored) return JSON.parse(stored);
    } catch {}
    return null;
  });

  const initialStoredFilters = useMemo(() => {
    return sessionConfig?.filters || getStoredReviewFilters(activeChild?.id) || {};
  }, [sessionConfig, activeChild?.id]);

  const [statusFilters, setStatusFilters] = useState(() => {
    if (Array.isArray(initialStoredFilters.statusFilters)) {
      return initialStoredFilters.statusFilters;
    }
    const s = initialStoredFilters.statusFilter;
    return (s && s !== 'all') ? [s] : [];
  });
  const [bundleFilters, setBundleFilters] = useState(() => {
    if (Array.isArray(initialStoredFilters.bundleFilters)) {
      return initialStoredFilters.bundleFilters.map(String);
    }
    const b = initialStoredFilters.bundleFilter;
    return (b && b !== 'all') ? [String(b)] : [];
  });
  const [ratingFilters, setRatingFilters] = useState(() => {
    if (Array.isArray(initialStoredFilters.ratingFilters)) {
      return initialStoredFilters.ratingFilters.map(Number);
    }
    const r = Number(initialStoredFilters.ratingFilter);
    return r > 0 ? [r] : [];
  });
  const [sortType,     setSortType]     = useState(() => (initialStoredFilters.sortType === 'random' ? 'random' : 'alpha'));
  const [randomOrder,  setRandomOrder]  = useState(() => Array.isArray(initialStoredFilters.randomOrder) ? initialStoredFilters.randomOrder : null);

  // Sync state if active child changes while Practice is mounted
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

  // If a bundle was deleted or list changed, fallback gracefully
  useEffect(() => {
    if (bundleFilters.length > 0 && bundles.length > 0) {
      const valid = bundleFilters.filter(b => bundles.includes(b));
      if (valid.length !== bundleFilters.length) {
        setBundleFilters(valid);
      }
    }
  }, [bundles, bundleFilters]);

  function handleShuffle() {
    const shuffled = [...wordList].map(w => w.wordId).sort(() => Math.random() - 0.5);
    setRandomOrder(shuffled);
    setSortType('random');
  }

  // Words matching current active multi-select filters
  const filteredWords = useMemo(() => {
    return applyWordFilters(wordList, history, ratings, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
  }, [wordList, history, ratings, statusFilters, bundleFilters, ratingFilters, sortType, randomOrder]);

  // Session word list: stable for the duration of an active practice session
  const [sessionWordList, setSessionWordList] = useState(() => {
    if (sessionConfig?.wordIds && Array.isArray(sessionConfig.wordIds) && sessionConfig.wordIds.length > 0) {
      const idMap = new Map(wordList.map(w => [w.wordId, w]));
      const ordered = sessionConfig.wordIds.map(id => idMap.get(id)).filter(Boolean);
      if (ordered.length > 0) return ordered;
    }
    return applyWordFilters(wordList, history, ratings, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
  });

  const [mode, setMode] = useState(() => {
    if (!ENABLE_FLASHCARDS) return 'spelling';
    return location.state?.mode || sessionConfig?.mode || null;
  });

  useEffect(() => {
    if (!ENABLE_FLASHCARDS) {
      if (mode !== 'spelling') setMode('spelling');
      return;
    }
    const targetMode = location.state?.mode || sessionConfig?.mode;
    if (targetMode && !mode) {
      setMode(targetMode);
    }
  }, [location.state?.mode, sessionConfig?.mode, mode]);

  useEffect(() => {
    // Keep sessionWordList in sync with filteredWords while in mode selector
    if (!mode) {
      if (sessionConfig?.wordIds && Array.isArray(sessionConfig.wordIds) && sessionConfig.wordIds.length > 0 && wordList.length > 0) {
        const idMap = new Map(wordList.map(w => [w.wordId, w]));
        const ordered = sessionConfig.wordIds.map(id => idMap.get(id)).filter(Boolean);
        if (ordered.length > 0) {
          setSessionWordList(ordered);
          return;
        }
      }
      setSessionWordList(filteredWords);
    }
  }, [wordList, sessionConfig, mode, filteredWords]);

  useEffect(() => {
    if (sessionWordList.length === 0 && filteredWords.length > 0) {
      setSessionWordList(filteredWords);
    }
  }, [filteredWords, sessionWordList.length]);

  // During active session, lock to sessionWordList so words don't shift mid-session;
  // when selecting a mode, use live filteredWords
  const resolvedList = mode ? (sessionWordList.length > 0 ? sessionWordList : filteredWords) : filteredWords;

  // Real-time progress statistics strictly based upon the filtered words
  const filteredStats = useMemo(() => {
    const list = resolvedList;
    const total = list.length;
    const correct = list.filter(w => history[w.wordId] === 'correct').length;
    const incorrect = list.filter(w => history[w.wordId] === 'incorrect').length;
    const untested = Math.max(0, total - correct - incorrect);
    const pctCorrect = total > 0 ? Math.round((correct / total) * 100) : 0;
    const pctIncorrect = total > 0 ? Math.round((incorrect / total) * 100) : 0;
    return { total, correct, incorrect, untested, pctCorrect, pctIncorrect };
  }, [resolvedList, history]);

  // Resolve starting index from startWordId or startIndex
  const targetWordId = sessionConfig?.startWordId;
  const initialIndex = useMemo(() => {
    if (targetWordId && resolvedList.length > 0) {
      const idx = resolvedList.findIndex(w => w.wordId === targetWordId);
      if (idx !== -1) return idx;
    }
    if (typeof sessionConfig?.startIndex === 'number' && sessionConfig.startIndex >= 0) {
      return Math.min(sessionConfig.startIndex, Math.max(0, resolvedList.length - 1));
    }
    return 0;
  }, [targetWordId, resolvedList, sessionConfig]);

  // For parents: show child picker before the mode selector.
  // Auto-confirmed if: child already selected/active, not a parent, only one child (no ambiguity), or direct practice.
  const [childConfirmed, setChildConfirmed] = useState(() =>
    Boolean(
      activeChild ||
      location.state?.childConfirmed ||
      location.state?.mode ||
      sessionConfig?.childConfirmed ||
      sessionConfig?.mode ||
      profile?.role !== 'parent' ||
      childList.length <= 1
    )
  );

  useEffect(() => {
    if (activeChild) setChildConfirmed(true);
  }, [activeChild]);
  const [wordIndex, setWordIndex] = useState(initialIndex);

  // If resolvedList took a render cycle to populate, ensure wordIndex locks onto targetWordId
  const initialWordTargetRef = useRef(targetWordId || null);
  useEffect(() => {
    if (initialWordTargetRef.current && resolvedList.length > 0) {
      const idx = resolvedList.findIndex(w => w.wordId === initialWordTargetRef.current);
      if (idx !== -1) {
        setWordIndex(idx);
        initialWordTargetRef.current = null;
      }
    }
  }, [resolvedList]);
  const [streak,    setStreak]    = useState(0);
  const [completed, setCompleted] = useState(false);
  const [isExportingSession, setIsExportingSession] = useState(false);
  // Snapshot of history at session start — used for session-only score at end
  const [sessionStartHistory, setSessionStartHistory] = useState(() => ({ ...history }));

  const prevSessionChildRef = useRef(activeChild?.id || null);
  useEffect(() => {
    const nextId = activeChild?.id || null;
    if (nextId !== prevSessionChildRef.current) {
      prevSessionChildRef.current = nextId;
      setSessionWordList(nextId ? filteredWords : []);
      setWordIndex(0);
      setStreak(0);
      setCompleted(false);
      setSessionStartHistory({ ...history });
    }
  }, [activeChild?.id, filteredWords, history]);

  function startMode(modeId) {
    if (filteredWords.length === 0) return;
    setSessionWordList(filteredWords);
    setWordIndex(0);
    setStreak(0);
    setCompleted(false);
    setSessionStartHistory({ ...history });
    setMode(modeId);
    if (activeChild?.id && profile?.id) {
      saveSettings(activeChild.id, modeId, activeChild.theme || 'space');
    }
  }

  function restart() {
    setSessionStartHistory({ ...history });
    const freshList = applyWordFilters(wordList, history, ratings, {
      statusFilters,
      bundleFilters,
      ratingFilters,
      sortType,
      randomOrder
    });
    setSessionWordList(freshList.length > 0 ? freshList : sessionWordList);
    setWordIndex(0);
    setStreak(0);
    setCompleted(false);
  }

  const currentWord = resolvedList[wordIndex] || resolvedList[0];

  const [showFilterModal, setShowFilterModal] = useState(false);

  const applyNewFilters = useCallback(({
    statusFilters: newStatus = statusFilters,
    bundleFilters: newBundles = bundleFilters,
    ratingFilters: newRatings = ratingFilters,
    sortType: newSort = sortType,
    randomOrder: newRandom = randomOrder
  }) => {
    setStatusFilters(newStatus);
    setBundleFilters(newBundles);
    setRatingFilters(newRatings);
    setSortType(newSort);
    setRandomOrder(newRandom);

    const newList = applyWordFilters(wordList, history, ratings, {
      statusFilters: newStatus,
      bundleFilters: newBundles,
      ratingFilters: newRatings,
      sortType: newSort,
      randomOrder: newRandom
    });

    setSessionWordList(newList);

    // Keep current word if it still exists in the new filtered list
    const currentWordId = currentWord?.wordId;
    if (currentWordId && newList.length > 0) {
      const idx = newList.findIndex(w => w.wordId === currentWordId);
      setWordIndex(idx !== -1 ? idx : 0);
    } else {
      setWordIndex(0);
    }
    setCompleted(false);
  }, [statusFilters, bundleFilters, ratingFilters, sortType, randomOrder, wordList, history, ratings, currentWord]);

  const handleQuickFilter = useCallback((target) => {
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
  }, [applyNewFilters]);

  const handleResetAllFilters = useCallback(() => {
    applyNewFilters({
      statusFilters: [],
      bundleFilters: [],
      ratingFilters: [],
      sortType: 'alpha',
      randomOrder: null
    });
  }, [applyNewFilters]);

  const isAllStatus = statusFilters.length === 0 || statusFilters.length === 3;
  const activeFiltersCount = (!isAllStatus && statusFilters.length > 0 ? 1 : 0) +
                             (bundleFilters.length > 0 ? 1 : 0) +
                             (ratingFilters.length > 0 ? 1 : 0) +
                             (sortType === 'random' ? 1 : 0);

  function flushPending() {
    const writes = Object.values(pendingWritesRef.current);
    if (!writes.length) return;
    const childId = sessionChildIdRef.current;
    pendingWritesRef.current = {};
    flushHistoryBatch(writes, childId);
  }
  // Keep the ref current on every render so the cleanup useEffect always
  // calls the latest closure — assigned in an effect to avoid mutating a
  // ref during the render phase (which misfires in React StrictMode).
  useEffect(() => { flushPendingRef.current = flushPending; });

  // Flush pending history writes immediately when a session finishes
  useEffect(() => {
    if (completed) flushPendingRef.current?.();
  }, [completed]);

  // Also flush if the user hides/closes the tab mid-session
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingRef.current?.();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const isAdvancingRef = useRef(false);
  useEffect(() => {
    isAdvancingRef.current = false;
  }, [wordIndex]);

  function handleResult(word, status, advance = false) {
    if (status !== null) {
      // Queue into pending batch — flush once at session end, not on every word
      pendingWritesRef.current[word.wordId] = { wordId: word.wordId, status };
      // Update in-memory state immediately so UI stays responsive.
      // recordHistoryLocal skips the per-word DB write — the batch
      // flush at session end via flushHistoryBatch covers persistence.
      recordHistoryLocal(word.wordId, status);
      setStreak(s => status === 'correct' ? s + 1 : 0);
    }
    if (advance) {
      if (isAdvancingRef.current) return;
      isAdvancingRef.current = true;
      if (wordIndex < resolvedList.length - 1) setWordIndex(i => i + 1);
      else setCompleted(true);
    }
  }

  async function flushAndNavigate(dest) {
    const writes = Object.values(pendingWritesRef.current);
    pendingWritesRef.current = {};
    if (writes.length) await flushHistoryBatch(writes, sessionChildIdRef.current);
    navigate(dest);
  }

  function handleRate(wordId, rating) { recordRating(wordId, rating); }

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
            <h1 style={{ textAlign: 'center', marginBottom: 8 }}>Who's playing?</h1>
            <p style={{ textAlign: 'center', marginBottom: 32, color: 'var(--text-muted)' }}>
              Select a child to start practice.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {childList.map(child => (
                <div
                  key={child.id}
                  className="card card-clickable"
                  onClick={async () => {
                    await selectChild(child);
                    sessionStorage.removeItem('practiceFilter');
                    pendingWritesRef.current = {};
                    setChildConfirmed(true);
                  }}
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

    return (
      <Layout>
        <div className="empty-state">
          <div className="icon">👧</div>
          <h3>No child account</h3>
          <p>Add a child profile from Home to get started.</p>
        </div>
      </Layout>
    );
  }

  if (wordList.length === 0) {
    return (
      <Layout>
        <div className="empty-state">
          <div className="icon">📚</div>
          <h3>No words to practice</h3>
          <p style={{ marginBottom: 20 }}>Assign or import a word list first.</p>
          <button className="btn btn-primary" onClick={() => navigate('/word-lists')}>Word Lists</button>
        </div>
      </Layout>
    );
  }

  if (ENABLE_FLASHCARDS && mode && resolvedList.length === 0) {
    return (
      <Layout>
        <div className="card" style={{ maxWidth: 500, margin: '40px auto', padding: 28, textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🔍</div>
          <h3 style={{ marginBottom: 4 }}>No words match your filters</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 16 }}>
            Adjust or clear your multi-select filters to practice.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setStatusFilters([]);
                setBundleFilters([]);
                setRatingFilters([]);
                setSortType('alpha');
                setRandomOrder(null);
              }}
            >
              Reset Filters
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setMode(null)}>
              Change Mode
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  // ── Mode selector ──────────────────────────────────────────────
  if (ENABLE_FLASHCARDS && !mode) {
    return (
      <Layout>
        <div style={{ maxWidth:540, margin:'0 auto' }}>
          <h1 style={{ textAlign:'center', marginBottom:8 }}>Practice</h1>
          <p style={{ textAlign:'center', marginBottom:20, color:'var(--text-muted)' }}>
            {activeChild.avatar} {activeChild.name}
          </p>

          {/* Filter Bar with Multi-Select and Filtered Progress */}
          <div className="card" style={{ padding:'16px 18px', marginBottom:20 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:8 }}>
              <span style={{ fontWeight:700, fontSize:'0.88rem', color:'var(--text-muted)' }}>
                Filter Practice Words (Multi-Select)
              </span>
              <span style={{ fontSize:'0.85rem', fontWeight:700, color: filteredWords.length > 0 ? 'var(--primary)' : 'var(--danger)' }}>
                Filtered Words: {filteredWords.length} of {wordList.length} word{wordList.length !== 1 ? 's' : ''}
              </span>
            </div>

            <FilterControls
              statusFilters={statusFilters}
              onStatusChange={setStatusFilters}
              bundleFilters={bundleFilters}
              onBundleChange={setBundleFilters}
              ratingFilters={ratingFilters}
              onRatingChange={setRatingFilters}
              sortType={sortType}
              onSortChange={st => { setSortType(st); if (st === 'alpha') setRandomOrder(null); }}
              onShuffle={handleShuffle}
              bundles={bundles}
              onReset={() => {
                setStatusFilters([]);
                setBundleFilters([]);
                setRatingFilters([]);
                setSortType('alpha');
                setRandomOrder(null);
              }}
            />

            {/* Filtered Set Progress Overview */}
            {filteredWords.length > 0 && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: '0.84rem', fontWeight: 600 }}>
                  <span style={{ color: 'var(--text)' }}>Filtered Words Progress</span>
                  <span style={{ color: 'var(--primary)' }}>
                    {filteredStats.pctCorrect}% Correct ({filteredStats.correct}/{filteredWords.length})
                  </span>
                </div>
                <div style={{ display: 'flex', height: 8, borderRadius: 50, overflow: 'hidden', background: 'var(--border)', marginBottom: 8 }}>
                  <div style={{ width: `${filteredStats.pctCorrect}%`, background: 'var(--secondary)', transition: 'width 0.3s' }} title={`${filteredStats.correct} Correct`} />
                  <div style={{ width: `${filteredStats.pctIncorrect}%`, background: 'var(--danger)', transition: 'width 0.3s' }} title={`${filteredStats.incorrect} Incorrect`} />
                </div>
                <div style={{ display: 'flex', gap: 14, fontSize: '0.78rem' }}>
                  <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>✔ {filteredStats.correct} correct</span>
                  <span style={{ color: 'var(--danger)', fontWeight: 600 }}>✘ {filteredStats.incorrect} incorrect</span>
                  <span style={{ color: 'var(--text-muted)' }}>⏳ {filteredStats.untested} untested</span>
                </div>
              </div>
            )}
          </div>

          {filteredWords.length === 0 ? (
            <div className="card" style={{ padding:28, textAlign:'center' }}>
              <div style={{ fontSize:'2.5rem', marginBottom:8 }}>🔍</div>
              <h3 style={{ marginBottom:4 }}>No words match your filters</h3>
              <p style={{ fontSize:'0.88rem', color:'var(--text-muted)', marginBottom:16 }}>
                Adjust or clear your multi-select filters above to select words for practice.
              </p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setStatusFilters([]);
                  setBundleFilters([]);
                  setRatingFilters([]);
                  setSortType('alpha');
                  setRandomOrder(null);
                }}
              >
                Show All Words
              </button>
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {MODES.map(m => (
                <div key={m.id} className="card card-clickable" onClick={() => startMode(m.id)}
                  style={{ display:'flex', alignItems:'center', gap:16, padding:'20px 22px' }}>
                  <div style={{ fontSize:'2.4rem', flexShrink:0 }}>{m.emoji}</div>
                  <div>
                    <h3 style={{ marginBottom:4 }}>{m.label}</h3>
                    <p style={{ fontSize:'0.88rem' }}>{m.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Layout>
    );
  }

  // ── Session complete ───────────────────────────────────────────
  if (completed) {
    // Score shows only words changed THIS session (not all-time totals)
    const sessionCorrect = resolvedList.filter(w => {
      const before = sessionStartHistory[w.wordId];
      return history[w.wordId] === 'correct' && before !== 'correct';
    }).length;
    const sessionIncorrect = resolvedList.filter(w => {
      const before = sessionStartHistory[w.wordId];
      return history[w.wordId] === 'incorrect' && before !== 'incorrect';
    }).length;

    return (
      <Layout>
        <div style={{ maxWidth:460, margin:'0 auto', textAlign:'center' }}>
          <div style={{ fontSize:'4rem', marginBottom:12 }}>🎉</div>
          <h1 style={{ marginBottom:6 }}>Session Complete!</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.88rem', marginBottom:20 }}>
            Practiced {resolvedList.length} filtered word{resolvedList.length !== 1 ? 's' : ''}
          </p>

          <div style={{ display:'flex', gap:12, justifyContent:'center', marginBottom:20 }}>
            <div className="card" style={{ flex:1, padding:'16px', textAlign:'center' }}>
              <div style={{ fontSize:'1.8rem', fontWeight:700, color:'var(--secondary)' }}>{sessionCorrect}</div>
              <div style={{ fontSize:'0.82rem', color:'var(--text-muted)', fontWeight:600 }}>Correct This Session</div>
            </div>
            <div className="card" style={{ flex:1, padding:'16px', textAlign:'center' }}>
              <div style={{ fontSize:'1.8rem', fontWeight:700, color:'var(--danger)' }}>{sessionIncorrect}</div>
              <div style={{ fontSize:'0.82rem', color:'var(--text-muted)', fontWeight:600 }}>Incorrect This Session</div>
            </div>
          </div>

          <div className="card" style={{ padding:'16px', marginBottom:24, textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6, fontSize:'0.84rem', fontWeight:600 }}>
              <span style={{ color:'var(--text)' }}>Filtered Set Progress</span>
              <span style={{ color:'var(--primary)' }}>
                {filteredStats.pctCorrect}% Correct ({filteredStats.correct}/{resolvedList.length})
              </span>
            </div>
            <div style={{ display:'flex', height:8, borderRadius:50, overflow:'hidden', background:'var(--border)', marginBottom:8 }}>
              <div style={{ width:`${filteredStats.pctCorrect}%`, background:'var(--secondary)' }} />
              <div style={{ width:`${filteredStats.pctIncorrect}%`, background:'var(--danger)' }} />
            </div>
            <div style={{ display:'flex', gap:12, fontSize:'0.76rem', color:'var(--text-muted)' }}>
              <span style={{ color:'var(--secondary)', fontWeight:600 }}>✔ {filteredStats.correct} correct</span>
              <span style={{ color:'var(--danger)', fontWeight:600 }}>✘ {filteredStats.incorrect} incorrect</span>
              <span>⏳ {filteredStats.untested} untested</span>
            </div>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <button className="btn btn-primary btn-full" onClick={() => {
                const writes = Object.values(pendingWritesRef.current);
                pendingWritesRef.current = {};
                if (writes.length) flushHistoryBatch(writes, sessionChildIdRef.current);
                restart();
              }}>Practice Again</button>
            <button
              className="btn btn-secondary btn-full"
              disabled={isExportingSession}
              onClick={async () => {
                setIsExportingSession(true);
                try {
                  const writes = Object.values(pendingWritesRef.current);
                  pendingWritesRef.current = {};
                  if (writes.length) await flushHistoryBatch(writes, sessionChildIdRef.current);
                  await exportToExcel(resolvedList, history, ratings, activeChild?.name || 'Results', {
                    filenamePrefix: 'practice_session_results'
                  });
                } finally {
                  setIsExportingSession(false);
                }
              }}
            >
              {isExportingSession ? '⏳ Exporting…' : '📊 Export Results (Excel)'}
            </button>
            {ENABLE_FLASHCARDS && (
              <button className="btn btn-outline btn-full" onClick={() => {
                  const writes = Object.values(pendingWritesRef.current);
                  pendingWritesRef.current = {};
                  if (writes.length) flushHistoryBatch(writes, sessionChildIdRef.current);
                  setMode(null);
                }}>Change Mode</button>
            )}
            <button className="btn btn-ghost btn-full" onClick={() => flushAndNavigate('/review')}>Back to Review</button>
          </div>
        </div>
      </Layout>
    );
  }

  // ── Active session ─────────────────────────────────────────────
  const filterActions = (
    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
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
      {ENABLE_FLASHCARDS && (
        <button className="btn btn-ghost btn-sm" onClick={() => setMode(null)}>Change Mode</button>
      )}
    </div>
  );

  const sharedProps = {
    word: currentWord, wordIndex, totalWords: resolvedList.length,
    ratings, onRate: handleRate, onResult: handleResult, streak,
    stats: filteredStats, headerRight: filterActions
  };

  return (
    <Layout>
      <div style={{ maxWidth:780, margin:'-12px auto 0' }}>
        {/* Empty state or active practice mode */}
        {resolvedList.length === 0 ? (
          <>
            <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center', marginBottom:12 }}>
              {filterActions}
            </div>
            <div className="card" style={{ padding:32, textAlign:'center', margin:'12px 0' }}>
              <div style={{ fontSize:'2.5rem', marginBottom:10 }}>🔍</div>
              <h3 style={{ marginBottom:6 }}>No words match your filters</h3>
              <p style={{ color:'var(--text-muted)', fontSize:'0.88rem', marginBottom:18 }}>
                {statusFilters.includes('incorrect') && !statusFilters.includes('correct') && !statusFilters.includes('untested')
                  ? 'You have 0 missed words in this list! Great job!'
                  : 'Try adjusting your filters or practice all words.'}
              </p>
              <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
                <button className="btn btn-primary btn-sm" onClick={() => handleQuickFilter('all')}>
                  Show All Words
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => setShowFilterModal(true)}>
                  Adjust Filters
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {mode === 'spelling'  && <SpellingBee {...sharedProps} />}
            {ENABLE_FLASHCARDS && mode === 'flashcard' && <Flashcard   {...sharedProps} />}
          </>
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
        />
      </div>
    </Layout>
  );
}
