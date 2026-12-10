// Client-side API wrapper for Turso endpoints
// All calls go through Vercel Edge Functions (secrets never in client bundle)

const API_BASE = '/api'

interface ApiError extends Error {
  status?: number
  data?: any
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    credentials: 'include', // Include cookies for session
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }))
    const err = new Error(error.error || `HTTP ${res.status}`) as ApiError
    err.status = res.status
    err.data = error
    throw err
  }

  if (res.status === 204) return null as T
  return res.json()
}

// Auth API
export const authApi = {
  me: () => apiRequest<{ user: { id: string; email: string } }>('/auth'),
  
  register: (email: string, password: string) => 
    apiRequest<{ user: { id: string; email: string } }>('/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'register', email, password }),
    }),
  
  login: (email: string, password: string) =>
    apiRequest<{ user: { id: string; email: string } }>('/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', email, password }),
    }),
  
  logout: () => apiRequest<{ success: boolean }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'logout' }),
  }),
}

// API Keys
export const apiKeysApi = {
  list: () => apiRequest<{ keys: Array<{
    id: string
    exchange: string
    name: string
    permissions: string
    is_active: number
    created_at: number
  }> }>('/turso/keys'),
  
  create: (data: { 
    exchange: string
    name: string
    apiKey: string
    apiSecret: string
    passphrase?: string
    permissions?: string
  }) => apiRequest<{ id: string }>('/turso/keys', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  
  delete: (id: string) => apiRequest<{ success: boolean }>(`/turso/keys?id=${id}`, {
    method: 'DELETE',
  }),
}

// Trades
export const tradesApi = {
  list: () => apiRequest<{ trades: Array<{
    id: string
    symbol: string
    side: string
    qty: number
    price: number
    exit_price: number | null
    fee: number
    pnl: number
    status: string
    strategy_id: string | null
    entry_time: number
    exit_time: number | null
    created_at: number
  }> }>('/turso/trades'),
  
  create: (data: {
    symbol: string
    side: 'long' | 'short'
    qty: number
    price: number
    fee: number
    pnl?: number
    status: string
    strategyId?: string
    apiKeyId?: string
  }) => apiRequest<{ id: string }>('/turso/trades', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
}

// Strategies
export const strategiesApi = {
  list: () => apiRequest<{ strategies: Array<{
    id: string
    name: string
    description: string
    graph: any
    timeframe: string
    symbols: string[]
    created_at: number
    updated_at: number
  }> }>('/turso/strategies'),
  
  create: (data: {
    name: string
    description?: string
    graph: any
    timeframe?: string
    symbols?: string[]
  }) => apiRequest<{ id: string }>('/turso/strategies', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  
  update: (id: string, data: {
    name?: string
    description?: string
    graph?: any
    timeframe?: string
    symbols?: string[]
  }) => apiRequest<{ success: boolean }>(`/turso/strategies?id=${id}`, {
    method: 'PUT',
    body: JSON.stringify({ id, ...data }),
  }),
  
  delete: (id: string) => apiRequest<{ success: boolean }>(`/turso/strategies?id=${id}`, {
    method: 'DELETE',
  }),
}

// Backtests
export const backtestsApi = {
  list: () => apiRequest<{ backtests: Array<{
    id: string
    name: string
    config: any
    summary: any
    created_at: number
  }> }>('/turso/backtests'),
  
  create: (data: {
    name: string
    strategyId?: string
    config: any
    summary: any
    trades: any[]
    equityCurve: [number, number][]
  }) => apiRequest<{ id: string }>('/turso/backtests', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
}

export { apiRequest }