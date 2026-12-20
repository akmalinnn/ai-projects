import PropTypes from 'prop-types'
import { useState, useEffect } from 'react'
import RoleTag from './RoleTag'

export default function DiffView({ history, diff, initialFrom, initialTo, showProdFilters, prodIp, prodPort, prodIpOptions, prodPortOptions, onSelectProdIp, onSelectProdPort }) {
  const [from, setFrom] = useState(initialFrom ? String(initialFrom) : '')
  const [to, setTo]     = useState(initialTo   ? String(initialTo)   : '')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // auto-run when jumped here from history
  useEffect(() => {
    if (initialFrom && initialTo) {
      setFrom(String(initialFrom))
      setTo(String(initialTo))
      run(initialFrom, initialTo)
    }
  }, [initialFrom, initialTo])

  const run = async (f, t) => {
    const fromVal = f ?? Number(from)
    const toVal   = t ?? Number(to)
    if (!fromVal || !toVal || fromVal === toVal) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await diff(fromVal, toVal)
      setResult(res)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const canRun = from && to && from !== to && !loading

  const total = (result?.added_users?.length ?? 0) +
                (result?.removed_users?.length ?? 0) +
                (result?.changed_users?.length ?? 0)
  let summaryText = 'no changes'
  if (total > 0) {
	const suffix = total > 1 ? 's' : ''
	summaryText = `${total} change${suffix} between #${from} → #${to}`
  }

  return (
    <div>
      {showProdFilters && (
        <div style={filterPanelStyle}>
          <div style={filterHeaderStyle}>
            <p style={sectionLabel}>prod target</p>
          </div>
          <div style={filterControlsStyle}>
            <label style={filterFieldStyle}>
              <span style={filterLabelStyle}>ip</span>
              <select style={selectStyle} value={prodIp} onChange={(event) => onSelectProdIp(event.target.value)}>
                {prodIpOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label style={filterFieldStyle}>
              <span style={filterLabelStyle}>port</span>
              <select style={selectStyle} value={prodPort} onChange={(event) => onSelectProdPort(event.target.value)}>
                {prodPortOptions.map((option) => <option key={`${option.value}-${option.label}`} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
        </div>
      )}

      <p style={sectionLabel}>compare snapshots</p>

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
        <select style={selectStyle} value={from} onChange={e => { setFrom(e.target.value); setResult(null) }}>
          <option value="">from serial</option>
          {history.map(h => <option key={h.serial} value={h.serial}>#{h.serial}</option>)}
        </select>

        <svg viewBox="0 0 16 8" style={{ width: 20, height: 10, flexShrink: 0 }} fill="none">
          <path d="M0 4h13M10 1l3 3-3 3" stroke="var(--color-muted)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>

        <select style={selectStyle} value={to} onChange={e => { setTo(e.target.value); setResult(null) }}>
          <option value="">to serial</option>
          {history.map(h => <option key={h.serial} value={h.serial}>#{h.serial}</option>)}
        </select>

        <button
          onClick={() => run()}
          disabled={!canRun}
          style={{
            padding: '7px 18px',
            borderRadius: 6,
            border: 'none',
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            cursor: canRun ? 'pointer' : 'not-allowed',
            background: canRun ? 'var(--color-text)' : 'var(--color-faint)',
            color: canRun ? 'var(--color-bg)' : 'var(--color-muted)',
            transition: 'background 0.15s',
          }}
        >
          {loading ? 'running…' : 'diff'}
        </button>
      </div>

      {error && (
        <p style={{ color: '#f87171', fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 16 }}>
          {error}
        </p>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <p style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--color-muted)' }}>
            {summaryText}
          </p>

          {result.added_users?.length > 0 && (
            <Section label="added" color="var(--color-diff-add-tx)" bd="var(--color-diff-add-bd)" bg="var(--color-diff-add-bg)">
              {result.added_users.map(u => <UserRow key={u.id ?? u.username} user={u} />)}
            </Section>
          )}

          {result.removed_users?.length > 0 && (
            <Section label="removed" color="var(--color-diff-rmv-tx)" bd="var(--color-diff-rmv-bd)" bg="var(--color-diff-rmv-bg)">
              {result.removed_users.map(u => <UserRow key={u.id ?? u.username} user={u} />)}
            </Section>
          )}

          {result.changed_users?.length > 0 && (
            <Section label="changed" color="var(--color-diff-chg-tx)" bd="var(--color-diff-chg-bd)" bg="var(--color-diff-chg-bg)">
              {result.changed_users.map(u => <ChangedRow key={u.id ?? u.username} diff={u} />)}
            </Section>
          )}

          {total === 0 && (
            <div style={{ color: 'var(--color-muted)', fontSize: 13, textAlign: 'center', padding: '32px 0' }}>
              states are identical
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Section({ label, color, bd, bg, children }) {
  return (
    <div>
      <p style={{
        fontSize: 10, fontFamily: 'var(--font-mono)',
        textTransform: 'uppercase', letterSpacing: '0.08em',
        color, marginBottom: 8,
      }}>
        {label}
      </p>
      <div style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 10, overflow: 'hidden' }}>
        {children}
      </div>
    </div>
  )
}

function UserRow({ user }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 16,
      padding: '12px 16px',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 500, color: 'var(--color-text)', minWidth: 120, flexShrink: 0 }}>
        {user.username}
      </span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {(user.roles ?? []).map(r => <RoleTag key={r} role={r} />)}
      </div>
    </div>
  )
}

function ChangedRow({ diff }) {
  return (
    <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 500, color: 'var(--color-text)', marginBottom: 8 }}>
        {diff.username}
      </p>
      {diff.added_roles?.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: 'var(--color-diff-add-tx)', fontFamily: 'var(--font-mono)', marginRight: 2 }}>+</span>
          {diff.added_roles.map(r => <RoleTag key={r} role={r} />)}
        </div>
      )}
      {diff.removed_roles?.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}>
          <span style={{ fontSize: 12, color: 'var(--color-diff-rmv-tx)', fontFamily: 'var(--font-mono)', marginRight: 2 }}>−</span>
          {diff.removed_roles.map(r => <RoleTag key={r} role={r} />)}
        </div>
      )}
    </div>
  )
}

const sectionLabel = {
  fontSize: 10, fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase', letterSpacing: '0.08em',
  color: 'var(--color-muted)', marginBottom: 16,
}

const selectStyle = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  color: 'var(--color-text)',
  fontFamily: 'var(--font-mono)',
  borderRadius: 6, padding: '7px 10px', fontSize: 13, cursor: 'pointer',
}

const filterPanelStyle = {
  display: 'grid',
  gap: 12,
  marginBottom: 20,
  padding: 16,
  borderRadius: 12,
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface)',
}

const filterHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
}

const filterControlsStyle = {
  display: 'flex',
  gap: 12,
  flexWrap: 'wrap',
}

const filterFieldStyle = {
  display: 'grid',
  gap: 6,
  minWidth: 220,
}

const filterLabelStyle = {
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--color-muted)',
}

DiffView.propTypes = {
  history: PropTypes.arrayOf(PropTypes.shape({
    serial: PropTypes.number.isRequired,
  })).isRequired,
  diff: PropTypes.func.isRequired,
  initialFrom: PropTypes.number,
  initialTo: PropTypes.number,
  showProdFilters: PropTypes.bool,
  prodIp: PropTypes.string,
  prodPort: PropTypes.string,
  prodIpOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })),
  prodPortOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })),
  onSelectProdIp: PropTypes.func,
  onSelectProdPort: PropTypes.func,
}

Section.propTypes = {
  label: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  bd: PropTypes.string.isRequired,
  bg: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
}

UserRow.propTypes = {
  user: PropTypes.shape({
    username: PropTypes.string.isRequired,
    roles: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
}

ChangedRow.propTypes = {
  diff: PropTypes.shape({
    username: PropTypes.string.isRequired,
    added_roles: PropTypes.arrayOf(PropTypes.string),
    removed_roles: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
}