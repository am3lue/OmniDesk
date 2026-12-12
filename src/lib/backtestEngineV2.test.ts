import { describe, expect, it } from 'vitest'
import type { Candle } from '../types'
import {
  PineScriptExecutor,
  simulateBacktest,
  type BacktestConfig,
  type Signal,
} from './backtestEngineV2'

const START = 1_700_000_000_000
const INTERVAL = 15 * 60 * 1000
const BARS = 140

function candle(i: number, o: number, h: number, l: number, c: number): Candle {
  return { t: START + i * INTERVAL, o, h, l, c, v: 1_000 }
}

function flatCandles(count = BARS): Candle[] {
  return Array.from({ length: count }, (_, i) => candle(i, 100, 100.3, 99.7, 100))
}

/** Candles with a fixed early target hit, so a trade closes before `cut`. */
function earlyExitCandles(count = BARS): Candle[] {
  return flatCandles(count).map((c, i) => (i === 12 ? candle(i, 100, 103, 99.7, 101) : c))
}

function waveCandles(count = BARS): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const o = 100 + Math.sin(i / 5) * 5
    const c = 100 + Math.sin((i + 0.5) / 5) * 5
    return candle(i, o, Math.max(o, c) + 0.6, Math.min(o, c) - 0.6, c)
  })
}

function baseConfig(overrides: Partial<BacktestConfig> = {}): BacktestConfig {
  return {
    symbol: 'BTCUSDT',
    timeframe: '15m',
    startDate: START,
    endDate: START + BARS * INTERVAL,
    initialEquity: 10_000,
    riskPerTrade: 1,
    feeBps: 10,
    slippageBps: 5,
    leverage: 10,
    maxPositionPct: 100,
    strategy: 'SMC_AUTO',
    ...overrides,
  }
}

function signal(barIndex: number, overrides: Partial<Signal> = {}): Signal {
  return {
    action: 'buy',
    barIndex,
    stop: 90,
    tp: 200,
    reason: 'test signal',
    strength: 1,
    ...overrides,
  }
}

describe('simulateBacktest execution', () => {
  it('fills a signal on the next bar open, never the signal bar', () => {
    const candles = flatCandles()
    const result = simulateBacktest(baseConfig(), candles, [signal(10)])
    const trade = result.trades[0]

    expect(result.trades).toHaveLength(1)
    expect(trade.entryBar).toBe(11)
    expect(trade.entry).toBeCloseTo(candles[11].o * (1 + 5 / 10_000), 10)
    expect(trade.entryTime).toBe(candles[11].t)
  })

  it('does not fill a signal emitted on the final bar', () => {
    const candles = flatCandles()
    const result = simulateBacktest(baseConfig(), candles, [signal(candles.length - 1)])
    expect(result.trades).toHaveLength(0)
  })

  it('includes entry and exit fees in every trade PnL and secures net PnL', () => {
    const candles = earlyExitCandles()
    const result = simulateBacktest(baseConfig(), candles, [
      signal(10, { tp: 102 }),
      signal(20),
    ])

    expect(result.trades.length).toBeGreaterThanOrEqual(2)

    let feeTotal = 0
    for (const trade of result.trades) {
      const direction = trade.side === 1 ? 1 : -1
      const gross = (trade.exit - trade.entry) * trade.qty * direction
      const entryFee = (trade.entry * trade.qty * baseConfig().feeBps) / 10_000
      const exitFee = (trade.exit * trade.qty * baseConfig().feeBps) / 10_000

      expect(trade.entryFee).toBeCloseTo(entryFee, 10)
      expect(trade.exitFee).toBeCloseTo(exitFee, 10)
      expect(trade.pnl).toBeCloseTo(gross - entryFee - exitFee, 10)
      feeTotal += entryFee + exitFee
    }

    expect(feeTotal).toBeGreaterThan(0)
    const tradePnl = result.trades.reduce((sum, trade) => sum + trade.pnl, 0)
    expect(tradePnl).toBeCloseTo(result.summary.net, 8)
    expect(result.summary.finalEquity).toBeCloseTo(
      baseConfig().initialEquity + result.summary.net,
      8,
    )
    expect(result.equityCurve.at(-1)![1]).toBeCloseTo(result.summary.finalEquity, 8)
  })

  it('never changes earlier trades when later candles are rewritten', () => {
    const original = earlyExitCandles()
    const cutoff = 16
    const mutated = original.map((c, i) => {
      if (i < cutoff) return c
      return candle(i, c.o * 1.5, c.h * 1.5, c.l * 1.5, c.c * 1.5)
    })

    const signals = [signal(10, { tp: 102 }), signal(20)]
    const before = simulateBacktest(baseConfig(), original, signals)
    const after = simulateBacktest(baseConfig(), mutated, signals)

    const earlierBefore = before.trades.filter(t => t.exitBar < cutoff)
    const earlierAfter = after.trades.filter(t => t.exitBar < cutoff)

    expect(earlierBefore.length).toBeGreaterThan(0)
    expect(earlierAfter).toEqual(earlierBefore)
    // The rewritten tail is allowed to change later trades, proving the
    // comparison above is not passing because nothing was recomputed.
    expect(after.trades.at(-1)).not.toEqual(before.trades.at(-1))
  })

  it('generates identical signals for bars before a truncated boundary', () => {
    const candles = waveCandles()
    const cutoff = 90
    const full = new PineScriptExecutor('//@version=6\nstrategy("causal")').execute(candles)
    const prefix = new PineScriptExecutor('//@version=6\nstrategy("causal")').execute(
      candles.slice(0, cutoff),
    )

    expect(full.length).toBeGreaterThan(0)
    expect(prefix).toEqual(full.filter(s => s.barIndex < cutoff))
  })
})
