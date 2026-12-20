export default function HistoryView({ history, onViewDiff, onViewRaw }) {
  if (!history.length) {
    return (
      <div style={{ color: 'var(--color-muted)', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>
        no history found
      </div>
    )
  }

  return (
    <div>
      <p style={sectionLabel}>{history.length} snapshots</p>

      <div style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 12,
        overflow: 'hidden',
      }}>
        {history.map((h, i) => {
          const isLatest = i === 0
          // next item in array = older snapshot (history is sorted newest first)
          const older = history[i + 1]

          return (
            <div
              key={h.serial}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 20px',
                borderBottom: i < history.length - 1 ? '1px solid var(--color-border)' : 'none',
              }}
            >
              {/* Serial */}
              <span style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                color: isLatest ? 'var(--color-text)' : 'var(--color-muted)',
                fontWeight: isLatest ? 500 : 400,
                minWidth: 36,
                flexShrink: 0,
              }}>
                #{h.serial}
              </span>

              {/* Filename */}
              <span style={{
                fontSize: 12,
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-muted)',
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {h.path}
              </span>

              {/* Badge */}
              {isLatest && (
                <span style={{
                  fontSize: 10, padding: '3px 8px', borderRadius: 4,
                  border: '1px solid var(--color-tag-app-bd)',
                  color: 'var(--color-tag-app-tx)',
                  background: 'var(--color-tag-app-bg)',
                  fontFamily: 'var(--font-mono)',
                  flexShrink: 0,
                }}>
                  latest
                </span>
              )}

              {/* View changes — compare this snapshot against the next older one */}
              {isLatest && older && (
                <button
                  onClick={() => onViewDiff(older.serial, h.serial)}
                  style={{
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    padding: '4px 12px',
                    borderRadius: 5,
                    border: '1px solid var(--color-border-hi)',
                    background: 'transparent',
                    color: 'var(--color-muted)',
                    cursor: 'pointer',
                    flexShrink: 0,
                    transition: 'color 0.15s, border-color 0.15s',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.color = 'var(--color-text)'
                    e.currentTarget.style.borderColor = 'var(--color-text)'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.color = 'var(--color-muted)'
                    e.currentTarget.style.borderColor = 'var(--color-border-hi)'
                  }}
                >
                  #{older.serial} → #{h.serial}
                </button>
              )}

              <button
                onClick={() => onViewRaw(h.serial)}
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  padding: '4px 12px',
                  borderRadius: 5,
                  border: '1px solid var(--color-border-hi)',
                  background: 'transparent',
                  color: 'var(--color-muted)',
                  cursor: 'pointer',
                  flexShrink: 0,
                  transition: 'color 0.15s, border-color 0.15s',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = 'var(--color-text)'
                  e.currentTarget.style.borderColor = 'var(--color-text)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = 'var(--color-muted)'
                  e.currentTarget.style.borderColor = 'var(--color-border-hi)'
                }}
              >
                raw
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const sectionLabel = {
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--color-muted)',
  marginBottom: 14,
}