import type {
  AccountMetrics,
  OrderOrigin,
  PaperAccount,
  PaperFill,
  PaperOrder,
  PaperPosition,
  Quote,
  Side,
} from '../types'
import { clamp, dayKey, directionOf, uid } from './format'

export interface AccountInput {
  name: string
  startingBalance: number
  leverage: number
  marginMode: 'isolated' | 'cross'
  feeBps: number
  slippageBps: number
  defaultSymbol: string
  maxPositionPct: number
  riskPerTradePct: number
  dailyLossLimitPct: number
}

export interface OrderInput {
  symbol: string
  side: Side
  type: 'market' | 'limit'
  sizeMode: 'notional' | 'qty'
  size: number
  limit?: number
  tp?: number
  sl?: number
  origin?: OrderOrigin
  note?: string
}

export function newAccount(input: AccountInput): PaperAccount {
  const now = Date.now()
  return {
    id: uid('acct'),
    name: input.name.trim() || 'Paper account',
    createdAt: now,
    startingBalance: input.startingBalance,
    balance: input.startingBalance,
    leverage: input.leverage,
    marginMode: input.marginMode,
    feeBps: input.feeBps,
    slippageBps: input.slippageBps,
    defaultSymbol: input.defaultSymbol,
    maxPositionPct: input.maxPositionPct,
    riskPerTradePct: input.riskPerTradePct,
    dailyLossLimitPct: input.dailyLossLimitPct,
    positions: [],
    orders: [],
    fills: [],
    dayKey: dayKey(now),
    dayStartEquity: input.startingBalance,
    equityCurve: [{ t: now, v: input.startingBalance }],
  }
}

export function priceOf(quotes: Record<string, Quote>, symbol: string) {
  return quotes[symbol]?.price ?? 0
}

export function metrics(account: PaperAccount, quotes: Record<string, Quote>): AccountMetrics {
  let unrealized = 0
  let marginUsed = 0
  let exposure = 0
  for (const p of account.positions) {
    const mark = priceOf(quotes, p.symbol) || p.entry
    unrealized += (mark - p.entry) * p.qty * directionOf(p.side)
    marginUsed += p.margin
    exposure += mark * p.qty
  }
  const equity = account.balance + unrealized
  const freeMargin = equity - marginUsed
  const marginLevel = marginUsed > 0 ? (equity / marginUsed) * 100 : 0
  const dayPnlPct = account.dayStartEquity ? ((equity - account.dayStartEquity) / account.dayStartEquity) * 100 : 0
  return {
    balance: account.balance,
    equity,
    unrealized,
    marginUsed,
    freeMargin,
    marginLevel,
    exposure,
    dayPnlPct,
    openCount: account.positions.length,
  }
}

export function liquidationPrice(p: PaperPosition) {
  const buffer = 0.005
  return p.side === 'long'
    ? p.entry * (1 - 1 / p.leverage + buffer)
    : p.entry * (1 + 1 / p.leverage - buffer)
}

function appendFill(account: PaperAccount, fill: PaperFill): PaperAccount {
  return { ...account, fills: [fill, ...account.fills].slice(0, 250) }
}

function pushEquity(account: PaperAccount, value: number, now: number): PaperAccount {
  const last = account.equityCurve[account.equityCurve.length - 1]
  if (last && now - last.t < 8000) return account
  const curve = [...account.equityCurve, { t: now, v: value }].slice(-260)
  return { ...account, equityCurve: curve }
}

function validateTpSl(side: Side, entry: number, tp?: number, sl?: number): string | null {
  if (tp !== undefined && Number.isFinite(tp)) {
    if (side === 'long' && tp <= entry) return 'Take profit must be above entry for a long.'
    if (side === 'short' && tp >= entry) return 'Take profit must be below entry for a short.'
  }
  if (sl !== undefined && Number.isFinite(sl)) {
    if (side === 'long' && sl >= entry) return 'Stop loss must be below entry for a long.'
    if (side === 'short' && sl <= entry) return 'Stop loss must be above entry for a short.'
  }
  return null
}

function openAt(
  account: PaperAccount,
  input: OrderInput,
  price: number,
  quotes: Record<string, Quote>,
  now: number,
  note: string,
  origin?: OrderOrigin,
): { account: PaperAccount; error?: string } {
  if (!Number.isFinite(price) || price <= 0) return { account, error: 'No mark price for this symbol yet.' }
  const qty = input.sizeMode === 'notional' ? input.size / price : input.size
  if (!Number.isFinite(qty) || qty <= 0) return { account, error: 'Enter a size greater than zero.' }
  if (account.positions.some((p) => p.symbol === input.symbol)) {
    return { account, error: `You already have a ${input.symbol} position. Close it first.` }
  }

  const notional = qty * price
  const margin = notional / account.leverage
  const fee = (notional * account.feeBps) / 10_000
  const m = metrics(account, quotes)
  const equity = m.equity
  if (notional > equity * (account.maxPositionPct / 100)) {
    return {
      account,
      error: `Risk guard: notional ${notional.toFixed(2)} exceeds ${account.maxPositionPct}% of equity.`,
    }
  }
  if (margin + fee > m.freeMargin + 0.0001) {
    return { account, error: 'Insufficient free margin for this size at the current leverage.' }
  }

  const slip = (account.slippageBps / 10_000) * directionOf(input.side)
  const entry = price * (1 + slip)
  const tpSlError = validateTpSl(input.side, entry, input.tp, input.sl)
  if (tpSlError) return { account, error: tpSlError }

  // The per-trade risk setting must actually gate sizing when a stop is set.
  if (input.sl && input.sl > 0 && account.riskPerTradePct > 0) {
    const riskCash = Math.abs(entry - input.sl) * qty
    const riskCap = equity * (account.riskPerTradePct / 100)
    if (riskCash > riskCap + 0.01) {
      return {
        account,
        error: `Risk guard: stop distance risks ${riskCash.toFixed(2)} USDT, above the ${account.riskPerTradePct}% per-trade cap (${riskCap.toFixed(2)} USDT). Reduce size or tighten the stop.`,
      }
    }
  }

  const position: PaperPosition = {
    id: uid('pos'),
    symbol: input.symbol,
    side: input.side,
    qty,
    entry,
    leverage: account.leverage,
    margin,
    openedAt: now,
    tp: input.tp,
    sl: input.sl,
    feePaid: fee,
    origin,
  }
  const balance = account.balance - fee
  let next: PaperAccount = {
    ...account,
    balance,
    positions: [...account.positions, position],
    orders: account.orders.filter((o) => o.symbol !== input.symbol || o.side !== input.side),
  }
  next = appendFill(next, {
    id: uid('fill'),
    symbol: input.symbol,
    side: input.side,
    action: 'open',
    qty,
    price: entry,
    pnl: 0,
    fee,
    at: now,
    note,
    origin,
  })
  next = pushEquity(next, balance, now)
  return { account: next }
}

export function placeOrder(
  account: PaperAccount,
  input: OrderInput,
  quotes: Record<string, Quote>,
): { account: PaperAccount; error?: string; message?: string } {
  const m = metrics(account, quotes)
  if (account.dayStartEquity && m.equity <= account.dayStartEquity * (1 - account.dailyLossLimitPct / 100)) {
    return {
      account,
      error: `Daily loss guard active (${m.dayPnlPct.toFixed(2)}%). New orders are blocked until the next session.`,
    }
  }
  if (account.positions.some((p) => p.symbol === input.symbol)) {
    return { account, error: `You already have a ${input.symbol} position. Close it first.` }
  }
  if (!Number.isFinite(input.size) || input.size <= 0) return { account, error: 'Enter a size greater than zero.' }

  const mark = priceOf(quotes, input.symbol)
  if (input.type === 'limit') {
    const limit = input.limit
    if (!limit || limit <= 0) return { account, error: 'Enter a valid limit price.' }
    if (!mark) return { account, error: 'No mark price for this symbol yet.' }
    const qty = input.sizeMode === 'notional' ? input.size / limit : input.size
    if (qty <= 0) return { account, error: 'Enter a size greater than zero.' }
    const tpSlError = validateTpSl(input.side, limit, input.tp, input.sl)
    if (tpSlError) return { account, error: tpSlError }
    if (input.side === 'long' && limit > mark) return { account, error: 'A buy limit must be below the current mark.' }
    if (input.side === 'short' && limit < mark) return { account, error: 'A sell limit must be above the current mark.' }
    const order: PaperOrder = {
      id: uid('ord'),
      symbol: input.symbol,
      side: input.side,
      type: 'limit',
      qty,
      limit,
      leverage: account.leverage,
      createdAt: Date.now(),
      tp: input.tp,
      sl: input.sl,
      origin: input.origin,
    }
    return {
      account: { ...account, orders: [order, ...account.orders] },
      message: `Limit ${input.side} queued at ${limit}.`,
    }
  }

  const res = openAt(account, input, mark, quotes, Date.now(), input.note ?? 'market', input.origin)
  if (res.error) return res
  return { account: res.account, message: `${input.side === 'long' ? 'Long' : 'Short'} opened at market.` }
}

export function cancelOrder(account: PaperAccount, id: string): PaperAccount {
  return { ...account, orders: account.orders.filter((o) => o.id !== id) }
}

export type CloseReason = 'manual' | 'TP' | 'SL' | 'liquidation' | 'auto-signal' | 'auto-agent'

export function closePosition(
  account: PaperAccount,
  id: string,
  quotes: Record<string, Quote>,
  reason: CloseReason = 'manual',
): { account: PaperAccount; error?: string } {
  const p = account.positions.find((x) => x.id === id)
  if (!p) return { account, error: 'Position not found.' }
  const mark = priceOf(quotes, p.symbol) || p.entry
  const slip = (account.slippageBps / 10_000) * -directionOf(p.side)
  const px = mark * (1 + slip)
  const pnl = (px - p.entry) * p.qty * directionOf(p.side)
  const fee = (px * p.qty * account.feeBps) / 10_000
  const now = Date.now()
  let next: PaperAccount = {
    ...account,
    balance: account.balance + pnl - fee,
    positions: account.positions.filter((x) => x.id !== id),
  }
  next = appendFill(next, {
    id: uid('fill'),
    symbol: p.symbol,
    side: p.side,
    action: reason === 'liquidation' ? 'liquidation' : 'close',
    qty: p.qty,
    price: px,
    pnl,
    fee,
    at: now,
    note: reason,
    origin: reason === 'auto-signal' ? 'signal' : reason === 'auto-agent' ? 'agent' : p.origin,
  })
  next = pushEquity(next, next.balance, now)
  return { account: next }
}

export function closeAll(account: PaperAccount, quotes: Record<string, Quote>) {
  let next = account
  for (const p of account.positions) {
    next = closePosition(next, p.id, quotes).account
  }
  return next
}

function executeLimit(
  account: PaperAccount,
  order: PaperOrder,
  quotes: Record<string, Quote>,
  now: number,
  price: number,
): PaperAccount {
  const res = openAt(
    account,
    {
      symbol: order.symbol,
      side: order.side,
      type: 'market',
      sizeMode: 'qty',
      size: order.qty,
      tp: order.tp,
      sl: order.sl,
      origin: order.origin,
    },
    price,
    quotes,
    now,
    'limit',
    order.origin,
  )
  if (res.error) return account
  return { ...res.account, orders: res.account.orders.filter((o) => o.id !== order.id) }
}

export function advanceAccount(
  account: PaperAccount,
  quotes: Record<string, Quote>,
  now = Date.now(),
): PaperAccount {
  let next = account

  const dk = dayKey(now)
  if (next.dayKey !== dk) {
    const m = metrics(next, quotes)
    next = { ...next, dayKey: dk, dayStartEquity: m.equity }
  }

  for (const order of [...next.orders]) {
    const price = priceOf(quotes, order.symbol)
    if (!price) continue
    const crossed =
      (order.side === 'long' && price <= order.limit) ||
      (order.side === 'short' && price >= order.limit)
    if (crossed) next = executeLimit(next, order, quotes, now, order.limit)
  }

  for (const p of [...next.positions]) {
    const price = priceOf(quotes, p.symbol)
    if (!price) continue
    const liq = liquidationPrice(p)
    const liquidated = p.side === 'long' ? price <= liq : price >= liq
    if (liquidated) {
      next = closePosition(next, p.id, quotes, 'liquidation').account
      continue
    }
    if (p.tp !== undefined && (p.side === 'long' ? price >= p.tp : price <= p.tp)) {
      next = closePosition(next, p.id, quotes, 'TP').account
      continue
    }
    if (p.sl !== undefined && (p.side === 'long' ? price <= p.sl : price >= p.sl)) {
      next = closePosition(next, p.id, quotes, 'SL').account
    }
  }

  const m = metrics(next, quotes)
  next = pushEquity(next, m.equity, now)
  return next
}

export function suggestedQty(account: PaperAccount, price: number, sizeMode: 'notional' | 'qty', size: number) {
  return sizeMode === 'notional' ? size / price : size
}

export function estimate(
  account: PaperAccount,
  price: number,
  sizeMode: 'notional' | 'qty',
  size: number,
) {
  const qty = suggestedQty(account, price, sizeMode, size)
  const notional = qty * price
  const margin = notional / account.leverage
  const fee = (notional * account.feeBps) / 10_000
  return { qty, notional, margin, fee }
}

export function maxSizeForMargin(account: PaperAccount, metricsValue: AccountMetrics, price: number, mode: 'notional' | 'qty') {
  const capped = Math.min(metricsValue.freeMargin * account.leverage, (metricsValue.equity * account.maxPositionPct) / 100)
  return mode === 'notional' ? Math.max(0, capped) : Math.max(0, capped / price)
}

export function accountRiskState(account: PaperAccount, m: AccountMetrics) {
  const used = account.maxPositionPct ? (m.exposure / (m.equity * account.maxPositionPct / 100)) * 100 : 0
  const daily = account.dailyLossLimitPct ? clamp((m.dayPnlPct / account.dailyLossLimitPct) * 100, -100, 100) : 0
  return { used, daily, blocked: m.dayPnlPct <= -account.dailyLossLimitPct }
}
