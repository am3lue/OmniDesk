import type { SignalItem, SignalMeta } from '../types'
import { uid } from './format'

const BASES = [
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'AVAX', 'LINK', 'MATIC',
  'DOT', 'LTC', 'TRX', 'TON', 'SUI', 'APT', 'ARB', 'OP', 'NEAR',
  'XAU', 'XAG', 'GOLD', 'SILVER', 'OIL', 'CRUDE', 'WTI',
  'EUR', 'GBP', 'USD', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD',
  'NIFTY', 'SENSEX', 'BANKNIFTY', 'US30', 'NAS100', 'SPX', 'DAX',
]

const QUOTES = ['USDT', 'USDC', 'BUSD', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF']

function detectPair(text: string): string | null {
  const upper = text.toUpperCase()
  const compact = upper.replace(/[^A-Z0-9/]/g, '')
  for (const q of QUOTES) {
    for (const b of BASES) {
      if (compact.includes(b + q)) return b + q
    }
  }
  const slash = upper.match(/\b([A-Z]{3,6})\s*\/\s*([A-Z]{3,6})\b/)
  if (slash && (BASES.includes(slash[1]) || BASES.includes(slash[2]))) {
    return `${slash[1]}/${slash[2]}`
  }
  const token = upper.match(/\b(BTC|ETH|SOL|BNB|XRP|XAUUSD|XAGUSD|EURUSD|GBPUSD|USDJPY|NIFTY|SENSEX|GOLD|SILVER|US30|NAS100)\b/)
  return token ? token[1] : null
}

function firstNumber(text: string, patterns: RegExp[]): string | null {
  for (const re of patterns) {
    const m = text.match(re)
    if (m) {
      const v = (m[1] ?? '').trim().replace(/\s+/g, ' ')
      if (v) return v
    }
  }
  return null
}

export function parseSignal(raw: string): { meta: SignalMeta; paired: boolean } {
  const text = raw || ''
  const lower = text.toLowerCase()
  const hitMatch = lower.match(/(target\s*\d*|tp\s*\d*|hit\s*target|target\s*achieved)\s*hit|tp\s*\d*\s*(?:hit|✅)|target\s*achieved|booked/i)
  const stopped = /(sl|stop\s*loss)\s*(?:hit|✅)|stopped\s*out/i.test(lower) && !hitMatch
  const partial = /(tp\s*\d*\s*hit|target\s*\d*\s*hit|booked|secured)/i.test(lower)
  const watch = /(watching|waiting|no entry|alerts? set|not chasing|watch)/i.test(lower)

  const pair = detectPair(text)
  const direction: SignalMeta['direction'] = /\b(short|sell)\b/i.test(text)
    ? 'short'
    : /\b(long|buy)\b/i.test(text)
      ? 'long'
      : 'neutral'

  const entry = firstNumber(text, [
    /entry\s*[:=]?\s*([0-9][0-9,.\s–-]{1,22})/i,
    /(?:buy|sell)\s*(?:at|@|above|below)?\s*([0-9][0-9,.\s–-]{1,22})/i,
    /long\s*([0-9][0-9,.\s–-]{1,22})/i,
    /short\s*([0-9][0-9,.\s–-]{1,22})/i,
  ])
  const sl = firstNumber(text, [
    /(?:sl|stop\s*loss|stoploss)\s*[:=]?\s*([0-9][0-9,.\s–-]{1,22})/i,
  ])
  const tp: string[] = []
  const tpRe = /(?:tp|target)\s*(?:\d{1,2}\s*)?[:=]?\s*([0-9][0-9,.\s–-]{1,20})/gi
  let m: RegExpExecArray | null
  while ((m = tpRe.exec(text)) !== null) {
    const v = m[1].trim().replace(/\s+/g, ' ')
    if (v && !tp.includes(v)) tp.push(v)
  }

  const confidenceBase = 0.42
  const confidence = Math.min(
    0.98,
    confidenceBase +
      (pair ? 0.16 : 0) +
      (entry ? 0.14 : 0) +
      (tp.length ? 0.1 : 0) +
      (sl ? 0.14 : 0) +
      (hitMatch || stopped ? 0.06 : 0),
  )

  const status: SignalMeta['status'] = stopped
    ? 'stopped'
    : watch && !entry
      ? 'watch'
      : hitMatch && partial
        ? 'partial'
        : partial
          ? 'partial'
          : hitMatch
            ? 'closed'
            : 'open'

  return {
    paired: Boolean(pair && (entry || tp.length || sl)),
    meta: {
      pair,
      direction,
      entry,
      tp,
      sl,
      status,
      hit: hitMatch ? (hitMatch[0] || 'TP').toUpperCase() : stopped ? 'SL' : null,
      confidence,
    },
  }
}

export function signalFromText(text: string, chat = 'Manual paste', source: SignalItem['source'] = 'manual'): SignalItem {
  const { meta } = parseSignal(text)
  return {
    id: uid('sig'),
    source,
    chat,
    sender: 'You',
    category: 'trading_signal',
    text: text.trim(),
    meta,
    createdAt: new Date().toISOString(),
    local: true,
  }
}

export function signalStats(items: SignalItem[]) {
  const total = items.length
  const open = items.filter((s) => s.meta.status === 'open').length
  const partial = items.filter((s) => s.meta.status === 'partial').length
  const hits = items.filter((s) => s.meta.hit && s.meta.hit !== 'SL').length
  const stopped = items.filter((s) => s.meta.status === 'stopped').length
  const resolved = hits + stopped
  return { total, open, partial, hits, stopped, hitRate: resolved ? (hits / resolved) * 100 : 0 }
}
