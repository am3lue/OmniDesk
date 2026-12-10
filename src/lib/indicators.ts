import type { Candle } from '../types'

export function sma(values: number[], period: number) {
  if (values.length < period) return null
  const slice = values.slice(-period)
  return slice.reduce((a, b) => a + b, 0) / period
}

export function ema(values: number[], period: number) {
  if (values.length < period) return null
  const k = 2 / (period + 1)
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period
  for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k)
  return e
}

export function rsi(values: number[], period = 14) {
  if (values.length <= period) return null
  let gain = 0
  let loss = 0
  for (let i = values.length - period; i < values.length; i++) {
    const d = values[i] - values[i - 1]
    if (d >= 0) gain += d
    else loss -= d
  }
  const avgGain = gain / period
  const avgLoss = loss / period
  if (avgLoss === 0) return 100
  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

export function atr(candles: Candle[], period = 14) {
  if (candles.length <= period) return null
  let sum = 0
  for (let i = candles.length - period; i < candles.length; i++) {
    const c = candles[i]
    const prev = candles[i - 1]
    const tr = Math.max(c.h - c.l, Math.abs(c.h - prev.c), Math.abs(c.l - prev.c))
    sum += tr
  }
  return sum / period
}

export function macd(values: number[]) {
  const fast = ema(values, 12)
  const slow = ema(values, 26)
  if (fast === null || slow === null) return null
  return fast - slow
}

export function bollinger(values: number[], period = 20, mult = 2) {
  const mid = sma(values, period)
  if (mid === null) return null
  const slice = values.slice(-period)
  const variance = slice.reduce((a, b) => a + (b - mid) ** 2, 0) / period
  const sd = Math.sqrt(variance)
  return { mid, upper: mid + mult * sd, lower: mid - mult * sd, width: (2 * mult * sd) / mid }
}

export interface MarketRead {
  trend: 'bullish' | 'bearish' | 'neutral'
  bias: string
  rsi: number | null
  atr: number | null
  atrPct: number | null
  ema20: number | null
  ema50: number | null
  sma200: number | null
  macd: number | null
  bb: ReturnType<typeof bollinger>
  support: number
  resistance: number
  volatility: 'low' | 'normal' | 'high'
  score: number
  plan: {
    side: 'long' | 'short' | 'flat'
    entry: number
    stop: number
    target: number
    rr: number
    sizeHint: string
  }
}

export function readMarket(candles: Candle[], price: number): MarketRead {
  const closes = candles.map((c) => c.c)
  const e20 = ema(closes, 20)
  const e50 = ema(closes, 50)
  const s200 = sma(closes, 200)
  const r = rsi(closes, 14)
  const a = atr(candles, 14)
  const m = macd(closes)
  const bb = bollinger(closes, 20, 2)
  const recent = candles.slice(-80)
  const support = recent.length ? Math.min(...recent.map((c) => c.l)) : price
  const resistance = recent.length ? Math.max(...recent.map((c) => c.h)) : price
  const atrPct = a && price ? (a / price) * 100 : null

  let score = 50
  if (e20 && e50) score += e20 > e50 ? 14 : -14
  if (e50 && s200) score += e50 > s200 ? 10 : -10
  if (m !== null) score += m > 0 ? 8 : -8
  if (r !== null) score += r > 55 ? 6 : r < 45 ? -6 : 0
  score = Math.max(4, Math.min(96, Math.round(score)))
  const trend = score >= 62 ? 'bullish' : score <= 38 ? 'bearish' : 'neutral'

  const dist = a ?? price * 0.01
  const side: 'long' | 'short' | 'flat' = trend === 'bullish' ? 'long' : trend === 'bearish' ? 'short' : 'flat'
  const entry = price
  const stop = side === 'long' ? price - dist * 1.6 : price + dist * 1.6
  const target = side === 'long' ? price + dist * 2.6 : price - dist * 2.6
  const rr = side === 'flat' ? 0 : Math.abs(target - entry) / Math.abs(entry - stop)

  return {
    trend,
    bias:
      trend === 'bullish'
        ? 'Structure and momentum lean long; buy pullbacks into demand.'
        : trend === 'bearish'
          ? 'Structure and momentum lean short; sell rallies into supply.'
          : 'No clean edge. The model would stand aside until the range resolves.',
    rsi: r,
    atr: a,
    atrPct,
    ema20: e20,
    ema50: e50,
    sma200: s200,
    macd: m,
    bb,
    support,
    resistance,
    volatility: atrPct === null ? 'normal' : atrPct > 2.2 ? 'high' : atrPct < 0.7 ? 'low' : 'normal',
    score,
    plan: {
      side,
      entry,
      stop,
      target,
      rr,
      sizeHint: 'Risk 0.5% of equity; floor size to the exchange step and cap notional at 20% of free margin.',
    },
  }
}
