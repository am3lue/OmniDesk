import type { AppSettings, PaperAccount } from '../types'

const KEY = 'omnidesk.v1'

export const DEFAULT_SETTINGS: AppSettings = {
  source: 'auto',
  refreshMs: 5000,
  confirmTrades: true,
  compact: false,
  defaultBalance: 10000,
  defaultLeverage: 5,
  defaultFeeBps: 4,
  showSimulated: true,
}

export interface Persisted {
  accounts: PaperAccount[]
  activeId: string
  settings: AppSettings
}

export function loadPersisted(): Persisted | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Persisted>
    if (!Array.isArray(parsed.accounts)) return null
    return {
      accounts: parsed.accounts,
      activeId: parsed.activeId ?? parsed.accounts[0]?.id ?? '',
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    }
  } catch {
    return null
  }
}

export function savePersisted(data: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    /* storage full or blocked */
  }
}

export function clearPersisted() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
