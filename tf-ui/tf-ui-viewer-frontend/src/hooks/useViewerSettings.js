import { useEffect, useState } from 'react'

const STORAGE_KEYS = {
	autoRefreshEnabled: 'tf-ui-viewer:autoRefreshEnabled',
	refreshIntervalSeconds: 'tf-ui-viewer:refreshIntervalSeconds',
}

const DEFAULT_REFRESH_INTERVAL_SECONDS = 15

export function useViewerSettings() {
	const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(() => {
		if (globalThis.window === undefined) {
			return false
		}

		return localStorage.getItem(STORAGE_KEYS.autoRefreshEnabled) === 'true'
	})

	const [refreshIntervalSeconds, setRefreshIntervalSeconds] = useState(() => {
		if (globalThis.window === undefined) {
			return DEFAULT_REFRESH_INTERVAL_SECONDS
		}

		return sanitizeInterval(localStorage.getItem(STORAGE_KEYS.refreshIntervalSeconds))
	})
	const [refreshIntervalInput, setRefreshIntervalInput] = useState(() => String(refreshIntervalSeconds))

	useEffect(() => {
		setRefreshIntervalInput(String(refreshIntervalSeconds))
	}, [refreshIntervalSeconds])

	useEffect(() => {
		if (globalThis.window === undefined) {
			return
		}

		localStorage.setItem(STORAGE_KEYS.autoRefreshEnabled, String(autoRefreshEnabled))
		localStorage.setItem(STORAGE_KEYS.refreshIntervalSeconds, String(refreshIntervalSeconds))
	}, [autoRefreshEnabled, refreshIntervalSeconds])

	return {
		autoRefreshEnabled,
		setAutoRefreshEnabled,
		refreshIntervalSeconds,
		refreshIntervalInput,
		handleRefreshIntervalInputChange: (value) => {
			setRefreshIntervalInput(value)
			if (value === '') {
				return
			}

			const parsed = Number(value)
			if (Number.isFinite(parsed)) {
				setRefreshIntervalSeconds(sanitizeInterval(value))
			}
		},
		commitRefreshIntervalInput: () => {
			setRefreshIntervalSeconds((current) => {
				const next = refreshIntervalInput === '' ? current : sanitizeInterval(refreshIntervalInput)
				setRefreshIntervalInput(String(next))
				return next
			})
		},
		toggleAutoRefresh: () => setAutoRefreshEnabled((current) => !current),
	}
}

function sanitizeInterval(value) {
	const parsed = Number(value)
	if (!Number.isFinite(parsed)) {
		return DEFAULT_REFRESH_INTERVAL_SECONDS
	}

	return Math.min(3600, Math.max(1, Math.round(parsed)))
}