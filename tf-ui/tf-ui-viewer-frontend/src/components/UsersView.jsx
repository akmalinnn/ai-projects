import PropTypes from 'prop-types'
import UserCard from './UserCard'
import SkeletonCard from './SkeletonCard'

const SKELETON_KEYS = ['skeleton-1', 'skeleton-2', 'skeleton-3', 'skeleton-4', 'skeleton-5', 'skeleton-6']

export default function UsersView({
  users,
  loading,
  refreshing,
  sortBy,
  order,
  onSort,
  onRefresh,
  showProdFilters,
  prodIp,
  prodPort,
  prodIpOptions,
  prodPortOptions,
  prodInfoText,
  onSelectProdIp,
  onSelectProdPort,
}) {
  if (loading) {
    return <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">{SKELETON_KEYS.map((key) => <SkeletonCard key={key} />)}</div>
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
        <p style={{ color: 'var(--color-muted)' }} className="text-[10px] font-mono uppercase tracking-widest">
          {users.length} {users.length === 1 ? 'user' : 'users'}
        </p>

        <div style={{ display: 'flex', gap: 8 }}>
          {['name', 'roles'].map((value) => (
            <button key={value} onClick={() => onSort(value)} style={sortButtonStyle(sortBy === value)}>
              {value} {sortBy === value && (order === 'asc' ? '↑' : '↓')}
            </button>
          ))}
          {showProdFilters && (
            <select value={prodIp} onChange={(event) => onSelectProdIp(event.target.value)} style={filterSelectStyle} aria-label="Filter prod database ip">
              {prodIpOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          )}
          {showProdFilters && (
            <select value={prodPort} onChange={(event) => onSelectProdPort(event.target.value)} style={filterSelectStyle} aria-label="Filter prod database port">
              {prodPortOptions.map((option) => <option key={`${option.value}-${option.label}`} value={option.value}>{option.label}</option>)}
            </select>
          )}
          <button onClick={onRefresh} title="Refresh data" aria-label="Refresh data" style={refreshButtonStyle(refreshing)}>
            <svg viewBox="0 0 16 16" fill="none" style={refreshIconStyle(refreshing)}>
              <path d="M13.8 6.5A5.8 5.8 0 0 0 3.9 3.2L2.5 4.7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2.8 1.8v3.1h3.1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2.2 9.5a5.8 5.8 0 0 0 9.9 3.3l1.4-1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M10.1 11.1h3.1v3.1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          {showProdFilters && (
            <button type="button" title={prodInfoText || 'No prod service labels configured'} aria-label="Show prod service mapping information" style={infoButtonStyle}>
              <svg viewBox="0 0 16 16" fill="none" style={infoIconStyle} aria-hidden="true">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
                <path d="M8 7v3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="8" cy="4.8" r="0.8" fill="currentColor" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {users.length === 0 ? (
        <div style={{ color: 'var(--color-muted)' }} className="text-sm text-center py-16">
          no users found
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
          {users.map((u, i) => (
            <UserCard key={u.username} user={u} index={i} />
          ))}
        </div>
      )}
    </div>
  )
}

const refreshButtonStyle = (refreshing) => ({
  width: 30,
  height: 30,
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  color: 'var(--color-text)',
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 999,
  cursor: 'pointer',
  opacity: refreshing ? 1 : 0.9,
})

const refreshIconStyle = (refreshing) => ({
  width: 14,
  height: 14,
  transform: refreshing ? 'rotate(180deg)' : 'none',
  transition: 'transform 0.2s ease',
})

const sortButtonStyle = (active) => ({
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  padding: '4px 8px',
  color: active ? 'var(--color-text)' : 'var(--color-muted)',
  background: active ? 'var(--color-surface)' : 'transparent',
  border: `1px solid ${active ? 'var(--color-border)' : 'transparent'}`,
  borderRadius: 4,
  cursor: 'pointer',
})

const filterSelectStyle = {
  height: 30,
  padding: '0 10px',
  borderRadius: 999,
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  cursor: 'pointer',
}

const infoButtonStyle = {
  width: 30,
  height: 30,
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  borderRadius: 999,
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  cursor: 'help',
}

const infoIconStyle = {
  width: 14,
  height: 14,
}

UsersView.propTypes = {
  users: PropTypes.arrayOf(PropTypes.shape({
    username: PropTypes.string.isRequired,
  })).isRequired,
  loading: PropTypes.bool.isRequired,
  refreshing: PropTypes.bool.isRequired,
  sortBy: PropTypes.string.isRequired,
  order: PropTypes.string.isRequired,
  onSort: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
  showProdFilters: PropTypes.bool,
  prodIp: PropTypes.string,
  prodPort: PropTypes.string,
  prodInfoText: PropTypes.string,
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