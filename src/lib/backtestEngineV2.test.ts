import { describe, expect, it } from 'vitest'
import type { Candle } from '../types'
import type { BacktestTrade } from '../types'
import {
  PineScriptExecutor,
  generateSignals,
  monteCarloSimulation,
  setupMatchesStrategy,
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

/** Seeded random walk that produces genuine SMC structure. */
function randomWalkCandles(count = 600): Candle[] {
  let state = 42
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
  let price = 100
  const out: Candle[] = []
  for (let i = 0; i < count; i++) {
    const drift = (rand() - 0.48) * 0.02
    const o = price
    const c = Math.max(1, o * (1 + drift))
    out.push(candle(i, o, Math.max(o, c) * (1 + rand() * 0.006), Math.min(o, c) * (1 - rand() * 0.006), c))
    price = c
  }
  return out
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

  it('keeps generated SMC trades causal when the future is rewritten', () => {
    const candles = randomWalkCandles()
    const cutoff = 400
    const config = baseConfig({
      startDate: candles[0].t,
      endDate: candles[candles.length - 1].t,
    })

    const full = simulateBacktest(config, candles)
    const truncated = simulateBacktest(config, candles.slice(0, cutoff))

    // The truncated run force-closes any open position at its final bar, so
    // compare only trades that finished before that boundary.
    const boundary = cutoff - 1
    const fullSettled = full.trades.filter(t => t.exitBar < boundary)
    const truncatedSettled = truncated.trades.filter(t => t.exitBar < boundary)

    expect(fullSettled.length).toBeGreaterThan(0)
    expect(fullSettled).toEqual(truncatedSettled)
  })

  it('differentiates presets by setup type and reports the data it tested', () => {
    expect(setupMatchesStrategy('SMC_AUTO', 'OTE_ENTRY')).toBe(true)
    expect(setupMatchesStrategy('FVG_TREND', 'FVG_ENTRY')).toBe(true)
    expect(setupMatchesStrategy('FVG_TREND', 'OTE_ENTRY')).toBe(false)
    expect(setupMatchesStrategy('OTE_PULLBACK', 'FVG_ENTRY')).toBe(false)
    expect(setupMatchesStrategy('OTE_PULLBACK', 'OTE_ENTRY')).toBe(true)
    expect(setupMatchesStrategy('CHOCH_REVERSAL', 'CHOCH_REVERSAL')).toBe(true)
    expect(setupMatchesStrategy('CHOCH_REVERSAL', 'BOS_CONTINUATION')).toBe(false)

    const candles = randomWalkCandles()
    const all = generateSignals(baseConfig({ strategy: 'SMC_AUTO' }), candles)
    const fvgOnly = generateSignals(baseConfig({ strategy: 'FVG_TREND' }), candles)
    expect(fvgOnly.every(s => s.setupType === 'FVG_ENTRY')).toBe(true)
    expect(fvgOnly.length).toBeLessThanOrEqual(all.length)

    const simulated = simulateBacktest(
      baseConfig({ startDate: candles[0].t, endDate: candles[candles.length - 1].t }),
      candles.map(c => ({ ...c, source: 'sim' as const })),
    )
    expect(simulated.dataSource).toBe('sim')
    expect(simulated.warnings.some(w => w.includes('simulated'))).toBe(true)
  })

  it('warns when the available candles do not cover the requested range', () => {
    const candles = flatCandles()
    const result = simulateBacktest(
      baseConfig({ startDate: START - 10 * INTERVAL, endDate: candles[candles.length - 1].t + 10 * INTERVAL }),
      candles,
    )
    expect(result.warnings.some(w => w.includes('begin'))).toBe(true)
    expect(result.warnings.some(w => w.includes('end'))).toBe(true)
  })
})

describe('monteCarloSimulation', () => {
  function trade(pnl: number): BacktestTrade {
    return { pnl } as BacktestTrade
  }

  it('counts ruin at most once per path, so probability never exceeds 1', () => {
    const trades = [trade(-10_000), ...Array.from({ length: 40 }, () => trade(-1))]
    const mc = monteCarloSimulation(trades, 100, 10_000)
    expect(mc.ruinProbability).toBe(1)
    expect(mc.ruinProbability).toBeLessThanOrEqual(1)
  })

  it('reports no ruin for a profitable path', () => {
    const mc = monteCarloSimulation([trade(10), trade(20), trade(-5)], 100, 10_000)
    expect(mc.ruinProbability).toBe(0)
  })
})
