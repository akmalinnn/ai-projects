const API_BASE = '/api'

function buildQuery(params) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }
    searchParams.set(key, String(value))
  }

  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

async function parseJson(res, fallbackMessage) {
	const data = await res.json().catch(() => null)
	if (!res.ok) {
		const error = new Error(data?.error || fallbackMessage)
		error.status = res.status
		throw error
	}
	return data
}

export async function getRoles(env, dbFilter = {}) {
  const res = await fetch(`${API_BASE}/roles${buildQuery({ env, ...dbFilter })}`)
  return parseJson(res, `Failed to fetch roles: ${res.status}`)
}

export async function getUsers(env, sortBy = 'name', order = 'asc', dbFilter = {}) {
  const res = await fetch(`${API_BASE}/users${buildQuery({ env, sort: sortBy, order, ...dbFilter })}`)
  return parseJson(res, `Failed to fetch users: ${res.status}`)
}

export async function search(env, query, sortBy = 'name', order = 'asc') {
  const res = await fetch(`${API_BASE}/search?env=${env}&q=${encodeURIComponent(query)}&sort=${sortBy}&order=${order}`)
  return parseJson(res, `Failed to search: ${res.status}`)
}

export async function getHistory(env) {
  const res = await fetch(`${API_BASE}/history?env=${env}`)
  return parseJson(res, `Failed to fetch history: ${res.status}`)
}

export async function getState(env, serial, dbFilter = {}) {
  const res = await fetch(`${API_BASE}/state${buildQuery({ env, serial, ...dbFilter })}`)
  return parseJson(res, `Failed to fetch state: ${res.status}`)
}

export async function getLatestState(env, dbFilter = {}) {
	const res = await fetch(`${API_BASE}/state/latest${buildQuery({ env, ...dbFilter })}`)
	return parseJson(res, `Failed to fetch latest state: ${res.status}`)
}

export async function getDiff(env, from, to, dbFilter = {}) {
  const res = await fetch(`${API_BASE}/diff${buildQuery({ env, from, to, ...dbFilter })}`)
  return parseJson(res, `Failed to fetch diff: ${res.status}`)
}