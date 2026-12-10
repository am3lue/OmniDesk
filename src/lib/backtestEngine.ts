import type { Candle, BacktestTrade, BacktestSummary } from '../types'
import { analyzeSymbol, type Setup, type MarketAnalysis } from './smc'
import { fetchKlines } from './priceFeed'

export interface BacktestConfig {
  symbol: string
  timeframe: string
  startDate: number
  endDate: number
  initialEquity: number
  riskPerTrade: number
  feeBps: number
  slippageBps: number
  leverage: number
  strategy: 'SMC_AUTO' | 'FVG_TREND' | 'OTE_PULLBACK' | 'CHOCH_REVERSAL' | 'CUSTOM'
  customGraph?: any
}

export interface BacktestResult {
  config: BacktestConfig
  summary: BacktestSummary
  trades: BacktestTrade[]
  equityCurve: [number, number][]
  monthlyReturns: Record<string, number>
  drawdownCurve: [number, number][]
  analysis: MarketAnalysis[]
}

export interface WalkForwardWindow {
  trainStart: number
  trainEnd: number
  testStart: number
  testEnd: number
  result: BacktestResult
}

function simulateFill(
  price: number,
  side: 'long' | 'short',
  slippageBps: number,
  feeBps: number,
  notional: number
): { fillPrice: number; fee: number } {
  const slip = (slippageBps / 10000) * (side === 'long' ? 1 : -1)
  const fillPrice = price * (1 + slip)
  const fee = (notional * feeBps) / 10000
  return { fillPrice, fee }
}

function calculatePositionSize(
  equity: number,
  riskPct: number,
  entry: number,
  stop: number,
  leverage: number,
  maxPositionPct: number
): number {
  const riskAmt = equity * (riskPct / 100)
  const dist = Math.abs(entry - stop)
  if (dist <= 0) return 0
  const qty = riskAmt / dist
  const notional = qty * entry
  const maxNotional = equity * (maxPositionPct / 100) * leverage
  return Math.min(qty, maxNotional / entry)
}

export async function runBacktest(config: BacktestConfig): Promise<BacktestResult> {
  const candles = await fetchKlines(config.symbol, config.timeframe, 2000, 'auto')
  const filtered = candles.filter(c => c.t >= config.startDate && c.t <= config.endDate)
  if (filtered.length < 100) throw new Error('Insufficient data for backtest')

  let equity = config.initialEquity
  let position: { side: 'long' | 'short'; entry: number; qty: number; stop: number; tp?: number; entryTime: number } | null = null
  const trades: BacktestTrade[] = []
  const equityCurve: [number, number][] = [[filtered[0].t, config.initialEquity]]
  const monthlyReturns: Record<string, number> = {}
  let monthStartEquity = config.initialEquity
  let currentMonth = new Date(filtered[0].t).getMonth()

  for (let i = 50; i < filtered.length; i++) {
    const currentCandle = filtered[i]
    const lookback = filtered.slice(Math.max(0, i - 500), i + 1)
    const analysis = analyzeSymbol(config.symbol, config.timeframe, lookback, currentCandle.c)

    const c = currentCandle
    const date = new Date(c.t)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

    if (date.getMonth() !== currentMonth) {
      monthlyReturns[monthKey] = ((equity - monthStartEquity) / monthStartEquity) * 100
      monthStartEquity = equity
      currentMonth = date.getMonth()
    }

    if (position) {
      let exitPrice: number | null = null
      let exitReason: BacktestTrade['exitReason'] = 'signal'

      if (position.side === 'long') {
        if (c.l <= position.stop) exitPrice = position.stop
        else if (position.tp && c.h >= position.tp) exitPrice = position.tp
      } else {
        if (c.h >= position.stop) exitPrice = position.stop
        else if (position.tp && c.l <= position.tp) exitPrice = position.tp
      }

      const setups = analysis.setups
      const currentPosition = position
      const oppositeSignal = currentPosition && setups.some(s =>
        s.direction !== currentPosition.side && s.confidence > 0.7
      )
      if (oppositeSignal && !exitPrice) {
        exitPrice = c.o
        exitReason = 'signal'
      }

      if (exitPrice) {
        const pnl = (exitPrice - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
        const fee = (exitPrice * position.qty * config.feeBps) / 10000
        const netPnl = pnl - fee

        equity += netPnl

        trades.push({
          side: position.side === 'long' ? 1 : -1,
          entryBar: 0,
          exitBar: i,
          entry: position.entry,
          exit: exitPrice,
          qty: position.qty,
          pnl: netPnl,
          r: position.stop ? Math.abs(netPnl) / Math.abs(position.entry - position.stop) * position.qty : 0,
          entryTime: position.entryTime,
          exitTime: c.t,
          exitReason
        })

        position = null
      }
    }

    if (!position && analysis.setups.length > 0) {
      const setup = analysis.setups[0]
      if (setup.confidence >= 0.65 && setup.riskReward >= 1.5) {
        const qty = calculatePositionSize(
          equity,
          config.riskPerTrade,
          setup.entryPrice,
          setup.stopLoss,
          config.leverage,
          200
        )
        if (qty > 0) {
          const { fillPrice, fee } = simulateFill(
            setup.entryPrice,
            setup.direction,
            config.slippageBps,
            config.feeBps,
            qty * setup.entryPrice
          )
          equity -= fee
          position = {
            side: setup.direction,
            entry: fillPrice,
            qty,
            stop: setup.stopLoss,
            tp: setup.targets[0],
            entryTime: c.t
          }
        }
      }
    }

    const unrealized = position
      ? (c.c - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
      : 0
    equityCurve.push([c.t, equity + unrealized])
  }

  if (position) {
    const lastCandle = filtered[filtered.length - 1]
    const pnl = (lastCandle.c - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
    const fee = (lastCandle.c * position.qty * config.feeBps) / 10000
    equity += pnl - fee
    trades.push({
      side: position.side === 'long' ? 1 : -1,
      entryBar: 0,
      exitBar: filtered.length - 1,
      entry: position.entry,
      exit: lastCandle.c,
      qty: position.qty,
      pnl: pnl - fee,
      r: Math.abs(pnl) / Math.abs(position.entry - position.stop) * position.qty,
      entryTime: position.entryTime,
      exitTime: lastCandle.t,
      exitReason: 'eod'
    })
  }

  const date = new Date(filtered[filtered.length - 1].t)
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  monthlyReturns[monthKey] = ((equity - monthStartEquity) / monthStartEquity) * 100

  const wins = trades.filter(t => t.pnl > 0).length
  const losses = trades.filter(t => t.pnl <= 0).length
  const grossProfit = trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0)
  const grossLoss = Math.abs(trades.filter(t => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0))

  let peak = config.initialEquity
  let maxDd = 0
  const drawdownCurve: [number, number][] = []
  for (const [t, eq] of equityCurve) {
    if (eq > peak) peak = eq
    const dd = ((peak - eq) / peak) * 100
    if (dd > maxDd) maxDd = dd
    drawdownCurve.push([t, dd])
  }

  const rValues = trades.map(t => t.r).filter(r => r > 0)
  const avgWin = wins > 0 ? trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0) / wins : 0
  const avgLoss = losses > 0 ? Math.abs(trades.filter(t => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0) / losses) : 0

  return {
    config,
    summary: {
      trades: trades.length,
      wins,
      losses,
      winRate: trades.length ? (wins / trades.length) * 100 : 0,
      pf: grossLoss > 0 ? grossProfit / grossLoss : 0,
      net: equity - config.initialEquity,
      retPct: ((equity - config.initialEquity) / config.initialEquity) * 100,
      expectancyR: rValues.length ? rValues.reduce((a, b) => a + b, 0) / rValues.length : 0,
      avgWin,
      avgLoss,
      maxDdPct: maxDd,
      bestR: rValues.length ? Math.max(...rValues) : 0,
      worstR: rValues.length ? Math.min(...rValues) : 0,
      longPnl: trades.filter(t => t.side === 1).reduce((s, t) => s + t.pnl, 0),
      shortPnl: trades.filter(t => t.side === -1).reduce((s, t) => s + t.pnl, 0),
      finalEquity: equity
    },
    trades,
    equityCurve,
    monthlyReturns,
    drawdownCurve,
    analysis: []
  }
}

export async function runWalkForward(
  config: BacktestConfig,
  windowMonths = 6,
  stepMonths = 3
): Promise<WalkForwardWindow[]> {
  const candles = await fetchKlines(config.symbol, config.timeframe, 2000, 'auto')
  const start = candles[0].t
  const end = candles[candles.length - 1].t
  const windowMs = windowMonths * 30 * 24 * 60 * 60 * 1000
  const stepMs = stepMonths * 30 * 24 * 60 * 60 * 1000

  const windows: WalkForwardWindow[] = []
  let trainStart = start
  let trainEnd = trainStart + windowMs

  while (trainEnd + stepMs < end) {
    const testStart = trainEnd
    const testEnd = Math.min(testStart + stepMs, end)

    const windowConfig = { ...config, startDate: trainStart, endDate: testEnd }
    const result = await runBacktest(windowConfig)

    windows.push({
      trainStart,
      trainEnd,
      testStart,
      testEnd,
      result
    })

    trainStart += stepMs
    trainEnd += stepMs
  }

  return windows
}

export function optimizeParameters(
  baseConfig: BacktestConfig,
  paramGrid: Record<string, number[]>
): Promise<{ params: Record<string, number>; result: BacktestResult }[]> {
  const keys = Object.keys(paramGrid)
  const combinations: Record<string, number>[] = []

  function generate(idx: number, current: Record<string, number>) {
    if (idx === keys.length) {
      combinations.push({ ...current })
      return
    }
    for (const val of paramGrid[keys[idx]]) {
      current[keys[idx]] = val
      generate(idx + 1, current)
    }
  }
  generate(0, {})

  return Promise.all(
    combinations.map(async params => {
      const result = await runBacktest({ ...baseConfig, ...params } as BacktestConfig)
      return { params, result }
    })
  )
}

export function monteCarloSimulation(
  trades: BacktestTrade[],
  runs = 1000,
  initialEquity = 10000
): { equityCurves: number[][]; percentile5: number[]; percentile50: number[]; percentile95: number[]; ruinProbability: number } {
  const pnls = trades.map(t => t.pnl)
  const curves: number[][] = []
  let ruinCount = 0

  for (let r = 0; r < runs; r++) {
    let equity = initialEquity
    const curve = [equity]
    const shuffled = [...pnls].sort(() => Math.random() - 0.5)
    for (const pnl of shuffled) {
      equity += pnl
      curve.push(equity)
      if (equity <= initialEquity * 0.1) ruinCount++
    }
    curves.push(curve)
  }

  const maxLen = Math.max(...curves.map(c => c.length))
  const percentile5: number[] = []
  const percentile50: number[] = []
  const percentile95: number[] = []

  for (let i = 0; i < maxLen; i++) {
    const vals = curves.map(c => c[i] ?? c[c.length - 1]).sort((a, b) => a - b)
    percentile5.push(vals[Math.floor(vals.length * 0.05)])
    percentile50.push(vals[Math.floor(vals.length * 0.5)])
    percentile95.push(vals[Math.floor(vals.length * 0.95)])
  }

  return {
    equityCurves: curves,
    percentile5,
    percentile50,
    percentile95,
    ruinProbability: ruinCount / runs
  }
}