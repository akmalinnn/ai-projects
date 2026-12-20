import RefreshSettingsPanel from './RefreshSettingsPanel'

export default function SettingsModal({
	env,
	onClose,
	autoRefreshEnabled,
	onToggleAutoRefresh,
	refreshIntervalSeconds,
	refreshIntervalInput,
	onChangeRefreshInterval,
	onCommitRefreshInterval,
}) {
	return (
		<div
			onClick={onClose}
			onKeyDown={(event) => {
				if (event.key === 'Escape') {
					onClose()
				}
			}}
			role="button"
			tabIndex={0}
			aria-label="Close settings dialog"
			style={{
				position: 'fixed',
				inset: 0,
				zIndex: 1100,
				background: 'rgba(5, 8, 14, 0.72)',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				padding: 24,
			}}
		>
			<div
				onClick={(event) => event.stopPropagation()}
				onKeyDown={(event) => event.stopPropagation()}
				role="dialog"
				aria-modal="true"
				tabIndex={-1}
				style={{
					width: 'min(1080px, 100%)',
					maxHeight: '92vh',
					overflowY: 'auto',
					borderRadius: 20,
					border: '1px solid var(--color-border)',
					background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0)) var(--color-surface)',
					boxShadow: '0 28px 80px rgba(0,0,0,0.42)',
				}}
			>
				<div style={{ padding: '22px 24px 16px', borderBottom: '1px solid var(--color-border)' }}>
					<div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
						<div>
							<p style={eyebrowStyle}>settings</p>
							<h2 style={titleStyle}>Viewer settings</h2>
							<p style={copyStyle}>
								Configure live refresh behavior for the active workspace.
								Current environment: {env.toUpperCase()}.
							</p>
						</div>
						<button onClick={onClose} style={closeButtonStyle}>close</button>
					</div>
				</div>

				<div style={{ padding: 24 }}>
					<div style={{ display: 'grid', gap: 18 }}>
						<RefreshSettingsPanel
							autoRefreshEnabled={autoRefreshEnabled}
							onToggleAutoRefresh={onToggleAutoRefresh}
							refreshIntervalSeconds={refreshIntervalSeconds}
							refreshIntervalInput={refreshIntervalInput}
							onChangeRefreshInterval={onChangeRefreshInterval}
							onCommitRefreshInterval={onCommitRefreshInterval}
						/>
					</div>
				</div>
			</div>
		</div>
	)
}

const eyebrowStyle = {
	fontSize: 10,
	fontFamily: 'var(--font-mono)',
	textTransform: 'uppercase',
	letterSpacing: '0.08em',
	color: 'var(--color-muted)',
	marginBottom: 12,
}

const titleStyle = {
	fontSize: 26,
	lineHeight: 1.15,
	marginBottom: 10,
}

const copyStyle = {
	fontSize: 13,
	lineHeight: 1.6,
	color: 'var(--color-muted)',
	maxWidth: 720,
}

const closeButtonStyle = {
	height: 38,
	padding: '0 14px',
	borderRadius: 999,
	border: '1px solid var(--color-border)',
	background: 'var(--color-panel)',
	color: 'var(--color-text)',
	fontSize: 12,
	fontFamily: 'var(--font-mono)',
	cursor: 'pointer',
	flexShrink: 0,
}