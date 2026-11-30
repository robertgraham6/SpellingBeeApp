import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { wasEverMissed } from '../lib/normalize.js';
import { playWordAudio, stopCurrentAudio } from '../lib/audio.js';
import WordDetailsTable from './WordDetailsTable.jsx';

export default function WordDetailModal({ word, onClose, onPrev, onNext, onPractice, position }) {
  const { history, initialHistory, ratings, recordHistory, recordRating } = useApp();
  const [isPlaying, setIsPlaying] = useState(false);
  const wordId     = word.wordId;
  const status     = history[wordId];
  const rating     = ratings[wordId] || 0;
  const everMissed = wasEverMissed(word, initialHistory);

  // Stop audio and handle keyboard navigation on mount
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'ArrowLeft'  && onPrev) { e.preventDefault(); onPrev(); }
      if (e.key === 'ArrowRight' && onNext) { e.preventDefault(); onNext(); }
      if (e.key === 'Escape')                { e.preventDefault(); onClose(); }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      stopCurrentAudio();
    };
  }, [onPrev, onNext, onClose]);

  useEffect(() => {
    setIsPlaying(false);
    stopCurrentAudio();
  }, [word]);

  function playAudio() {
    if (!word) return;
    setIsPlaying(true);
    playWordAudio(word, {
      onStart: () => setIsPlaying(true),
      onEnd:   () => setIsPlaying(false),
      onError: () => setIsPlaying(false),
    });
  }

  async function markStatus(s) {
    await recordHistory(wordId, history[wordId] === s ? null : s);
  }

  async function setRating(r) {
    await recordRating(wordId, ratings[wordId] === r ? 0 : r);
  }

  const statusColor = status === 'correct'   ? 'var(--secondary)'
    :                 status === 'incorrect' ? 'var(--danger)'
    :                                          'var(--text-muted)';

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div
        className="modal"
        style={{
          maxWidth: 780,
          width: '100%',
          padding: '20px 24px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '92vh',
          overflow: 'hidden',
        }}
      >
        <button
          id="close-word-modal-btn"
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close"
          title="Close (Esc)"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 30,
            height: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
            background: 'var(--surface-hover, rgba(0, 0, 0, 0.05))',
            border: 'none',
            cursor: 'pointer',
            fontSize: '1.1rem',
            color: 'var(--text-muted)',
            transition: 'all 0.15s ease',
            zIndex: 2,
          }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--text)';
            e.currentTarget.style.background = 'var(--border)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--text-muted)';
            e.currentTarget.style.background = 'var(--surface-hover, rgba(0, 0, 0, 0.05))';
          }}
        >
          ✕
        </button>

        {/* Compact top header: position counter + word + inline audio + prev/next */}
        <div style={{ flexShrink: 0, marginBottom: 12 }}>
          {position && (
            <p style={{ textAlign:'center', color:'var(--text-muted)', fontSize:'0.78rem', marginBottom:6, paddingRight: 32, paddingLeft: 32 }}>
              {position.current} / {position.total}
              <span style={{ marginLeft:10, fontSize:'0.74rem', color:'var(--text-muted)', opacity:0.65 }}>
                ← → to navigate · Esc to close
              </span>
            </p>
          )}

          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap: 10 }}>
            <button className="btn btn-ghost btn-sm" onClick={onPrev} disabled={!onPrev}
              title="Previous word (←)">❮</button>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'center', flexWrap:'wrap', gap:10, textAlign:'center' }}>
              <h2 style={{ color: statusColor, fontSize:'1.6rem', margin: 0, lineHeight: 1.2 }}>{word.word}</h2>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={playAudio}
                disabled={isPlaying}
                style={{ padding: '4px 10px', fontSize: '0.8rem' }}
              >
                {isPlaying ? '🔊 Playing…' : '▶️ Play Audio'}
              </button>
              {everMissed && status !== 'incorrect' && (
                <span className="badge badge-prior" style={{ fontSize:'0.74rem' }}>⚠ missed previously</span>
              )}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onNext} disabled={!onNext}
              title="Next word (→)">❯</button>
          </div>
        </div>

        {/* Body (only scrolls on unusually small viewports) */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 2 }}>
          <WordDetailsTable
            style={{ marginBottom: 14 }}
            rows={[
              ['Pronunciation', word.pronunciation],
              ['Part of Speech', word.partOfSpeech],
              ['Definition', word.definition],
              ['Origin', word.origin],
              ['Sentence', word.sentence],
              ...(String(word.homonym || '').trim().toLowerCase() === 'yes' ? [['Homonym', 'Yes']] : []),
            ].filter(([, v]) => v)}
          />

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 14,
            marginBottom: 4,
          }}>
            <div>
              <p className="field-label" style={{ marginBottom:6, fontSize:'0.82rem' }}>Mark Status</p>
              <div style={{ display:'flex', gap:8 }}>
                {[['correct','✔ Correct','var(--secondary)'],['incorrect','✘ Incorrect','var(--danger)']].map(([s,label,color]) => (
                  <button key={s} onClick={() => markStatus(s)} style={{
                    flex:1, padding:'6px 8px', borderRadius:8, fontWeight:600, fontSize:'0.84rem',
                    border:`2px solid ${color}`, cursor:'pointer', fontFamily:'var(--font)',
                    background: status === s ? color : 'transparent',
                    color:      status === s ? '#fff' : color, transition:'all 0.15s'
                  }}>{label}</button>
                ))}
              </div>
            </div>

            <div>
              <p className="field-label" style={{ marginBottom:6, fontSize:'0.82rem' }}>Confidence Rating</p>
              <div style={{ display:'flex', gap:6 }}>
                {[2,3,4,5].map(r => (
                  <button key={r} onClick={() => setRating(r)} style={{
                    flex:1, padding:'6px 4px', borderRadius:8, fontWeight:700, fontSize:'0.84rem',
                    border:`2px solid ${rating === r ? 'var(--warning)' : 'var(--border)'}`,
                    background: rating === r ? 'var(--warning-light)' : 'transparent',
                    color:      rating === r ? 'var(--warning)' : 'var(--text-muted)',
                    cursor:'pointer', fontFamily:'var(--font)', transition:'all 0.15s'
                  }}>{r} ★</button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Always-visible footer actions */}
        <div style={{ display:'flex', gap:10, marginTop:14, paddingTop:12, borderTop:'1px solid var(--border)', flexShrink: 0 }}>
          {onPractice && (
            <button
              className="btn btn-primary"
              style={{ flex:2, display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}
              onClick={onPractice}
            >
              <span>✏️</span> Practice Spelling
            </button>
          )}
          <button className="btn btn-outline" style={{ flex:1 }} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
