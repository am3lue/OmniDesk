import type { Candle, PaperAccount, Quote, SignalItem } from '../types'
import { readMarket, type MarketRead } from './indicators'
import { metrics, priceOf } from './paper'
import { uid } from './format'

export const AUTO_KEY = 'omnidesk.automation.v1'
export const AUTO_EVENT_KEY = 'omnidesk.autoevents.v1'
export const AUTO_PENDING_KEY = 'omnidesk.autopending.v1'

export type AutoSource = 'signal' | 'agent'
export type AutoMode = 'auto' | 'review'
export type AutoStatus = 'filled' | 'queued' | 'blocked' | 'rejected' | 'closed'

export interface AutoProposal {
  id: string
  at: number
  source: AutoSource
  action: 'open' | 'close'
  symbol: string
  side: 'long' | 'short'
  accountId: string
  notional: number
  reason: string
  origin: string
  tp?: number
  sl?: number
  positionId?: string
  score?: number
}

export interface AutoEvent {
  id: string
  at: number
  source: AutoSource
  status: AutoStatus
  symbol: string
  side?: 'long' | 'short'
  account: string
  detail: string
  notional?: number
}

export interface SignalAutoRule {
  enabled: boolean
  /** Empty string means "follow the active account". */
  accountId: string
  minConfidence: number
  riskPct: number
  maxOpen: number
  maxDriftPct: number
  requireStop: boolean
  /** Also evaluate the 18 curated demo posts, not just pasted ones. */
  includeDemo: boolean
  /** If true, skip the entry drift check for demo signals (their entries are historical). */
  demoIgnoreDrift: boolean
  sources: SignalItem['source'][]
}

export interface AgentAutoRule {
  enabled: boolean
  accountId: string
  entryScore: number
  riskPct: number
  maxOpen: number
  cooldownMin: number
  symbols: string[]
}

export interface AutoSettings {
  killSwitch: boolean
  mode: AutoMode
  intervalSec: number
  signal: SignalAutoRule
  agent: AgentAutoRule
  /** Signal ids already acted on, so a static post is not traded twice. */
  handledSignals: string[]
  /** Last execution time per symbol, used as the agent re-entry cooldown. */
  lastEntry: Record<string, number>
  cycles: number
  opened: number
  closed: number
  blocked: number
}

export const AGENT_UNIVERSE = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT']

export function defaultAutoSettings(): AutoSettings {
  return {
    killSwitch: true,
    mode: 'auto',
    intervalSec: 10,
    signal: {
      enabled: true,
      accountId: '',
      minConfidence: 0.7,
      riskPct: 0.5,
      maxOpen: 2,
      maxDriftPct: 100,
      requireStop: true,
      includeDemo: true,
      demoIgnoreDrift: true,
      sources: ['telegram', 'whatsapp', 'webhook', 'manual'],
    },
    agent: {
      enabled: true,
      accountId: '',
      entryScore: 72,
      riskPct: 0.5,
      maxOpen: 2,
      cooldownMin: 30,
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
    },
    handledSignals: [],
    lastEntry: {},
    cycles: 0,
    opened: 0,
    closed: 0,
    blocked: 0,
  }
}

export function loadAutoSettings(): AutoSettings {
  const base = defaultAutoSettings()
  try {
    const raw = localStorage.getItem(AUTO_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<AutoSettings>
    return {
      ...base,
      ...parsed,
      signal: { ...base.signal, ...(parsed.signal ?? {}) },
      agent: { ...base.agent, ...(parsed.agent ?? {}) },
      handledSignals: Array.isArray(parsed.handledSignals) ? parsed.handledSignals : [],
      lastEntry: parsed.lastEntry ?? {},
    }
  } catch {
    return base
  }
}

export function saveAutoSettings(s: AutoSettings) {
  try {
    localStorage.setItem(AUTO_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

export function loadAutoEvents(): AutoEvent[] {
  try {
    const raw = localStorage.getItem(AUTO_EVENT_KEY)
    const parsed = raw ? (JSON.parse(raw) as AutoEvent[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveAutoEvents(events: AutoEvent[]) {
  try {
    localStorage.setItem(AUTO_EVENT_KEY, JSON.stringify(events.slice(0, 200)))
  } catch {
    /* ignore */
  }
}

export function loadPending(): AutoProposal[] {
  try {
    const raw = localStorage.getItem(AUTO_PENDING_KEY)
    const parsed = raw ? (JSON.parse(raw) as AutoProposal[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function savePending(list: AutoProposal[]) {
  try {
    localStorage.setItem(AUTO_PENDING_KEY, JSON.stringify(list.slice(0, 40)))
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Parsing helpers                                                     */
/* ------------------------------------------------------------------ */

/** Reads "92,450", "1.2345 – 1.2400" or "$3,120" as a number. */
export function parseLevel(raw: string | null | undefined): number | null {
  if (!raw) return null
  const cleaned = String(raw).replace(/,/g, '').replace(/[–—]/g, '-')
  const m = cleaned.match(/-?\d+(?:\.\d+)?/)
  if (!m) return null
  const n = Number(m[0])
  return Number.isFinite(n) && n > 0 ? n : null
}

const CRYPTO_BASES = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'AVAX', 'LINK', 'MATIC', 'DOT', 'LTC', 'TRX', 'TON', 'SUI', 'APT', 'ARB', 'OP', 'NEAR']

/**
 * Turns a signal pair into an exchange symbol. Only crypto pairs get the
 * USDT suffix; FX, metals and indices are returned as-is so the caller can
 * report "no feed" instead of inventing a market.
 */
export function normalizePair(raw: string | null | undefined): string | null {
  if (!raw) return null
  const compact = String(raw).replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  if (!compact) return null
  if (compact.endsWith('USDT')) return compact
  const base = compact.replace(/(USDC|BUSD|USD)$/, '')
  if (CRYPTO_BASES.includes(base)) return `${base}USDT`
  return compact
}

export function feedable(quotes: Record<string, Quote>) {
  return Object.keys(quotes).filter((s) => (quotes[s]?.price ?? 0) > 0)
}

export function agentAccount(rule: AgentAutoRule, accounts: PaperAccount[], activeId: string) {
  return accounts.find((a) => a.id === rule.accountId) ?? accounts.find((a) => a.id === activeId) ?? accounts[0]
}

export function signalAccount(rule: SignalAutoRule, accounts: PaperAccount[], activeId: string) {
  return accounts.find((a) => a.id === rule.accountId) ?? accounts.find((a) => a.id === activeId) ?? accounts[0]
}

export function autoPositionCount(account: PaperAccount, source: AutoSource) {
  return account.positions.filter((p) => p.origin === source).length
}

/**
 * Risk-first sizing: notional is derived from the distance to the stop, then
 * clamped by the account's per-trade risk, position cap and free margin.
 */
export function planNotional(
  account: PaperAccount,
  quotes: Record<string, Quote>,
  price: number,
  stop: number,
  riskPct: number,
) {
  if (!Number.isFinite(price) || price <= 0) return 0
  const m = metrics(account, quotes)
  const risk = Math.max(0, Math.min(riskPct, account.riskPerTradePct))
  const riskUsd = (m.equity * risk) / 100
  const perUnit = Math.abs(price - stop)
  let notional = perUnit > 0 ? (riskUsd / perUnit) * price : riskUsd * account.leverage
  const marginCap = Math.max(0, m.freeMargin) * account.leverage * 0.95
  const positionCap = (m.equity * account.maxPositionPct) / 100
  notional = Math.min(notional, marginCap, positionCap)
  return Number.isFinite(notional) ? Math.max(0, Math.floor(notional * 100) / 100) : 0
}

/* ------------------------------------------------------------------ */
/* Signal autopilot                                                    */
/* ------------------------------------------------------------------ */

export interface Candidate {
  proposal?: AutoProposal
  reason?: string
  /** true when the signal is a dead end and should not be retried. */
  terminal: boolean
  symbol?: string
  side?: 'long' | 'short'
}

export function signalCandidate(
  signal: SignalItem,
  rule: SignalAutoRule,
  account: PaperAccount,
  quotes: Record<string, Quote>,
  now = Date.now(),
): Candidate {
  if (signal.category !== 'trading_signal') return { reason: 'not a trading signal', terminal: true }
  if (signal.meta.status !== 'open') return { reason: `signal is ${signal.meta.status ?? 'resolved'}`, terminal: true }
  if (!rule.sources.includes(signal.source)) return { reason: `${signal.source} muted`, terminal: true }
  if (signal.meta.confidence < rule.minConfidence) {
    return {
      reason: `confidence ${Math.round(signal.meta.confidence * 100)}% < ${Math.round(rule.minConfidence * 100)}%`,
      terminal: true,
    }
  }
  const side = signal.meta.direction
  if (side !== 'long' && side !== 'short') return { reason: 'no direction', terminal: true }

  const symbol = normalizePair(signal.meta.pair)
  if (!symbol) return { reason: 'no pair', terminal: true }
  const mark = priceOf(quotes, symbol)
  if (!mark) return { reason: `no market feed for ${symbol}`, terminal: true, symbol, side }

  const signalEntry = parseLevel(signal.meta.entry)
  if (signalEntry && !rule.demoIgnoreDrift) {
    const drift = (Math.abs(mark - signalEntry) / signalEntry) * 100
    if (drift > rule.maxDriftPct) {
      return {
        reason: `price ${drift.toFixed(2)}% from signal entry (limit ${rule.maxDriftPct}%)`,
        terminal: false,
        symbol,
        side,
      }
    }
  }

  let stop = parseLevel(signal.meta.sl)
  if (stop !== null) {
    const wrongSide = side === 'long' ? stop >= mark : stop <= mark
    if (wrongSide) return { reason: 'stop already crossed by the market', terminal: true, symbol, side }
  }
  if (stop === null) {
    if (rule.requireStop) return { reason: 'signal has no stop', terminal: true, symbol, side }
    stop = side === 'long' ? mark * 0.985 : mark * 1.015
  }

  let target = parseLevel(signal.meta.tp[0])
  if (target !== null) {
    const wrongSide = side === 'long' ? target <= mark : target >= mark
    if (wrongSide) target = null
  }
  if (target === null) {
    const dist = Math.abs(mark - stop) * 2
    target = side === 'long' ? mark + dist : mark - dist
  }

  if (account.positions.some((p) => p.symbol === symbol)) {
    return { reason: `${symbol} already open on this account`, terminal: false, symbol, side }
  }
  if (autoPositionCount(account, 'signal') >= rule.maxOpen) {
    return { reason: `signal autopilot already holds ${rule.maxOpen} positions`, terminal: false, symbol, side }
  }

  const notional = planNotional(account, quotes, mark, stop, rule.riskPct)
  if (notional <= 0) return { reason: 'no free margin for the risk-based size', terminal: false, symbol, side }

  return {
    terminal: true,
    symbol,
    side,
    proposal: {
      id: uid('auto'),
      at: now,
      source: 'signal',
      action: 'open',
      symbol,
      side,
      accountId: account.id,
      notional,
      reason: `${signal.chat} · ${Math.round(signal.meta.confidence * 100)}% parser confidence`,
      origin: signal.id,
      tp: target,
      sl: stop,
    },
  }
}

/* ------------------------------------------------------------------ */
/* Agent autopilot                                                     */
/* ------------------------------------------------------------------ */

export interface AgentRead {
  symbol: string
  mark: number
  read: MarketRead
  action: 'open-long' | 'open-short' | 'hold' | 'close' | 'cooldown' | 'no-feed'
  reason: string
  proposal?: AutoProposal
}

export function agentReads(
  rule: AgentAutoRule,
  account: PaperAccount,
  quotes: Record<string, Quote>,
  history: Record<string, Candle[]>,
  lastEntry: Record<string, number>,
  now = Date.now(),
): AgentRead[] {
  return rule.symbols.map((symbol) => {
    const mark = priceOf(quotes, symbol)
    const read = readMarket(history[symbol] ?? [], mark)
    if (!mark) return { symbol, mark, read, action: 'no-feed' as const, reason: 'no market feed' }

    const pos = account.positions.find((p) => p.symbol === symbol)
    if (pos) {
      const flipped =
        (pos.side === 'long' && read.score < 50) || (pos.side === 'short' && read.score > 50)
      if (!flipped) {
        return { symbol, mark, read, action: 'hold' as const, reason: `holding ${pos.side} · score ${read.score}` }
      }
      return {
        symbol,
        mark,
        read,
        action: 'close' as const,
        reason: `score ${read.score} lost the ${pos.side} case`,
        proposal: {
          id: uid('auto'),
          at: now,
          source: 'agent',
          action: 'close',
          symbol,
          side: pos.side,
          accountId: account.id,
          notional: mark * pos.qty,
          reason: `agent exit · score ${read.score}`,
          origin: `agent:${pos.id}`,
          positionId: pos.id,
          score: read.score,
        },
      }
    }

    const want: 'long' | 'short' | null =
      read.score >= rule.entryScore ? 'long' : read.score <= 100 - rule.entryScore ? 'short' : null
    if (!want) {
      return {
        symbol,
        mark,
        read,
        action: 'hold' as const,
        reason: `score ${read.score} inside ±${100 - 2 * rule.entryScore} band`,
      }
    }

    const since = now - (lastEntry[symbol] ?? 0)
    if (since < rule.cooldownMin * 60_000) {
      const left = Math.ceil((rule.cooldownMin * 60_000 - since) / 60_000)
      return { symbol, mark, read, action: 'cooldown' as const, reason: `re-entry cooldown · ${left}m left` }
    }
    if (autoPositionCount(account, 'agent') >= rule.maxOpen) {
      return { symbol, mark, read, action: 'hold' as const, reason: `agent holds ${rule.maxOpen} positions` }
    }

    const stop = read.plan.stop
    const target = read.plan.target
    const notional = planNotional(account, quotes, mark, stop, rule.riskPct)
    if (notional <= 0) {
      return { symbol, mark, read, action: 'hold' as const, reason: 'no free margin for the risk-based size' }
    }

    return {
      symbol,
      mark,
      read,
      action: want === 'long' ? ('open-long' as const) : ('open-short' as const),
      reason: `${read.trend} · score ${read.score} · ${read.plan.rr.toFixed(2)}R`,
      proposal: {
        id: uid('auto'),
        at: now,
        source: 'agent',
        action: 'open',
        symbol,
        side: want,
        accountId: account.id,
        notional,
        reason: `${read.trend} score ${read.score} · ${read.volatility} volatility`,
        origin: `agent:${symbol}`,
        tp: target,
        sl: stop,
        score: read.score,
      },
    }
  })
}
