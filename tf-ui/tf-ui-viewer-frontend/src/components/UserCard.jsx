import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import RoleTag from './RoleTag'

const AVATAR_COLORS = [
  { bg: '#0d1f35', color: '#60a5fa' },
  { bg: '#0f2a1a', color: '#4ade80' },
  { bg: '#1a1030', color: '#a78bfa' },
  { bg: '#2a1a08', color: '#fbbf24' },
]

function initials(name) {
  return (name || '?').split('_').map(p => p[0]?.toUpperCase() ?? '').join('').slice(0, 2)
}

function Bool({ val }) {
  return (
    <span style={{ fontFamily: 'var(--font-mono)', color: val ? '#4ade80' : '#f87171', fontSize: 12 }}>
      {String(val)}
    </span>
  )
}

function DetailModal({ user, onClose, av }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  const fields = [
    ['login',           <Bool val={user.login} />],
    ['superuser',       <Bool val={user.superuser ?? false} />],
    ['create_database', <Bool val={user.create_database ?? false} />],
    ['replication',     <Bool val={user.replication ?? false} />],
    ['inherit',         <Bool val={user.inherit ?? true} />],
    ['conn limit',      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--color-text)' }}>
                          {user.connection_limit === -1 ? 'unlimited' : user.connection_limit ?? '—'}
                        </span>],
    ['valid until',     <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--color-text)' }}>
                          {user.valid_until && user.valid_until.trim() ? user.valid_until : 'infinity'}
                        </span>],
  ]

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24,
        backdropFilter: 'blur(3px)',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--color-panel',
          border: '1px solid var(--color-border-hi)',
          borderRadius: 14,
          width: '100%',
          maxWidth: 480,
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        {/* Modal header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '20px 20px 16px',
          borderBottom: '1px solid var(--color-border)',
        }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%',
            background: av.bg, color: av.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 500, fontFamily: 'var(--font-mono)',
            flexShrink: 0,
          }}>
            {initials(user.username)}
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--color-text)' }}>{user.username}</p>
            <p style={{ fontSize: 12, color: 'var(--color-muted)' }}>{user.roles?.length ?? 0} roles</p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent', border: 'none',
              color: 'var(--color-muted)', cursor: 'pointer',
              fontSize: 18, lineHeight: 1, padding: '4px 8px',
            }}
          >✕</button>
        </div>

        {/* Attributes */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
          <p style={sectionLabel}>attributes</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 24px' }}>
            {fields.map(([label, val]) => (
              <div key={label}>
                <p style={{ fontSize: 11, color: 'var(--color-muted)', marginBottom: 3 }}>{label}</p>
                {val}
              </div>
            ))}
          </div>
        </div>

        {/* Roles */}
        <div style={{ padding: '16px 20px' }}>
          <p style={sectionLabel}>roles · {user.roles?.length ?? 0}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(user.roles ?? []).map(r => <RoleTag key={r} role={r} />)}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default function UserCard({ user, index }) {
  const [open, setOpen] = useState(false)
  const av = AVATAR_COLORS[index % AVATAR_COLORS.length]

  const PREVIEW_MAX = 3
  const previewRoles = (user.roles ?? []).slice(0, PREVIEW_MAX)
  const overflow = (user.roles ?? []).length - PREVIEW_MAX

  return (
    <>
      <div
        onClick={() => setOpen(true)}
        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--color-border-hi)'}
        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--color-border)'}
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 12,
          padding: 14,
          cursor: 'pointer',
          transition: 'border-color 0.15s',
          height: 140,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {/* Avatar + name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: av.bg, color: av.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 11, fontWeight: 500, fontFamily: 'var(--font-mono)',
            flexShrink: 0,
          }}>
            {initials(user.username)}
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{
              fontSize: 14, fontWeight: 500, color: 'var(--color-text)',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {user.username}
            </p>
            <p style={{ fontSize: 12, color: 'var(--color-muted)' }}>
              {user.roles?.length ?? 0} roles · {user.login ? 'can login' : 'no login'}
            </p>
          </div>
        </div>

        {/* Role preview — contained, no touching the border */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'flex-start',
          gap: 5,
          overflow: 'hidden',         /* clip rows that don't fit */
          paddingBottom: 2,           /* tiny buffer so tags don't kiss bottom edge */
        }}>
          {previewRoles.map(r => <RoleTag key={r} role={r} />)}
          {overflow > 0 && (
            <span style={{
              fontSize: 11,
              padding: '2px 7px',
              borderRadius: 4,
              border: '1px solid var(--color-border)',
              color: 'var(--color-muted)',
              background: 'var(--color-panel)',
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
            }}>
              +{overflow} more
            </span>
          )}
        </div>
      </div>

      {open && <DetailModal user={user} av={av} onClose={() => setOpen(false)} />}
    </>
  )
}

const sectionLabel = {
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--color-muted)',
  marginBottom: 12,
}