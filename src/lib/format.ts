export const SYMBOLS = [
  { symbol: 'BTCUSDT', base: 'BTC', name: 'Bitcoin', color: '#f7931a', seed: 48200 },
  { symbol: 'ETHUSDT', base: 'ETH', name: 'Ethereum', color: '#8a9cff', seed: 1474 },
  { symbol: 'SOLUSDT', base: 'SOL', name: 'Solana', color: '#14f195', seed: 58 },
  { symbol: 'BNBUSDT', base: 'BNB', name: 'BNB', color: '#f3ba2f', seed: 453 },
  { symbol: 'XRPUSDT', base: 'XRP', name: 'XRP', color: '#5b8cff', seed: 0.786 },
  { symbol: 'ADAUSDT', base: 'ADA', name: 'Cardano', color: '#0033ad', seed: 0.126 },
  { symbol: 'DOGEUSDT', base: 'DOGE', name: 'Dogecoin', color: '#c2a633', seed: 0.048 },
  { symbol: 'AVAXUSDT', base: 'AVAX', name: 'Avalanche', color: '#e84142', seed: 5.81 },
]

const QUOTE_SUFFIX = /(USDT|USDC|BUSD|USD|EUR|GBP|JPY|AUD|CAD|CHF)$/i

export function symbolMeta(symbol: string) {
  const known = SYMBOLS.find((s) => s.symbol === symbol)
  if (known) return known
  const base = symbol.replace(QUOTE_SUFFIX, '') || symbol
  return {
    symbol,
    base: base.slice(0, 6),
    name: symbol,
    color: '#8b98a5',
    seed: 1,
  }
}

export function fmtUsd(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '$0.00'
  const sign = n < 0 ? '-' : ''
  return `${sign}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export function fmtSignedUsd(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '$0.00'
  return `${n >= 0 ? '+' : '-'}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export function fmtNum(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function fmtPrice(n: number) {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (n >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

export function fmtPct(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '0.00%'
  return `${n >= 0 ? '+' : ''}${n.toFixed(digits)}%`
}

export function fmtCompact(n: number) {
  if (!Number.isFinite(n)) return '0'
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return n.toFixed(2)
}

export function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function fmtDateTime(ts: number | string) {
  const d = typeof ts === 'string' ? new Date(ts) : new Date(ts)
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function timeAgo(ts: number | string) {
  const t = typeof ts === 'string' ? new Date(ts).getTime() : ts
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 60) return `${Math.floor(s)}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function dayKey(ts = Date.now()) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

export function seeded(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function roe(side: 'long' | 'short', entry: number, mark: number, leverage: number) {
  const raw = ((mark - entry) / entry) * (side === 'long' ? 1 : -1)
  return raw * leverage * 100
}

export function directionOf(side: 'long' | 'short') {
  return side === 'long' ? 1 : -1
}
