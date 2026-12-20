import { useState, useEffect, useRef } from 'react'
import Sidebar from './components/Sidebar'
import UsersView from './components/UsersView'
import HistoryView from './components/HistoryView'
import DiffView from './components/DiffView'
import RawView from './components/RawView'
import SettingsModal from './components/SettingsModal'
import { useStateData } from './hooks/useStateData'
import { useViewerSettings } from './hooks/useViewerSettings'
import { getState } from './api'

const VIEWS = ['users', 'history', 'diff']

const STORAGE_KEYS = {
  view: 'tf-ui-viewer:view',
  diffFrom: 'tf-ui-viewer:diffFrom',
  diffTo: 'tf-ui-viewer:diffTo',
}

export default function App() {
  const [view, setView] = useState(() => {
  if (globalThis.window === undefined) {
    return 'users'
  }
    return localStorage.getItem(STORAGE_KEYS.view) || 'users'
  })
  const [diffFrom, setDiffFrom] = useState(() => {
  if (globalThis.window === undefined) {
    return null
  }
    const val = localStorage.getItem(STORAGE_KEYS.diffFrom)
    return val ? Number(val) : null
  })
  const [diffTo, setDiffTo]     = useState(() => {
  if (globalThis.window === undefined) {
    return null
  }
    const val = localStorage.getItem(STORAGE_KEYS.diffTo)
    return val ? Number(val) : null
  })
  const [rawOpen, setRawOpen]   = useState(false)
  const [rawSerial, setRawSerial] = useState(null)
  const [rawState, setRawState] = useState(null)
  const [rawLoading, setRawLoading] = useState(false)
  const [rawError, setRawError] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const {
	autoRefreshEnabled,
  refreshIntervalInput,
  handleRefreshIntervalInputChange,
  commitRefreshIntervalInput,
	refreshIntervalSeconds,
	toggleAutoRefresh,
  } = useViewerSettings()

  const {
    env, setEnv, ENVS,
    state, history,
    loading, refreshing, error,
    query, handleSearch,
    filtered,
    sortBy, order, handleSort,
    diff,
    activeDbFilter,
    prodIp,
    prodPort,
    prodDbTargets,
    prodInfoText,
    prodIpOptions,
    prodPortOptions,
    selectedProdTarget,
    setProdIp,
    setProdPort,
    reload,
  } = useStateData({ autoRefreshEnabled, refreshIntervalSeconds })

  const searchRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (e.key === '/' && document.activeElement !== searchRef.current) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    globalThis.addEventListener('keydown', handler)
    return () => globalThis.removeEventListener('keydown', handler)
  }, [])

  // called by HistoryView "view changes" button
  const handleViewDiff = (from, to) => {
    setDiffFrom(from)
    setDiffTo(to)
    setView('diff')
  }

  useEffect(() => {
	if (globalThis.window === undefined) {
		return
	}
    localStorage.setItem(STORAGE_KEYS.view, view)
    localStorage.setItem(STORAGE_KEYS.diffFrom, diffFrom ?? '')
    localStorage.setItem(STORAGE_KEYS.diffTo, diffTo ?? '')
  }, [view, diffFrom, diffTo])

  useEffect(() => {
	setDiffFrom(null)
	setDiffTo(null)
	handleCloseRaw()
  }, [env])

  const handleViewRaw = async (serial) => {
    if (!serial) return
    setRawSerial(serial)
    setRawLoading(true)
    setRawError(null)
    try {
      const data = await getState(env, serial, activeDbFilter)
      setRawState(data)
      setRawOpen(true)
    } catch (err) {
      setRawError(err.message)
      setRawState(null)
      setRawOpen(true)
    } finally {
      setRawLoading(false)
    }
  }

  const handleCloseRaw = () => {
    setRawOpen(false)
    setRawSerial(null)
    setRawState(null)
    setRawError(null)
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '220px 1fr',
      height: '100vh',
      background: 'var(--color-bg)',
      overflow: 'hidden',
    }}>
      <Sidebar
        env={env}
        setEnv={(nextEnv) => {
		  setEnv(nextEnv)
		  setView('users')
		}}
        ENVS={ENVS}
        state={state}
        selectedProdTarget={selectedProdTarget}
        activeView={view}
        setView={setView}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Topbar */}
        <div style={{
          borderBottom: '1px solid var(--color-border)',
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '10px 20px', flexShrink: 0,
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            flex: 1, maxWidth: 320,
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 6, padding: '6px 10px',
          }}>
            <svg viewBox="0 0 16 16" fill="none" style={{ width: 14, height: 14, color: 'var(--color-muted)', flexShrink: 0 }}>
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M10.5 10.5L13 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={e => handleSearch(e.target.value)}
              placeholder="search users or roles…"
              style={{
                background: 'transparent', border: 'none',
                color: 'var(--color-text)',
                fontFamily: 'var(--font-mono)', fontSize: 12,
                width: '100%',
              }}
            />
            {!query && (
              <kbd style={{
                fontFamily: 'var(--font-mono)', fontSize: 10,
                color: 'var(--color-muted)',
                background: 'var(--color-panel)',
                border: '1px solid var(--color-border)',
                borderRadius: 3, padding: '1px 4px',
              }}>/</kbd>
            )}
          </div>

          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: 11,
            color: 'var(--color-muted)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 4, padding: '3px 8px',
          }}>
            {env === 'prod' && selectedProdTarget?.service ? `PROD - ${selectedProdTarget.service}` : env.toUpperCase()} · serial #{state?.serial ?? '—'}
          </span>
        </div>
            
        {/* Tab bar */}
        <div style={{
          borderBottom: '1px solid var(--color-border)',
          display: 'flex', padding: '0 20px', flexShrink: 0,
        }}>
          {VIEWS.map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              style={{
                fontFamily: 'var(--font-mono)', fontSize: 12,
                padding: '10px 14px',
                color: view === v ? 'var(--color-text)' : 'var(--color-muted)',
                background: 'transparent',
                border: 'none',
                borderBottom: `2px solid ${view === v ? 'var(--color-text)' : 'transparent'}`,
                cursor: 'pointer',
                transition: 'color 0.15s',
              }}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          {error && (
            <p style={{ color: '#f87171', fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 16 }}>
              error: {error}
            </p>
          )}
          {view === 'users' && (
      <UsersView
        users={filtered}
        loading={loading}
        refreshing={refreshing}
        sortBy={sortBy}
        order={order}
        onSort={handleSort}
        onRefresh={reload}
        showProdFilters={env === 'prod' && prodDbTargets.length > 0}
        prodIp={prodIp}
        prodPort={prodPort}
        prodInfoText={prodInfoText}
        prodIpOptions={prodIpOptions}
        prodPortOptions={prodPortOptions}
        onSelectProdIp={setProdIp}
        onSelectProdPort={setProdPort}
      />
      )}
          {view === 'history' && (
      <HistoryView history={history} onViewDiff={handleViewDiff} onViewRaw={handleViewRaw} />
      )}
          {view === 'diff' && (
      <DiffView
        history={history}
        diff={diff}
        initialFrom={diffFrom}
        initialTo={diffTo}
        showProdFilters={env === 'prod' && prodDbTargets.length > 0}
        prodIp={prodIp}
        prodPort={prodPort}
        prodIpOptions={prodIpOptions}
        prodPortOptions={prodPortOptions}
        onSelectProdIp={setProdIp}
        onSelectProdPort={setProdPort}
      />
      )}
          {rawOpen && (
            <dialog
				open
				onClose={handleCloseRaw}
				style={{ position: 'fixed', inset: 0, zIndex: 1000, width: '100%', height: '100%', margin: 0, padding: 0, border: 'none', background: 'rgba(0,0,0,0.65)' }}
			>
				<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
				  <div style={{ width: '90%', maxWidth: 1100, maxHeight: '90%', overflow: 'auto', background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: 12, padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: 13 }}>RAW tfstate # {rawSerial}</h3>
                  <button onClick={handleCloseRaw} style={{ color: 'var(--color-muted)', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-mono)' }}>✕</button>
                </div>
                {rawLoading && <p style={{ color: 'var(--color-muted)', fontFamily: 'var(--font-mono)' }}>loading raw state...</p>}
                {rawError && <p style={{ color: '#f87171', fontFamily: 'var(--font-mono)' }}>error: {rawError}</p>}
                {!rawLoading && !rawError && rawState && <RawView state={rawState} />}
              </div>
				</div>
            </dialog>
          )}

          {settingsOpen && (
      <SettingsModal
        env={env}
        onClose={() => setSettingsOpen(false)}
        autoRefreshEnabled={autoRefreshEnabled}
        onToggleAutoRefresh={toggleAutoRefresh}
        refreshIntervalSeconds={refreshIntervalSeconds}
        refreshIntervalInput={refreshIntervalInput}
        onChangeRefreshInterval={handleRefreshIntervalInputChange}
        onCommitRefreshInterval={commitRefreshIntervalInput}
      />
      )}
        </div>
      </div>
    </div>
  )
}