export default function RawView({ state }) {
  if (!state) {
    return (
      <div style={{ color: 'var(--color-muted)' }} className="text-sm text-center py-16">
        no state loaded
      </div>
    )
  }

  return (
    <div>
      <pre
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          color: 'var(--color-muted)',
          lineHeight: 1.7,
          borderRadius: '12px',
          padding: '16px',
          overflowX: 'auto',
        }}
      >
        {JSON.stringify(state, null, 2)}
      </pre>
    </div>
  )
}