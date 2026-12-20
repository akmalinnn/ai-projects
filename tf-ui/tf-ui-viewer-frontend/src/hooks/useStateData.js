import { useCallback, useEffect, useMemo, useState } from 'react'
import { getDiff, getHistory, getLatestState, getRoles, getState, getUsers } from '../api'

const ENVS = ['sit', 'uat', 'prod']
const STORAGE_KEYS = {
  env: 'tf-ui-viewer:env',
  sortBy: 'tf-ui-viewer:sortBy',
  order: 'tf-ui-viewer:order',
  prodIp: 'tf-ui-viewer:prodIp',
  prodPort: 'tf-ui-viewer:prodPort',
  query: 'tf-ui-viewer:query',
}

export function useStateData({ autoRefreshEnabled = false, refreshIntervalSeconds = 15 } = {}) {
  const [env, setEnv] = useState(() => readStored(STORAGE_KEYS.env, 'sit'))
  const [sortBy, setSortBy] = useState(() => readStored(STORAGE_KEYS.sortBy, 'name'))
  const [order, setOrder] = useState(() => readStored(STORAGE_KEYS.order, 'asc'))
  const [prodIp, setProdIp] = useState(() => readStored(STORAGE_KEYS.prodIp))
  const [prodPort, setProdPort] = useState(() => readStored(STORAGE_KEYS.prodPort))

  const [state, setState] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState(() => readStored(STORAGE_KEYS.query))

  const activeDbFilter = useMemo(() => buildProdFilter(env, prodIp, prodPort), [env, prodIp, prodPort])

  const loadEnv = useCallback(async (e, s, o, options = {}) => {
    const preserveQuery = options.preserveQuery ?? true
    const silent = options.silent ?? false
    const requestedFilter = options.dbFilter ?? buildProdFilter(e, prodIp, prodPort)

    if (!preserveQuery) {
      setQuery('')
    }
    if (silent) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setError(null)
    if (!silent) {
      setState(null)
      setHistory([])
    }

    try {
      let data = await fetchEnvData(e, s, o, requestedFilter)
      if (e === 'prod') {
        const normalizedFilter = normalizeProdFilter(data.rolesState?.db_targets ?? [], requestedFilter)
        if (normalizedFilter.ip !== requestedFilter.ip || normalizedFilter.port !== requestedFilter.port) {
          setProdIp(normalizedFilter.ip)
          setProdPort(normalizedFilter.port)
          data = await fetchEnvData(e, s, o, normalizedFilter)
        }
      }

      setState({ ...data.rolesState, users: data.users ?? [] })
      setHistory(data.hist ?? [])
    } catch (err) {
      if (!silent) {
        setState(null)
        setHistory([])
      }
      setError(err.message)
    } finally {
      if (silent) {
        setRefreshing(false)
      } else {
        setLoading(false)
      }
    }
  }, [prodIp, prodPort])

  useEffect(() => {
    void loadEnv(env, sortBy, order)
  }, [env, sortBy, order, prodIp, prodPort, loadEnv])

  useEffect(() => {
    if (globalThis.window === undefined) {
      return
    }
    const nextValues = { env, sortBy, order, prodIp, prodPort, query }
    for (const [key, value] of Object.entries(nextValues)) {
      localStorage.setItem(STORAGE_KEYS[key], value)
    }
  }, [env, sortBy, order, prodIp, prodPort, query])

  const handleSearch = useCallback((nextQuery) => setQuery(nextQuery), [])

  const handleSort = useCallback((newSortBy) => {
    const newOrder = (sortBy === newSortBy && order === 'desc') ? 'asc' : 'desc'
    setSortBy(newSortBy)
    setOrder(newOrder)
  }, [sortBy, order])

  const filtered = useMemo(
    () => filterUsers(state?.users ?? [], query, sortBy, order),
    [state?.users, query, sortBy, order],
  )

  const diff = useCallback((from, to) => getDiff(env, from, to, buildProdFilter(env, prodIp, prodPort)), [env, prodIp, prodPort])

  const pollForLatestState = useCallback(async (currentEnv, currentSerial) => {
    try {
	  const latest = await getLatestState(currentEnv, buildProdFilter(currentEnv, prodIp, prodPort))
      if (latest.serial === currentSerial) {
        return
      }

	  await loadEnv(currentEnv, sortBy, order, { preserveQuery: true, silent: true })
    } catch (err) {
      if (err.status === 404) {
        return
      }
      setError(err.message)
    }
  }, [loadEnv, order, prodIp, prodPort, sortBy])

  useEffect(() => {
    if (!autoRefreshEnabled) {
      return undefined
    }

    const timer = globalThis.setInterval(() => {
      void pollForLatestState(env, state?.serial)
    }, refreshIntervalSeconds * 1000)

    return () => globalThis.clearInterval(timer)
  }, [autoRefreshEnabled, env, pollForLatestState, refreshIntervalSeconds, state?.serial])

  const loadStateBySerial = useCallback(async (serial) => {
    setLoading(true)
    setError(null)
    try {
	  const data = await getState(env, serial, buildProdFilter(env, prodIp, prodPort))
      setState(data)
      setQuery('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [env, prodIp, prodPort])

  const prodDbTargets = state?.db_targets ?? []
  const prodIpOptions = buildIpOptions(prodDbTargets)
  const prodPortOptions = buildPortOptions(prodDbTargets, prodIp)
  const selectedProdTarget = prodDbTargets.find((target) => target.ip === prodIp && target.port === prodPort) ?? null
  const prodInfoText = useMemo(
    () => prodDbTargets
      .filter((target) => target.service)
      .map((target) => `ip ${target.ip} port ${target.port} = ${target.service}`)
      .join('\n'),
    [prodDbTargets],
  )

  return {
    env, setEnv, ENVS,
    state, history,
    loading, refreshing, error,
    query, handleSearch,
    filtered,
    sortBy, order, handleSort,
    diff,
    loadStateBySerial,
    activeDbFilter,
    prodIp,
    prodPort,
    prodDbTargets,
    prodIpOptions,
    prodPortOptions,
    prodInfoText,
    selectedProdTarget,
    setProdIp: (nextIp) => {
      setProdIp(nextIp)
      setProdPort(firstMatchingPort(prodDbTargets, nextIp, prodPort))
    },
    setProdPort: (nextPort) => setProdPort(nextPort),
    reload: () => loadEnv(env, sortBy, order, { preserveQuery: false, silent: true }),
  }
}

async function fetchEnvData(env, sortBy, order, dbFilter) {
  const [rolesState, users, hist] = await Promise.all([
    getRoles(env, dbFilter),
    getUsers(env, sortBy, order, dbFilter),
    getHistory(env),
  ])

  return { rolesState, users, hist }
}

function readStored(key, fallback = '') {
  return globalThis.window === undefined ? fallback : localStorage.getItem(key) || fallback
}

function buildProdFilter(env, ip, port) {
  if (env !== 'prod') {
    return {}
  }

  return {
    ip: ip || '',
    port: port || '',
  }
}

function normalizeProdFilter(targets, filter) {
  if (!targets.length) {
    return { ip: '', port: '' }
  }

  if (filter.ip && filter.port && targets.some((target) => target.ip === filter.ip && target.port === filter.port)) {
    return filter
  }

  if (filter.ip) {
    const matchingTargets = targets.filter((target) => target.ip === filter.ip)
    if (matchingTargets.length) {
    return {
      ip: filter.ip,
      port: matchingTargets.some((target) => target.port === filter.port) ? filter.port : matchingTargets[0].port,
    }
    }
  }

  return {
    ip: targets[0].ip,
    port: targets[0].port,
  }
}

function firstMatchingPort(targets, ip, currentPort) {
  const ports = targets.filter((target) => target.ip === ip).map((target) => target.port)
  if (!ports.length) {
    return ''
  }
  if (ports.includes(currentPort)) {
    return currentPort
  }
  return ports[0]
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))]
}

function buildIpOptions(targets) {
  return uniqueValues(targets.map((target) => target.ip)).map((ip) => ({
    value: ip,
    label: ip,
  }))
}

function buildPortOptions(targets, ip) {
  return targets
    .filter((target) => !ip || target.ip === ip)
    .map((target) => ({
      value: target.port,
      label: target.port,
    }))
    .filter((option, index, items) => items.findIndex((item) => item.value === option.value && item.label === option.label) === index)
}

function filterUsers(users, query, sortBy, order) {
  const lower = query.trim().toLowerCase()
  const nextUsers = lower
    ? users.filter((user) => user.username.toLowerCase().includes(lower) || user.roles?.some((role) => role.toLowerCase().includes(lower)))
    : [...users]

  return sortFilteredUsers(nextUsers, sortBy, order)
}

function sortFilteredUsers(users, sortBy, order) {
  const sorted = [...users]
  sorted.sort((left, right) => compareUsers(left, right, sortBy, order))
  return sorted
}

function compareUsers(left, right, sortBy, order) {
  if (sortBy === 'name') {
    if (left.username === right.username) {
      return order === 'asc' ? left.roles.length - right.roles.length : right.roles.length - left.roles.length
    }
    return order === 'asc' ? left.username.localeCompare(right.username) : right.username.localeCompare(left.username)
  }

  if (left.roles.length === right.roles.length) {
    return order === 'asc' ? left.username.localeCompare(right.username) : right.username.localeCompare(left.username)
  }

  return order === 'asc' ? left.roles.length - right.roles.length : right.roles.length - left.roles.length
}