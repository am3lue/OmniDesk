import type { Candle } from '../types'

export interface SwingPoint {
  index: number
  price: number
  type: 'high' | 'low'
  confirmed: boolean
  /** Bar index at which the right-hand confirmation bars are complete. */
  confirmedAt: number
  candlesLeft: number
  candlesRight: number
}

export interface MarketStructure {
  trend: 'bullish' | 'bearish' | 'neutral'
  swings: SwingPoint[]
  lastBOS: SwingPoint | null
  lastCHOCH: SwingPoint | null
  lastMSS: SwingPoint | null
  currentLeg: { start: SwingPoint; extreme: SwingPoint; direction: 'up' | 'down' } | null
}

export interface FVG {
  id: string
  index: number
  type: 'bullish' | 'bearish'
  top: number
  bottom: number
  mid: number
  upperQuad: number
  lowerQuad: number
  candle1: Candle
  candle2: Candle
  candle3: Candle
  status: 'fresh' | 'mitigated' | 'filled' | 'inverted'
  mitigationIndex?: number
  invertedAt?: number
  invertedType?: 'bullish' | 'bearish'
  displacement: boolean
  size: number
  sizePct: number
}

export interface IFVG extends FVG {
  originalType: 'bullish' | 'bearish'
  inverted: true
}

export interface OTEZone {
  id: string
  direction: 'long' | 'short'
  swingLow: number
  swingHigh: number
  equilibrium: number
  oteTop: number
  oteMid: number
  oteBottom: number
  originIndex: number
  extremeIndex: number
  active: boolean
}

export interface PremiumDiscount {
  rangeLow: number
  rangeHigh: number
  equilibrium: number
  premiumTop: number
  discountBottom: number
  currentZone: 'premium' | 'discount' | 'equilibrium'
}

export interface LiquidityLevel {
  price: number
  type: 'BSL' | 'SSL' | 'equalHighs' | 'equalLows' | 'swingHigh' | 'swingLow'
  index: number
  strength: 'major' | 'minor'
  swept: boolean
  sweepIndex?: number
}

export interface Setup {
  id: string
  type: 'FVG_ENTRY' | 'IFVG_ENTRY' | 'OTE_ENTRY' | 'CHOCH_REVERSAL' | 'BOS_CONTINUATION' | 'MSS_SHIFT'
  direction: 'long' | 'short'
  symbol: string
  timeframe: string
  entryPrice: number
  stopLoss: number
  targets: number[]
  riskReward: number
  confidence: number
  confluence: string[]
  timestamp: number
  index: number
  status: 'pending' | 'triggered' | 'hit_target1' | 'hit_target2' | 'stopped' | 'expired'
}

export interface MarketAnalysis {
  symbol: string
  timeframe: string
  price: number
  structure: MarketStructure
  fvgs: FVG[]
  ifvgs: IFVG[]
  oteZones: OTEZone[]
  premiumDiscount: PremiumDiscount
  liquidity: LiquidityLevel[]
  setups: Setup[]
  bias: 'bullish' | 'bearish' | 'neutral'
  biasReason: string
  lastUpdate: number
}

const SWING_LOOKBACK = 3
const SWING_LOOKFORWARD = 3
const MIN_DISPLACEMENT_BODY_RATIO = 0.65
const MIN_FVG_SIZE_ATR_MULT = 0.15

/**
 * Find pivots. A pivot is only confirmed once `lookforward` later bars exist,
 * so the upper bound deliberately leaves those bars unexamined. Signals that
 * consume these swings therefore never see a pivot before it could be known.
 */
function findSwings(candles: Candle[], lookback = SWING_LOOKBACK, lookforward = SWING_LOOKFORWARD): SwingPoint[] {
  const swings: SwingPoint[] = []
  for (let i = lookback; i < candles.length - lookforward; i++) {
    const c = candles[i]
    let isHigh = true
    let isLow = true
    for (let j = 1; j <= lookback; j++) {
      if (candles[i - j].h >= c.h) isHigh = false
      if (candles[i - j].l <= c.l) isLow = false
    }
    for (let j = 1; j <= lookforward; j++) {
      if (candles[i + j].h > c.h) isHigh = false
      if (candles[i + j].l < c.l) isLow = false
    }
    if (isHigh) {
      swings.push({ index: i, price: c.h, type: 'high', confirmed: true, confirmedAt: i + lookforward, candlesLeft: lookback, candlesRight: lookforward })
    }
    if (isLow) {
      swings.push({ index: i, price: c.l, type: 'low', confirmed: true, confirmedAt: i + lookforward, candlesLeft: lookback, candlesRight: lookforward })
    }
  }
  return swings.sort((a, b) => a.index - b.index)
}

function detectDisplacement(candles: Candle[], startIdx: number, endIdx: number): boolean {
  if (endIdx - startIdx < 1) return false
  if (startIdx < 0 || endIdx >= candles.length) return false
  let totalBody = 0
  let totalRange = 0
  const direction = candles[endIdx].c > candles[startIdx].c ? 'up' : 'down'
  for (let i = startIdx + 1; i <= endIdx; i++) {
    const c = candles[i]
    const body = Math.abs(c.c - c.o)
    const range = c.h - c.l
    totalBody += body
    totalRange += range
    if (direction === 'up' && c.c < c.o) return false
    if (direction === 'down' && c.c > c.o) return false
  }
  return totalRange > 0 && (totalBody / totalRange) >= MIN_DISPLACEMENT_BODY_RATIO
}

export function analyzeMarketStructure(candles: Candle[]): MarketStructure {
  if (candles.length < 20) {
    return { trend: 'neutral', swings: [], lastBOS: null, lastCHOCH: null, lastMSS: null, currentLeg: null }
  }

  // Defensive filter: only pivots whose confirmation bars are present in this
  // window may influence structure, zones or setups.
  const swings = findSwings(candles).filter((s) => s.confirmedAt < candles.length)
  if (swings.length < 4) {
    return { trend: 'neutral', swings, lastBOS: null, lastCHOCH: null, lastMSS: null, currentLeg: null }
  }

  let trend: 'bullish' | 'bearish' | 'neutral' = 'neutral'
  let lastBOS: SwingPoint | null = null
  let lastCHOCH: SwingPoint | null = null
  let lastMSS: SwingPoint | null = null

  for (let i = 2; i < swings.length; i++) {
    const s1 = swings[i - 2]
    const s2 = swings[i - 1]
    const s3 = swings[i]

    if (s1.type === 'low' && s2.type === 'high' && s3.type === 'low') {
      if (s3.price > s1.price) {
        trend = 'bullish'
        lastBOS = s3
      } else if (s3.price < s1.price) {
        lastCHOCH = s3
        trend = 'bearish'
      }
    } else if (s1.type === 'high' && s2.type === 'low' && s3.type === 'high') {
      if (s3.price < s1.price) {
        trend = 'bearish'
        lastBOS = s3
      } else if (s3.price > s1.price) {
        lastCHOCH = s3
        trend = 'bullish'
      }
    }
  }

  const lastSwing = swings[swings.length - 1]
  const prevSwing = swings[swings.length - 2]
  let currentLeg: { start: SwingPoint; extreme: SwingPoint; direction: 'up' | 'down' } | null = null
  if (lastSwing && prevSwing) {
    currentLeg = {
      start: prevSwing,
      extreme: lastSwing,
      direction: lastSwing.price > prevSwing.price ? 'up' : 'down'
    }
  }

  // The displacement leg that validates a CHoCH is short and impulsive. A
  // five-bar window required every one of five candles to close in the same
  // direction, which almost never happens and left the CHOCH preset dead.
  if (lastCHOCH && lastCHOCH.index >= 0 && lastCHOCH.index < candles.length - 1 && detectDisplacement(candles, lastCHOCH.index, Math.min(candles.length - 1, lastCHOCH.index + 3))) {
    lastMSS = lastCHOCH
  }

  return { trend, swings, lastBOS, lastCHOCH, lastMSS, currentLeg }
}

export function detectFVGs(candles: Candle[], atr: number): FVG[] {
  const fvgs: FVG[] = []
  for (let i = 2; i < candles.length; i++) {
    const c1 = candles[i - 2]
    const c2 = candles[i - 1]
    const c3 = candles[i]

    const bullish = c1.h < c3.l
    const bearish = c1.l > c3.h

    if (!bullish && !bearish) continue

    const top = bullish ? c3.l : c1.l
    const bottom = bullish ? c1.h : c3.h
    const size = top - bottom
    if (size < atr * MIN_FVG_SIZE_ATR_MULT) continue

    const mid = (top + bottom) / 2
    const upperQuad = bottom + size * 0.75
    const lowerQuad = bottom + size * 0.25

    // Displacement is judged only from the three candles that create the gap.
    // Looking at i + 1 / i + 2 would leak future bars into the confluence score.
    const displacement = detectDisplacement(candles, i - 2, i)

    fvgs.push({
      id: `fvg_${i}_${candles[i].t}`,
      index: i,
      type: bullish ? 'bullish' : 'bearish',
      top,
      bottom,
      mid,
      upperQuad,
      lowerQuad,
      candle1: c1,
      candle2: c2,
      candle3: c3,
      status: 'fresh',
      displacement,
      size,
      sizePct: (size / c2.c) * 100
    })
  }
  return fvgs
}

export function updateFVGStatus(fvgs: FVG[], candles: Candle[]): FVG[] {
  return fvgs.map(fvg => {
    if (fvg.status === 'inverted') return fvg

    for (let i = fvg.index + 1; i < candles.length; i++) {
      const c = candles[i]
      const touched = c.l <= fvg.top && c.h >= fvg.bottom
      if (!touched) continue

      const bodyClosedAbove = c.c > fvg.top && c.o > fvg.top
      const bodyClosedBelow = c.c < fvg.bottom && c.o < fvg.bottom

      if (fvg.type === 'bullish') {
        if (bodyClosedBelow) {
          return { ...fvg, status: 'inverted', invertedAt: i, invertedType: 'bearish' }
        }
        if (c.l <= fvg.bottom) {
          return { ...fvg, status: 'filled', mitigationIndex: i }
        }
        if (c.l <= fvg.mid) {
          return { ...fvg, status: 'mitigated', mitigationIndex: i }
        }
      } else {
        if (bodyClosedAbove) {
          return { ...fvg, status: 'inverted', invertedAt: i, invertedType: 'bullish' }
        }
        if (c.h >= fvg.top) {
          return { ...fvg, status: 'filled', mitigationIndex: i }
        }
        if (c.h >= fvg.mid) {
          return { ...fvg, status: 'mitigated', mitigationIndex: i }
        }
      }
    }
    return fvg
  })
}

export function detectIFVGs(fvgs: FVG[]): IFVG[] {
  return fvgs
    .filter(f => f.status === 'inverted')
    .map(f => ({ ...f, originalType: f.type, inverted: true, type: f.invertedType! } as IFVG))
}

export function calculateOTEs(structure: MarketStructure, candles: Candle[]): OTEZone[] {
  const otes: OTEZone[] = []
  if (!structure.currentLeg) return otes

  const { start, extreme, direction } = structure.currentLeg
  const swingLow = direction === 'up' ? candles[start.index].l : candles[extreme.index].l
  const swingHigh = direction === 'up' ? candles[extreme.index].h : candles[start.index].h
  const range = swingHigh - swingLow

  const equilibrium = swingLow + range * 0.5
  // OTE is the 62–79% retracement of the leg: measured down from a bullish
  // high, or up from a bearish low. `oteTop` is always the higher price.
  const oteTop = direction === 'up' ? swingHigh - range * 0.62 : swingLow + range * 0.79
  const oteMid = direction === 'up' ? swingHigh - range * 0.705 : swingLow + range * 0.705
  const oteBottom = direction === 'up' ? swingHigh - range * 0.79 : swingLow + range * 0.62

  otes.push({
    id: `ote_${extreme.index}`,
    direction: direction === 'up' ? 'long' : 'short',
    swingLow,
    swingHigh,
    equilibrium,
    oteTop,
    oteMid,
    oteBottom,
    originIndex: start.index,
    extremeIndex: extreme.index,
    active: true
  })
  return otes
}

export function calculatePremiumDiscount(structure: MarketStructure, candles: Candle[]): PremiumDiscount {
  if (!structure.currentLeg) {
    return { rangeLow: 0, rangeHigh: 0, equilibrium: 0, premiumTop: 0, discountBottom: 0, currentZone: 'equilibrium' }
  }
  const { start, extreme, direction } = structure.currentLeg
  const swingLow = direction === 'up' ? candles[start.index].l : candles[extreme.index].l
  const swingHigh = direction === 'up' ? candles[extreme.index].h : candles[start.index].h
  const equilibrium = (swingHigh + swingLow) / 2
  const currentPrice = candles[candles.length - 1].c
  let currentZone: 'premium' | 'discount' | 'equilibrium' = 'equilibrium'
  if (currentPrice > equilibrium * 1.001) currentZone = 'premium'
  else if (currentPrice < equilibrium * 0.999) currentZone = 'discount'
  return {
    rangeLow: swingLow,
    rangeHigh: swingHigh,
    equilibrium,
    premiumTop: swingHigh,
    discountBottom: swingLow,
    currentZone
  }
}

export function detectLiquidity(swings: SwingPoint[], candles: Candle[]): LiquidityLevel[] {
  const levels: LiquidityLevel[] = []
  const highs = swings.filter(s => s.type === 'high')
  const lows = swings.filter(s => s.type === 'low')

  for (let i = 1; i < highs.length; i++) {
    const diff = Math.abs(highs[i].price - highs[i - 1].price) / highs[i - 1].price
    if (diff < 0.002) {
      levels.push({
        price: (highs[i].price + highs[i - 1].price) / 2,
        type: 'equalHighs',
        index: highs[i].index,
        strength: 'major',
        swept: false
      })
    }
  }
  for (let i = 1; i < lows.length; i++) {
    const diff = Math.abs(lows[i].price - lows[i - 1].price) / lows[i - 1].price
    if (diff < 0.002) {
      levels.push({
        price: (lows[i].price + lows[i - 1].price) / 2,
        type: 'equalLows',
        index: lows[i].index,
        strength: 'major',
        swept: false
      })
    }
  }
  highs.forEach(h => levels.push({ price: h.price, type: 'swingHigh', index: h.index, strength: 'minor', swept: false }))
  lows.forEach(l => levels.push({ price: l.price, type: 'swingLow', index: l.index, strength: 'minor', swept: false }))

  const currentPrice = candles[candles.length - 1].c
  levels.forEach(l => {
    if (l.type === 'equalHighs' || l.type === 'swingHigh') {
      if (currentPrice > l.price) l.swept = true
    } else {
      if (currentPrice < l.price) l.swept = true
    }
  })

  return levels
}

function atr(candles: Candle[], period = 14): number {
  if (candles.length <= period) return candles[candles.length - 1]?.h - candles[candles.length - 1]?.l || 1
  let sum = 0
  for (let i = candles.length - period; i < candles.length; i++) {
    const c = candles[i]
    const prev = candles[i - 1]
    const tr = Math.max(c.h - c.l, Math.abs(c.h - prev.c), Math.abs(c.l - prev.c))
    sum += tr
  }
  return sum / period
}

export function generateSetups(analysis: MarketAnalysis): Setup[] {
  const setups: Setup[] = []
  const { symbol, timeframe, price, structure, fvgs, ifvgs, oteZones, premiumDiscount, liquidity } = analysis

  const freshBullishFVGs = fvgs.filter(f => f.type === 'bullish' && f.status === 'fresh' && f.displacement)
  const freshBearishFVGs = fvgs.filter(f => f.type === 'bearish' && f.status === 'fresh' && f.displacement)

  for (const fvg of freshBullishFVGs) {
    if (premiumDiscount.currentZone !== 'discount') continue
    const sl = fvg.bottom - (fvg.size * 0.5)
    const tp1 = liquidity.find(l => l.type === 'equalHighs' && !l.swept)?.price || price * 1.02
    const tp2 = liquidity.find(l => l.type === 'swingHigh' && !l.swept)?.price || price * 1.04
    const risk = Math.abs(fvg.mid - sl)
    const reward = Math.abs(tp1 - fvg.mid)
    if (risk > 0 && reward / risk >= 1.5) {
      setups.push({
        id: `setup_${fvg.id}`,
        type: 'FVG_ENTRY',
        direction: 'long',
        symbol,
        timeframe,
        entryPrice: fvg.mid,
        stopLoss: sl,
        targets: [tp1, tp2],
        riskReward: reward / risk,
        confidence: 0.75 + (fvg.displacement ? 0.1 : 0),
        confluence: ['Bullish FVG', 'Discount Zone', 'Displacement'],
        timestamp: Date.now(),
        index: fvg.index,
        status: 'pending'
      })
    }
  }

  for (const fvg of freshBearishFVGs) {
    if (premiumDiscount.currentZone !== 'premium') continue
    const sl = fvg.top + (fvg.size * 0.5)
    const tp1 = liquidity.find(l => l.type === 'equalLows' && !l.swept)?.price || price * 0.98
    const tp2 = liquidity.find(l => l.type === 'swingLow' && !l.swept)?.price || price * 0.96
    const risk = Math.abs(sl - fvg.mid)
    const reward = Math.abs(fvg.mid - tp1)
    if (risk > 0 && reward / risk >= 1.5) {
      setups.push({
        id: `setup_${fvg.id}`,
        type: 'FVG_ENTRY',
        direction: 'short',
        symbol,
        timeframe,
        entryPrice: fvg.mid,
        stopLoss: sl,
        targets: [tp1, tp2],
        riskReward: reward / risk,
        confidence: 0.75 + (fvg.displacement ? 0.1 : 0),
        confluence: ['Bearish FVG', 'Premium Zone', 'Displacement'],
        timestamp: Date.now(),
        index: fvg.index,
        status: 'pending'
      })
    }
  }

  for (const ifvg of ifvgs) {
    const dir = ifvg.type === 'bullish' ? 'long' : 'short'
    if (dir === 'long' && premiumDiscount.currentZone === 'premium') continue
    if (dir === 'short' && premiumDiscount.currentZone === 'discount') continue

    const entry = ifvg.mid
    const sl = dir === 'long' ? ifvg.bottom - (ifvg.size * 0.5) : ifvg.top + (ifvg.size * 0.5)
    const tp1 = dir === 'long'
      ? liquidity.find(l => (l.type === 'equalHighs' || l.type === 'swingHigh') && !l.swept)?.price || price * 1.02
      : liquidity.find(l => (l.type === 'equalLows' || l.type === 'swingLow') && !l.swept)?.price || price * 0.98
    const tp2 = dir === 'long' ? price * 1.04 : price * 0.96
    const risk = Math.abs(entry - sl)
    const reward = Math.abs(tp1 - entry)
    if (risk > 0 && reward / risk >= 2) {
      setups.push({
        id: `setup_${ifvg.id}`,
        type: 'IFVG_ENTRY',
        direction: dir,
        symbol,
        timeframe,
        entryPrice: entry,
        stopLoss: sl,
        targets: [tp1, tp2],
        riskReward: reward / risk,
        confidence: 0.8,
        confluence: [`IFVG (${ifvg.originalType} failed)`, dir === 'long' ? 'Discount' : 'Premium', 'Inversion Confirmed'],
        timestamp: Date.now(),
        index: ifvg.index,
        status: 'pending'
      })
    }
  }

  for (const ote of oteZones) {
    if (!ote.active) continue
    // oteTop is always the numerically higher bound (swingHigh - 62% for
    // shorts), so both directions test the same interval.
    const inOTE = price <= ote.oteTop && price >= ote.oteBottom
    if (!inOTE) continue

    const dir = ote.direction
    const entry = ote.oteMid
    const sl = dir === 'long' ? ote.swingLow - (ote.swingHigh - ote.swingLow) * 0.1 : ote.swingHigh + (ote.swingHigh - ote.swingLow) * 0.1
    const tp1 = dir === 'long' ? ote.swingHigh : ote.swingLow
    const tp2 = dir === 'long' ? ote.swingHigh * 1.02 : ote.swingLow * 0.98
    const risk = Math.abs(entry - sl)
    const reward = Math.abs(tp1 - entry)
    // A 62–79% retracement entry with a stop beyond the origin naturally
    // produces ~1.8R to the prior extreme. Requiring 2R silently disables the
    // whole preset, so use the same 1.5R gate as the other setup families.
    if (risk > 0 && reward / risk >= 1.5) {
      setups.push({
        id: `setup_${ote.id}`,
        type: 'OTE_ENTRY',
        direction: dir,
        symbol,
        timeframe,
        entryPrice: entry,
        stopLoss: sl,
        targets: [tp1, tp2],
        riskReward: reward / risk,
        confidence: 0.7,
        confluence: ['OTE Zone (62-79%)', 'Equilibrium respected', dir === 'long' ? 'Discount' : 'Premium'],
        timestamp: Date.now(),
        index: ote.extremeIndex,
        status: 'pending'
      })
    }
  }

  if (structure.lastCHOCH && structure.lastMSS) {
    const dir = structure.trend === 'bullish' ? 'long' : 'short'
    const sl = structure.lastCHOCH.type === 'low' ? structure.lastCHOCH.price * 0.998 : structure.lastCHOCH.price * 1.002
    const tp1 = dir === 'long'
      ? liquidity.find(l => l.type === 'equalHighs' && !l.swept)?.price || price * 1.03
      : liquidity.find(l => l.type === 'equalLows' && !l.swept)?.price || price * 0.97
    const risk = Math.abs(price - sl)
    const reward = Math.abs(tp1 - price)
    if (risk > 0 && reward / risk >= 2) {
      setups.push({
        id: `setup_choch_${structure.lastCHOCH.index}`,
        type: 'CHOCH_REVERSAL',
        direction: dir,
        symbol,
        timeframe,
        entryPrice: price,
        stopLoss: sl,
        targets: [tp1],
        riskReward: reward / risk,
        confidence: 0.65,
        confluence: ['CHOCH + MSS', 'Displacement Confirmed', 'Liquidity Draw'],
        timestamp: Date.now(),
        index: structure.lastCHOCH.index,
        status: 'pending'
      })
    }
  }

  if (structure.lastBOS) {
    const dir = structure.trend === 'bullish' ? 'long' : 'short'
    const sl = structure.trend === 'bullish' ? structure.swings[structure.swings.length - 2].price * 0.998 : structure.swings[structure.swings.length - 2].price * 1.002
    const tp1 = dir === 'long'
      ? liquidity.find(l => l.type === 'swingHigh' && !l.swept)?.price || price * 1.02
      : liquidity.find(l => l.type === 'swingLow' && !l.swept)?.price || price * 0.98
    const risk = Math.abs(price - sl)
    const reward = Math.abs(tp1 - price)
    if (risk > 0 && reward / risk >= 1.5) {
      setups.push({
        id: `setup_bos_${structure.lastBOS.index}`,
        type: 'BOS_CONTINUATION',
        direction: dir,
        symbol,
        timeframe,
        entryPrice: price,
        stopLoss: sl,
        targets: [tp1],
        riskReward: reward / risk,
        confidence: 0.7,
        confluence: ['BOS Continuation', 'Trend Intact', 'Pullback Entry'],
        timestamp: Date.now(),
        index: structure.lastBOS.index,
        status: 'pending'
      })
    }
  }

  return setups.sort((a, b) => b.confidence - a.confidence).slice(0, 5)
}

export function analyzeSymbol(
  symbol: string,
  timeframe: string,
  candles: Candle[],
  currentPrice: number
): MarketAnalysis {
  const a = atr(candles)
  const structure = analyzeMarketStructure(candles)
  let fvgs = detectFVGs(candles, a)
  fvgs = updateFVGStatus(fvgs, candles)
  const ifvgs = detectIFVGs(fvgs)
  const oteZones = calculateOTEs(structure, candles)
  const premiumDiscount = calculatePremiumDiscount(structure, candles)
  const liquidity = detectLiquidity(structure.swings, candles)
  const analysis: MarketAnalysis = {
    symbol,
    timeframe,
    price: currentPrice,
    structure,
    fvgs,
    ifvgs,
    oteZones,
    premiumDiscount,
    liquidity,
    setups: [],
    bias: structure.trend,
    biasReason: '',
    lastUpdate: Date.now()
  }
  analysis.setups = generateSetups(analysis)

  if (structure.trend === 'bullish') {
    analysis.biasReason = `BOS at ${structure.lastBOS?.price?.toFixed(2)} · ${analysis.setups.filter(s => s.direction === 'long').length} long setups`
  } else if (structure.trend === 'bearish') {
    analysis.biasReason = `BOS at ${structure.lastBOS?.price?.toFixed(2)} · ${analysis.setups.filter(s => s.direction === 'short').length} short setups`
  } else {
    analysis.biasReason = 'Ranging · No clear structure'
  }

  return analysis
}