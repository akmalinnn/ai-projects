import { useId } from 'react'
import PropTypes from 'prop-types'

export default function RefreshSettingsPanel({
	autoRefreshEnabled,
	onToggleAutoRefresh,
	refreshIntervalSeconds,
	refreshIntervalInput,
	onChangeRefreshInterval,
	onCommitRefreshInterval,
}) {
	const inputId = useId()

	return (
		<section style={panelStyle}>
			<div style={headerStyle}>
				<div>
					<p style={eyebrowStyle}>live refresh</p>
					<h3 style={titleStyle}>Automatic bucket polling</h3>
					<p style={copyStyle}>
						Enable auto refresh on the main page and choose how many seconds the viewer should wait before checking for newer tfstate files.
					</p>
				</div>
				<button type="button" onClick={onToggleAutoRefresh} style={toggleButtonStyle(autoRefreshEnabled)}>
					{autoRefreshEnabled ? 'on' : 'off'}
				</button>
			</div>

			<div style={controlsStyle}>
				<label style={fieldStyle} htmlFor={inputId}>
					<span style={labelStyle}>Refresh interval</span>
					<div style={inputWrapStyle}>
						<input
							id={inputId}
							inputMode="numeric"
							pattern="[0-9]*"
							value={refreshIntervalInput}
							onChange={(event) => onChangeRefreshInterval(event.target.value)}
							onBlur={onCommitRefreshInterval}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.currentTarget.blur()
								}
							}}
							style={inputStyle}
						/>
						<span style={suffixStyle}>seconds</span>
					</div>
				</label>

				<p style={hintStyle}>
					When enabled, the current environment reloads every {refreshIntervalSeconds} second{refreshIntervalSeconds === 1 ? '' : 's'}.
				</p>
			</div>
		</section>
	)
}

const panelStyle = {
	display: 'grid',
	gap: 18,
	padding: 20,
	borderRadius: 14,
	border: '1px solid var(--color-border)',
	background: 'var(--color-surface)',
}

const headerStyle = {
	display: 'flex',
	justifyContent: 'space-between',
	alignItems: 'flex-start',
	gap: 16,
}

const eyebrowStyle = {
	fontSize: 10,
	fontFamily: 'var(--font-mono)',
	textTransform: 'uppercase',
	letterSpacing: '0.08em',
	color: 'var(--color-muted)',
	marginBottom: 10,
}

const titleStyle = {
	fontSize: 20,
	lineHeight: 1.2,
	marginBottom: 8,
}

const copyStyle = {
	fontSize: 13,
	lineHeight: 1.6,
	color: 'var(--color-muted)',
	maxWidth: 620,
}

const controlsStyle = {
	display: 'grid',
	gap: 12,
}

const fieldStyle = {
	display: 'grid',
	gap: 8,
	maxWidth: 240,
}

const labelStyle = {
	fontSize: 11,
	fontFamily: 'var(--font-mono)',
	textTransform: 'uppercase',
	letterSpacing: '0.08em',
	color: 'var(--color-muted)',
}

const inputWrapStyle = {
	display: 'flex',
	alignItems: 'center',
	gap: 10,
	paddingRight: 12,
	borderRadius: 10,
	border: '1px solid var(--color-border)',
	background: 'var(--color-panel)',
}

const inputStyle = {
	width: '100%',
	height: 42,
	border: 'none',
	background: 'transparent',
	color: 'var(--color-text)',
	padding: '0 12px',
	fontSize: 13,
	fontFamily: 'var(--font-mono)',
}

const suffixStyle = {
	fontSize: 12,
	fontFamily: 'var(--font-mono)',
	color: 'var(--color-muted)',
	whiteSpace: 'nowrap',
}

const hintStyle = {
	fontSize: 12,
	lineHeight: 1.6,
	color: 'var(--color-muted)',
}

const toggleButtonStyle = (enabled) => ({
	height: 38,
	minWidth: 64,
	padding: '0 14px',
	borderRadius: 999,
	border: `1px solid ${enabled ? 'var(--color-border-hi)' : 'var(--color-border)'}`,
	background: enabled ? 'var(--color-text)' : 'var(--color-panel)',
	color: enabled ? 'var(--color-bg)' : 'var(--color-text)',
	fontSize: 12,
	fontFamily: 'var(--font-mono)',
	cursor: 'pointer',
	flexShrink: 0,
})

RefreshSettingsPanel.propTypes = {
	autoRefreshEnabled: PropTypes.bool.isRequired,
	onToggleAutoRefresh: PropTypes.func.isRequired,
	refreshIntervalSeconds: PropTypes.number.isRequired,
	refreshIntervalInput: PropTypes.string.isRequired,
	onChangeRefreshInterval: PropTypes.func.isRequired,
	onCommitRefreshInterval: PropTypes.func.isRequired,
}