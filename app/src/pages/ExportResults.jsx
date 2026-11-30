import { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout.jsx';
import { exportToExcel, exportToCSV, buildExportRows } from '../lib/export.js';
import { DB } from '../lib/db.js';

export default function ExportResults() {
  const { childList, activeChild, selectChild, wordList, history, ratings } = useApp();
  const [selectedChildId, setSelectedChildId] = useState(activeChild?.id || childList[0]?.id || '');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'tested' | 'correct' | 'incorrect'
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [childData, setChildData] = useState({
    words: wordList,
    history,
    ratings,
    loading: false
  });

  const selectedChild = childList.find(c => c.id === selectedChildId) || activeChild || childList[0];

  // If the user selects a different child from the dropdown, load their specific data if not active
  useEffect(() => {
    if (!selectedChildId) return;

    if (activeChild?.id === selectedChildId) {
      setChildData({
        words: wordList,
        history,
        ratings,
        loading: false
      });
      return;
    }

    let isMounted = true;
    setChildData(prev => ({ ...prev, loading: true }));

    Promise.all([
      DB.wordLists.loadForUser(selectedChildId).catch(() => []),
      DB.history.load(selectedChildId).catch(() => ({})),
      DB.ratings.load(selectedChildId).catch(() => ({}))
    ]).then(([wl, hist, rats]) => {
      if (!isMounted) return;
      setChildData({
        words: wl || [],
        history: hist || {},
        ratings: rats || {},
        loading: false
      });
    });

    return () => { isMounted = false; };
  }, [selectedChildId, activeChild?.id, wordList, history, ratings]);

  const currentWords = childData.words || [];
  const currentHistory = childData.history || {};
  const currentRatings = childData.ratings || {};

  const stats = useMemo(() => {
    const total = currentWords.length;
    const correct = currentWords.filter(w => currentHistory[w.wordId] === 'correct').length;
    const incorrect = currentWords.filter(w => currentHistory[w.wordId] === 'incorrect').length;
    const untested = Math.max(0, total - correct - incorrect);
    const rated = currentWords.filter(w => currentRatings[w.wordId] > 0).length;
    return { total, correct, incorrect, untested, rated };
  }, [currentWords, currentHistory, currentRatings]);

  const exportRows = useMemo(() => {
    return buildExportRows(currentWords, currentHistory, currentRatings, filterMode);
  }, [currentWords, currentHistory, currentRatings, filterMode]);

  async function handleExportExcel() {
    if (!currentWords.length) return;
    setIsExportingExcel(true);
    try {
      await exportToExcel(currentWords, currentHistory, currentRatings, selectedChild?.name || 'Child', {
        filterMode,
        filenamePrefix: 'spelling_bee_results'
      });
    } finally {
      setIsExportingExcel(false);
    }
  }

  function handleExportCSV() {
    if (!currentWords.length) return;
    exportToCSV(currentWords, currentHistory, currentRatings, selectedChild?.name || 'Child', {
      filterMode,
      filenamePrefix: 'spelling_bee_results'
    });
  }

  return (
    <Layout>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ marginBottom: 4 }}>📊 Export Practice Results</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Download complete word mastery, session results, and star ratings for reports or offline review.
            </p>
          </div>
          <Link to="/import-progress">
            <button className="btn btn-ghost btn-sm">
              📥 Import Progress Instead →
            </button>
          </Link>
        </div>

        {/* Child Selector (if multiple children) */}
        {childList.length > 1 && (
          <div className="card" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 18px' }}>
            <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Select User:</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {childList.map(child => (
                <button
                  key={child.id}
                  className={`btn btn-sm ${selectedChildId === child.id ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setSelectedChildId(child.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <span>{child.avatar}</span>
                  <span>{child.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Child Stats Overview */}
        <div className="card" style={{ marginBottom: 24, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: '2rem' }}>{selectedChild?.avatar || '👤'}</div>
              <div>
                <h3 style={{ margin: 0 }}>{selectedChild?.name || 'User'}</h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {stats.total} total word{stats.total !== 1 ? 's' : ''} in library
                </p>
              </div>
            </div>

            {/* Filter scope */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>Filter Export:</span>
              <select
                className="input"
                style={{ padding: '6px 12px', fontSize: '0.84rem', width: 'auto' }}
                value={filterMode}
                onChange={e => setFilterMode(e.target.value)}
              >
                <option value="all">All Words ({stats.total})</option>
                <option value="tested">Tested Only ({stats.correct + stats.incorrect})</option>
                <option value="correct">Correct Only ({stats.correct})</option>
                <option value="incorrect">Missed / Needs Practice ({stats.incorrect})</option>
              </select>
            </div>
          </div>

          {/* Quick Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 20 }}>
            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)' }}>{stats.total}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Words</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--secondary)' }}>✔ {stats.correct}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Correct</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--danger)' }}>✘ {stats.incorrect}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Incorrect</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-muted)' }}>⏳ {stats.untested}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Untested</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--warning)' }}>★ {stats.rated}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Rated</div>
            </div>
          </div>

          {/* Export Action Buttons */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              onClick={handleExportExcel}
              disabled={isExportingExcel || childData.loading || stats.total === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px' }}
            >
              <span>{isExportingExcel ? '⏳' : '📊'}</span>
              <span>{isExportingExcel ? 'Generating Excel…' : `Export Excel (${exportRows.length} rows)`}</span>
            </button>
            <button
              className="btn btn-outline"
              onClick={handleExportCSV}
              disabled={childData.loading || stats.total === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px' }}
            >
              <span>📄</span>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Preview Table */}
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Export Preview ({exportRows.length} word{exportRows.length !== 1 ? 's' : ''})
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Ready to download as .xlsx or .csv
            </span>
          </div>

          {childData.loading ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Loading data…
            </div>
          ) : exportRows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              No words match the selected export filter.
            </div>
          ) : (
            <div style={{ overflowX: 'auto', maxHeight: 420, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Word</th>
                    <th style={{ padding: '8px 10px' }}>Status</th>
                    <th style={{ padding: '8px 10px' }}>Rating</th>
                    <th style={{ padding: '8px 10px' }}>Bee</th>
                    <th style={{ padding: '8px 10px' }}>Definition</th>
                  </tr>
                </thead>
                <tbody>
                  {exportRows.slice(0, 5).map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>{row.word}</td>
                      <td style={{ padding: '8px 10px' }}>
                        <span
                          className="badge"
                          style={{
                            textTransform: 'capitalize',
                            fontSize: '0.72rem',
                            background: row.status === 'correct' ? 'var(--secondary-light)' : row.status === 'incorrect' ? 'var(--danger-light)' : 'var(--surface-alt)',
                            color: row.status === 'correct' ? 'var(--secondary)' : row.status === 'incorrect' ? 'var(--danger)' : 'var(--text-muted)'
                          }}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        {row.rating ? <span className="badge badge-star">{row.rating}★</span> : '—'}
                      </td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>{row.bundle || '—'}</td>
                      <td style={{ padding: '8px 10px', color: 'var(--text-muted)', maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {row.definition || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {exportRows.length > 5 && (
                <p style={{ textAlign: 'center', marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Showing first 5 words. The exported file will include all {exportRows.length} words.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
