import { describe, expect, it } from 'vitest'
import type { Candle } from '../types'
import {
  analyzeMarketStructure,
  calculateOTEs,
  detectFVGs,
  type MarketStructure,
  type SwingPoint,
} from './smc'

const START = 1_700_000_000_000
const INTERVAL = 15 * 60 * 1000

function candle(i: number, o: number, h: number, l: number, c: number): Candle {
  return { t: START + i * INTERVAL, o, h, l, c, v: 1_000 }
}

function waveCandles(count = 160): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const o = 100 + Math.sin(i / 5) * 5
    const c = 100 + Math.sin((i + 0.5) / 5) * 5
    return candle(i, o, Math.max(o, c) + 0.6, Math.min(o, c) - 0.6, c)
  })
}

describe('SMC causality', () => {
  it('judges FVG displacement only from the candles that created the gap', () => {
    const base = [
      candle(0, 100, 100.2, 99.4, 100),
      candle(1, 100, 103.2, 99.9, 103),
      candle(2, 103, 104.2, 101.5, 104),
      candle(3, 104, 104.3, 103, 103.4),
      candle(4, 103.4, 103.6, 102.8, 103),
    ]
    const fvgIndex = 2
    const atr = 0.1

    const full = detectFVGs(base, atr).find((f) => f.index === fvgIndex)
    expect(full?.type).toBe('bullish')
    expect(full?.displacement).toBe(true)

    // Rewrite everything after the gap: a causal detector cannot change its
    // verdict for a gap that was already complete.
    const rewritten = base.map((c, i) =>
      i <= fvgIndex ? c : candle(i, c.o, c.h + 40, c.l - 40, c.o - 30),
    )
    const after = detectFVGs(rewritten, atr).find((f) => f.index === fvgIndex)
    expect(after?.displacement).toBe(full?.displacement)
  })

  it('exposes only swings whose confirmation bars are inside the window', () => {
    const candles = waveCandles()
    const cutoff = 110
    const full = analyzeMarketStructure(candles)
    const prefix = analyzeMarketStructure(candles.slice(0, cutoff))

    expect(prefix.swings.length).toBeGreaterThan(0)
    for (const swing of prefix.swings) {
      expect(swing.confirmedAt).toBeLessThan(cutoff)
    }
    expect(prefix.swings).toEqual(
      full.swings.filter((swing) => swing.confirmedAt < cutoff),
    )
  })

  it('places long OTE in discount and short OTE in premium', () => {
    const candles = Array.from({ length: 21 }, (_, i) => candle(i, 100, 100.1, 99.9, 100))
    candles[0] = candle(0, 100, 120, 80, 100)
    candles[10] = candle(10, 100, 120, 80, 100)

    const swing = (index: number, price: number, type: 'high' | 'low'): SwingPoint => ({
      index,
      price,
      type,
      confirmed: true,
      confirmedAt: index + 3,
      candlesLeft: 3,
      candlesRight: 3,
    })
    const base: MarketStructure = {
      trend: 'bullish',
      swings: [],
      lastBOS: null,
      lastCHOCH: null,
      lastMSS: null,
      currentLeg: {
        start: swing(0, 80, 'low'),
        extreme: swing(10, 120, 'high'),
        direction: 'up',
      },
    }

    const long = calculateOTEs(base, candles)[0]
    expect(long.direction).toBe('long')
    expect(long.oteTop).toBeGreaterThan(long.oteBottom)
    expect(long.oteTop).toBeLessThan(long.equilibrium)
    expect(long.oteMid).toBeCloseTo(120 - 0.705 * 40, 8)

    const shortStructure: MarketStructure = {
      ...base,
      trend: 'bearish',
      currentLeg: {
        start: swing(0, 120, 'high'),
        extreme: swing(10, 80, 'low'),
        direction: 'down',
      },
    }
    const short = calculateOTEs(shortStructure, candles)[0]
    expect(short.direction).toBe('short')
    expect(short.oteTop).toBeGreaterThan(short.oteBottom)
    expect(short.oteBottom).toBeGreaterThan(short.equilibrium)
    expect(short.oteMid).toBeCloseTo(80 + 0.705 * 40, 8)
  })
})
