import type { Candle, Quote, DataSource } from '../types'
import { SYMBOLS, seeded } from './format'

const BINANCE = 'https://api.binance.com'
const WS = 'wss://stream.binance.com:9443/stream?streams='

const simState = new Map<string, { price: number; high: number; low: number; change: number; volume: number }>()
for (const s of SYMBOLS) {
  simState.set(s.symbol, { price: s.seed, high: s.seed * 1.018, low: s.seed * 0.982, change: 0.4, volume: 1 })
}

const drift = new Map<string, number>()

export function isSimulated(source: Quote['source']) {
  return source === 'sim'
}

export function simTick(symbol: string): Quote {
  const meta = SYMBOLS.find((s) => s.symbol === symbol) ?? SYMBOLS[0]
  const st = simState.get(symbol) ?? {
    price: meta.seed,
    high: meta.seed * 1.018,
    low: meta.seed * 0.982,
    change: 0.4,
    volume: 1,
  }
  const d = drift.get(symbol) ?? 0
  const impulse = (Math.random() - 0.5) * 0.0025 + d * 0.00012
  drift.set(symbol, d * 0.985 + (Math.random() - 0.5) * 0.2)
  const price = Math.max(0.00001, st.price * (1 + impulse))
  const change = ((price - meta.seed) / meta.seed) * 100
  const high = Math.max(st.high, price)
  const low = Math.min(st.low, price)
  const volume = st.volume + Math.random() * 0.02
  simState.set(symbol, { price, high, low, change, volume })
  return {
    symbol,
    price,
    changePct: change,
    high,
    low,
    volume: volume * 1_000_000,
    updatedAt: Date.now(),
    source: 'sim',
  }
}

export function simQuotes(): Record<string, Quote> {
  const out: Record<string, Quote> = {}
  for (const s of SYMBOLS) out[s.symbol] = simTick(s.symbol)
  return out
}

export async function fetchQuotes(source: DataSource): Promise<Record<string, Quote>> {
  if (source === 'sim') return simQuotes()
  try {
    const symbols = JSON.stringify(SYMBOLS.map((s) => s.symbol))
    const res = await fetch(`${BINANCE}/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbols)}`, {
      signal: AbortSignal.timeout(4500),
    })
    if (!res.ok) throw new Error('ticker failed')
    const rows = (await res.json()) as Array<{
      symbol: string
      lastPrice: string
      priceChangePercent: string
      highPrice: string
      lowPrice: string
      quoteVolume: string
    }>
    const out: Record<string, Quote> = {}
    for (const r of rows) {
      out[r.symbol] = {
        symbol: r.symbol,
        price: Number(r.lastPrice),
        changePct: Number(r.priceChangePercent),
        high: Number(r.highPrice),
        low: Number(r.lowPrice),
        volume: Number(r.quoteVolume),
        updatedAt: Date.now(),
        source: 'live',
      }
    }
    if (!Object.keys(out).length) throw new Error('empty ticker')
    return out
  } catch {
    return simQuotes()
  }
}

export function subscribeQuotes(
  onQuotes: (quotes: Record<string, Quote>) => void,
  onStatus?: (live: boolean) => void,
): () => void {
  let ws: WebSocket | null = null
  let lastEmit = 0
  const buffer: Record<string, Quote> = {}

  try {
    const streams = SYMBOLS.map((s) => `${s.symbol.toLowerCase()}@ticker`).join('/')
    ws = new WebSocket(WS + streams)
    ws.onopen = () => onStatus?.(true)
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string)
        const d = msg.data
        if (!d || !d.s) return
        const prev = buffer[d.s]
        buffer[d.s] = {
          symbol: d.s,
          price: Number(d.c),
          changePct: Number(d.P),
          high: Number(d.h),
          low: Number(d.l),
          volume: Number(d.q),
          updatedAt: Date.now(),
          source: 'live',
        }
        if (!prev) return
        const now = Date.now()
        if (now - lastEmit > 900) {
          lastEmit = now
          onQuotes({ ...buffer })
        }
      } catch {
        /* ignore malformed frame */
      }
    }
    ws.onerror = () => onStatus?.(false)
    ws.onclose = () => onStatus?.(false)
  } catch {
    onStatus?.(false)
  }

  return () => {
    if (ws && ws.readyState <= WebSocket.OPEN) ws.close()
  }
}

function syntheticCandles(symbol: string, limit: number, intervalMs: number): Candle[] {
  const meta = SYMBOLS.find((s) => s.symbol === symbol) ?? SYMBOLS[0]
  const rand = seeded(meta.seed + limit)
  let p = meta.seed * 0.94
  const now = Date.now()
  const out: Candle[] = []
  for (let i = 0; i < limit; i++) {
    const drift = (rand() - 0.47) * 0.012
    const open = p
    const close = Math.max(0.00001, open * (1 + drift))
    const high = Math.max(open, close) * (1 + rand() * 0.004)
    const low = Math.min(open, close) * (1 - rand() * 0.004)
    out.push({
      t: now - (limit - i) * intervalMs,
      o: open,
      h: high,
      l: low,
      c: close,
      v: rand() * 1000,
    })
    p = close
  }
  return out
}

const INTERVAL_MS: Record<string, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
}

// Klines change slowly relative to a scan. Cache live responses briefly so the
// scanner, desk and backtest tabs do not refetch the same candles over and over.
const KLINE_TTL_MS: Record<string, number> = {
  '1m': 20_000,
  '5m': 40_000,
  '15m': 60_000,
  '30m': 90_000,
  '1h': 120_000,
  '4h': 300_000,
  '1d': 600_000,
}

const klineCache = new Map<string, { at: number; data: Candle[] }>()
const klineInflight = new Map<string, Promise<Candle[]>>()
let feedDownUntil = 0

export function clearKlineCache() {
  klineCache.clear()
  klineInflight.clear()
  feedDownUntil = 0
}

export async function fetchKlines(
  symbol: string,
  interval = '1h',
  limit = 168,
  source: DataSource = 'auto',
): Promise<Candle[]> {
  if (source === 'sim') return syntheticCandles(symbol, limit, INTERVAL_MS[interval] ?? 3_600_000)

  // If a recent request failed (geo-block, offline, timeout), stop paying the
  // 4.5s timeout for every symbol in a scan. Re-probe the feed after a minute.
  if (Date.now() < feedDownUntil) {
    return syntheticCandles(symbol, limit, INTERVAL_MS[interval] ?? 3_600_000)
  }

  const key = `${symbol}:${interval}:${limit}`
  const cached = klineCache.get(key)
  const ttl = KLINE_TTL_MS[interval] ?? 120_000
  if (cached && Date.now() - cached.at < ttl) return cached.data

  const pending = klineInflight.get(key)
  if (pending) return pending

  const request = (async () => {
    try {
      const res = await fetch(
        `${BINANCE}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
        { signal: AbortSignal.timeout(4500) },
      )
      if (!res.ok) throw new Error('klines failed')
      const rows = (await res.json()) as unknown[][]
      const candles = rows.map((r) => ({
        t: Number(r[0]),
        o: Number(r[1]),
        h: Number(r[2]),
        l: Number(r[3]),
        c: Number(r[4]),
        v: Number(r[5]),
      }))
      if (!candles.length) throw new Error('empty klines')
      klineCache.set(key, { at: Date.now(), data: candles })
      return candles
    } catch {
      // Network failure (geo-block, offline, timeout) — fall back to the
      // seeded random walk so the desk still renders a usable chart.
      feedDownUntil = Date.now() + 60_000
      return syntheticCandles(symbol, limit, INTERVAL_MS[interval] ?? 3_600_000)
    } finally {
      klineInflight.delete(key)
    }
  })()

  klineInflight.set(key, request)
  return request
}

export interface DepthLevel {
  price: number
  qty: number
  total: number
}

export function simulatedDepth(price: number, side: 'bids' | 'asks', levels = 12): DepthLevel[] {
  const out: DepthLevel[] = []
  let total = 0
  for (let i = 0; i < levels; i++) {
    const step = price * (0.00018 + i * 0.00006)
    const p = side === 'bids' ? price - step : price + step
    const qty = (0.4 + Math.random() * 5.5) * (1 + i * 0.14)
    total += qty
    out.push({ price: p, qty, total })
  }
  return out
}

export function simulatedTrade(price: number) {
  return {
    id: `${Date.now()}_${Math.random()}`,
    price: price * (1 + (Math.random() - 0.5) * 0.0003),
    qty: 0.002 + Math.random() * 0.9,
    side: Math.random() > 0.48 ? ('buy' as const) : ('sell' as const),
    at: Date.now(),
  }
}
