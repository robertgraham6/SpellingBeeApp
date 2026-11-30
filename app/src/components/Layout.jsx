import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

const NAV_ITEMS = [
  { path: '/home',            label: 'Home',            emoji: '🏠' },
  { path: '/word-lists',      label: 'Word Lists',      lines: ['Word', 'Lists'],     emoji: '📚' },
  { path: '/review',          label: 'Review',          emoji: '🔍' },
  { path: '/practice',        label: 'Practice',        emoji: '🐝' },
  { path: '/export-results',  label: 'Export Results',  lines: ['Export', 'Results'], emoji: '📊' },
  { path: '/import-progress', label: 'Import Progress', lines: ['Import', 'Progress'], emoji: '📥' },
];

function AccountSwitcher({ profile, activeChild, childList, onSelectChild, onSwitchToParent, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    function handleClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const current = activeChild || profile;
  if (!current) return null;

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        display: 'flex', alignItems: 'center', gap: 6,
        background: 'var(--surface)', border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
        borderRadius: 50, padding: '4px 10px 4px 6px',
        cursor: 'pointer', fontFamily: 'var(--font)',
        transition: 'border-color 0.15s, background 0.15s, box-shadow 0.15s',
      }}>
        <span style={{ fontSize: '1.25rem' }}>{current.avatar}</span>
        <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text)',
          maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {current.name}
        </span>
        <span style={{ fontSize: '0.8rem', color: 'var(--primary)', marginLeft: 2, fontWeight: 700 }}>▾</span>
      </button>

      {open && (
        <div style={{
          position: 'absolute', right: 0, top: 'calc(100% + 6px)',
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 12, boxShadow: 'var(--shadow-lg)',
          minWidth: 200, zIndex: 200, overflow: 'hidden',
        }}>
          {/* Parent account */}
          {profile && (
            <button onClick={() => { onSwitchToParent(); setOpen(false); }} style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
              padding: '10px 14px', background: !activeChild ? 'var(--surface-alt)' : 'none',
              border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
              borderBottom: '1px solid var(--border)',
            }}>
              <span style={{ fontSize: '1.25rem' }}>{profile.avatar}</span>
              <div style={{ textAlign: 'left' }}>
                <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: 0, color: 'var(--text)' }}>
                  {profile.name}
                </p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>
                  {profile.role === 'admin' ? 'Admin' : 'Parent'}
                </p>
              </div>
              {!activeChild && <span style={{ marginLeft: 'auto', color: 'var(--primary)', fontSize: '0.8rem', fontWeight: 700 }}>✓</span>}
            </button>
          )}

          {/* Child accounts */}
          {childList.map(child => (
            <button key={child.id} onClick={() => { onSelectChild(child); setOpen(false); }} style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
              padding: '10px 14px', background: activeChild?.id === child.id ? 'var(--surface-alt)' : 'none',
              border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
              borderBottom: '1px solid var(--border)',
            }}>
              <span style={{ fontSize: '1.25rem' }}>{child.avatar}</span>
              <div style={{ textAlign: 'left' }}>
                <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: 0, color: 'var(--text)' }}>
                  {child.name}
                </p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>
                  {child.role === 'admin' ? 'Admin' : 'Child'}
                </p>
              </div>
              {activeChild?.id === child.id && <span style={{ marginLeft: 'auto', color: 'var(--primary)', fontSize: '0.8rem', fontWeight: 700 }}>✓</span>}
            </button>
          ))}

          {/* Sign out */}
          <button onClick={() => { onSignOut(); setOpen(false); }} style={{
            display: 'flex', alignItems: 'center', gap: 8, width: '100%',
            padding: '10px 14px', background: 'none', border: 'none',
            cursor: 'pointer', fontFamily: 'var(--font)',
            color: 'var(--text-muted)', fontSize: '0.85rem',
          }}>
            <span>↩</span> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { profile, activeChild, childList, switchToParent, selectChild, signOut } = useApp();
  const navigate  = useNavigate();
  const location  = useLocation();

  async function handleSignOut() {
    try { await signOut(); }
    catch { /* auth state listener clears session regardless */ }
    navigate('/spellingbeetest', { replace: true });
  }

  async function handleSelectChild(child) {
    await selectChild(child);
    navigate('/home');
  }

  // When a child is active, show their name + a subtle 'via Parent' label
  // in the nav pill so the current context is always visible

  function handleSwitchToParent() {
    switchToParent();
    navigate('/home');
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      <nav style={{
        background: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderBottom: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{
          maxWidth: 960, margin: '0 auto', padding: '0 12px',
          display: 'flex', alignItems: 'center', gap: 6, minHeight: 58,
        }}>
          <button onClick={() => navigate('/home')} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            fontFamily: 'var(--font)', fontWeight: 800, fontSize: '1rem',
            color: 'var(--text)', marginRight: 4, padding: '4px 6px',
            borderRadius: 8, flexShrink: 0, letterSpacing: '-0.02em',
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <span style={{ fontSize: '1.2rem' }}>🐝</span>
            <span>Spelling Bee</span>
          </button>

          <div style={{ display: 'flex', gap: 4, flex: 1, alignItems: 'center' }}>
            {NAV_ITEMS.map(item => {
              const active = location.pathname === item.path;
              return (
                <button key={item.path} onClick={() => navigate(item.path)} style={{
                  background: active ? 'var(--primary-subtle)' : 'transparent',
                  border: 'none', cursor: 'pointer',
                  fontFamily: 'var(--font)', fontWeight: active ? 700 : 600,
                  fontSize: '0.81rem',
                  color: active ? 'var(--primary)' : 'var(--text-muted)',
                  padding: item.lines ? '3px 7px' : '6px 9px',
                  borderRadius: 8,
                  transition: 'color 0.15s, background 0.15s',
                  display: 'flex', alignItems: 'center', gap: 5,
                  flexShrink: 0,
                }}>
                  <span style={{ fontSize: '0.95rem', flexShrink: 0 }}>{item.emoji}</span>
                  {item.lines ? (
                    <span style={{ display: 'inline-block', lineHeight: 1.15, textAlign: 'left' }}>
                      {item.lines[0]}<br />{item.lines[1]}
                    </span>
                  ) : (
                    <span className="nav-label">{item.label}</span>
                  )}
                </button>
              );
            })}
          </div>

          <AccountSwitcher
            profile={profile}
            activeChild={activeChild}
            childList={childList || []}
            onSelectChild={handleSelectChild}
            onSwitchToParent={handleSwitchToParent}
            onSignOut={handleSignOut}
          />
        </div>
      </nav>

      <main style={{ flex: 1 }}>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '28px 16px' }}>
          {children}
        </div>
      </main>
    </div>
  );
}
