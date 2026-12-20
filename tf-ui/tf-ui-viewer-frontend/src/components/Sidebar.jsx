import PropTypes from 'prop-types'

const ENV_COLOR = { sit: '#378ADD', uat: '#BA7517', prod: '#639922' }

const NAV_ITEMS = [
  { id: 'users',   label: 'users & roles' },
  { id: 'history', label: 'history'       },
  { id: 'diff',    label: 'diff'          },
]

export default function Sidebar({ env, setEnv, ENVS, state, prodIp, selectedProdTarget, activeView, setView, onOpenSettings }) {
  const activeEnvLabel = env === 'prod' && selectedProdTarget?.service
    ? `PROD - ${selectedProdTarget.service}`
    : env.toUpperCase()

  return (
    <aside style={{
      width: 220,
      minWidth: 220,
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--color-surface)',
      borderRight: '1px solid var(--color-border)',
    }}>

      {/* ── Environments ── */}
      <div style={{ padding: 16, borderBottom: '1px solid var(--color-border)' }}>
        <p style={labelStyle}>environments</p>
        {ENVS.map((e) => (
          <button
            key={e}
            onClick={() => setEnv(e)}
            style={envBtn(e === env)}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: ENV_COLOR[e], flexShrink: 0, display: 'inline-block' }} />
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{e === env ? activeEnvLabel : e.toUpperCase()}</span>
            </span>
          </button>
        ))}
      </div>

      {/* ── Stats ── */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border)' }}>
        {[
          ['serial',    state ? `#${state.serial}` : '—'],
          ['resources', state?.users?.length ?? '—'],
        ].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0' }}>
            <span style={{ color: 'var(--color-muted)' }}>{k}</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)', fontWeight: 500 }}>{v}</span>
          </div>
        ))}
      </div>

      {/* ── Nav ── */}
      <nav style={{ padding: 8, flex: 1 }}>
        <p style={{ ...labelStyle, padding: '4px 12px 8px' }}>views</p>
        {NAV_ITEMS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setView(id)}
            style={navBtn(id === activeView)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div style={{ padding: 12, borderTop: '1px solid var(--color-border)' }}>
        <button onClick={onOpenSettings} style={settingsBtnStyle}>
          <span style={settingsIconStyle}>
            <svg viewBox="0 0 16 16" fill="none" style={{ width: 14, height: 14 }}>
              <path d="M6.8 1.2h2.4l.4 1.8c.4.1.8.3 1.2.5l1.7-.8 1.7 1.7-.8 1.7c.2.4.4.8.5 1.2l1.8.4v2.4l-1.8.4c-.1.4-.3.8-.5 1.2l.8 1.7-1.7 1.7-1.7-.8c-.4.2-.8.4-1.2.5l-.4 1.8H6.8l-.4-1.8c-.4-.1-.8-.3-1.2-.5l-1.7.8-1.7-1.7.8-1.7a5 5 0 0 1-.5-1.2L.8 9.2V6.8l1.8-.4c.1-.4.3-.8.5-1.2l-.8-1.7 1.7-1.7 1.7.8c.4-.2.8-.4 1.2-.5l.4-1.8Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"/>
              <circle cx="8" cy="8" r="2.2" stroke="currentColor" strokeWidth="1.1"/>
            </svg>
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}>settings</span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--color-muted)' }}>storage backend</span>
          </span>
        </button>
      </div>
    </aside>
  )
}

const labelStyle = {
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--color-muted)',
  marginBottom: 10,
}

const envBtn = (active) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  width: '100%',
  padding: '7px 10px',
  marginBottom: 2,
  borderRadius: 6,
  fontSize: 13,
  cursor: 'pointer',
  textAlign: 'left',
  background: active ? 'var(--color-panel)' : 'transparent',
  border: active ? '1px solid var(--color-border-hi)' : '1px solid transparent',
  color: active ? 'var(--color-text)' : 'var(--color-muted)',
  transition: 'all 0.15s',
})

const navBtn = (active) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  width: '100%',
  padding: '8px 12px',
  marginBottom: 2,
  borderRadius: 6,
  fontSize: 13,
  cursor: 'pointer',
  textAlign: 'left',
  border: 'none',
  background: active ? 'var(--color-panel)' : 'transparent',
  color: active ? 'var(--color-text)' : 'var(--color-muted)',
  transition: 'all 0.15s',
})

const settingsBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  padding: '10px 12px',
  borderRadius: 12,
  border: '1px solid var(--color-border)',
  background: 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0)) var(--color-panel)',
  textAlign: 'left',
  cursor: 'pointer',
}

const settingsIconStyle = {
  width: 34,
  height: 34,
  borderRadius: 10,
  display: 'grid',
  placeItems: 'center',
  color: 'var(--color-text)',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid var(--color-border)',
  flexShrink: 0,
}

Sidebar.propTypes = {
  env: PropTypes.string.isRequired,
  setEnv: PropTypes.func.isRequired,
  ENVS: PropTypes.arrayOf(PropTypes.string).isRequired,
  state: PropTypes.shape({
    serial: PropTypes.number,
    users: PropTypes.array,
  }),
  selectedProdTarget: PropTypes.shape({
    service: PropTypes.string,
  }),
  activeView: PropTypes.string.isRequired,
  setView: PropTypes.func.isRequired,
  onOpenSettings: PropTypes.func.isRequired,
}
