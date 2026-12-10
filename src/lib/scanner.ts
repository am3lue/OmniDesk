import { analyzeSymbol, type MarketAnalysis, type Setup } from './smc'
import { fetchKlines } from './priceFeed'
import { SYMBOLS } from './format'

export const SCANNER_KEY = 'omnidesk.scanner.v1'

export interface ScannerConfig {
  enabled: boolean
  intervalSec: number
  symbols: string[]
  timeframes: string[]
  minConfidence: number
  minRR: number
  onlyDiscountPremium: boolean
  requireDisplacement: boolean
  notifyOnNew: boolean
}

export interface ScanResult {
  timestamp: number
  analyses: MarketAnalysis[]
  topSetups: Setup[]
  summary: {
    bullish: number
    bearish: number
    ranging: number
    totalSetups: number
    bestLong: Setup | null
    bestShort: Setup | null
  }
}

export const DEFAULT_SCANNER_CONFIG: ScannerConfig = {
  enabled: false,
  intervalSec: 300,
  symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT'],
  timeframes: ['15m', '1h', '4h'],
  minConfidence: 0.7,
  minRR: 1.5,
  onlyDiscountPremium: true,
  requireDisplacement: true,
  notifyOnNew: true
}

export function loadScannerConfig(): ScannerConfig {
  try {
    const raw = localStorage.getItem(SCANNER_KEY)
    if (!raw) return DEFAULT_SCANNER_CONFIG
    return { ...DEFAULT_SCANNER_CONFIG, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SCANNER_CONFIG
  }
}

export function saveScannerConfig(cfg: ScannerConfig) {
  try {
    localStorage.setItem(SCANNER_KEY, JSON.stringify(cfg))
  } catch { }
}

export async function runFullScan(
  config: ScannerConfig,
  source: 'auto' | 'live' | 'sim' = 'auto'
): Promise<ScanResult> {
  const analyses: MarketAnalysis[] = []
  const allSetups: Setup[] = []

  for (const symbol of config.symbols) {
    for (const tf of config.timeframes) {
      try {
        const candles = await fetchKlines(symbol, tf, 500, source)
        if (candles.length < 50) continue

        const currentPrice = candles[candles.length - 1].c
        const analysis = analyzeSymbol(symbol, tf, candles, currentPrice)
        analyses.push(analysis)

        const filtered = analysis.setups.filter(s =>
          s.confidence >= config.minConfidence &&
          s.riskReward >= config.minRR &&
          (!config.onlyDiscountPremium || (
            (s.direction === 'long' && analysis.premiumDiscount.currentZone === 'discount') ||
            (s.direction === 'short' && analysis.premiumDiscount.currentZone === 'premium')
          )) &&
          (!config.requireDisplacement || s.confluence.some(c => c.includes('Displacement')))
        )
        allSetups.push(...filtered)
      } catch (e) {
        console.warn(`Scan failed for ${symbol} ${tf}:`, e)
      }
    }
  }

  const longs = allSetups.filter(s => s.direction === 'long').sort((a, b) => b.confidence - a.confidence)
  const shorts = allSetups.filter(s => s.direction === 'short').sort((a, b) => b.confidence - a.confidence)

  return {
    timestamp: Date.now(),
    analyses,
    topSetups: [...longs.slice(0, 3), ...shorts.slice(0, 3)].sort((a, b) => b.confidence - a.confidence),
    summary: {
      bullish: analyses.filter(a => a.bias === 'bullish').length,
      bearish: analyses.filter(a => a.bias === 'bearish').length,
      ranging: analyses.filter(a => a.bias === 'neutral').length,
      totalSetups: allSetups.length,
      bestLong: longs[0] || null,
      bestShort: shorts[0] || null
    }
  }
}

export function getLastScan(): ScanResult | null {
  try {
    const raw = localStorage.getItem('omnidesk.lastscan.v1')
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function saveLastScan(result: ScanResult) {
  try {
    localStorage.setItem('omnidesk.lastscan.v1', JSON.stringify(result))
  } catch { }
}

export function formatSetupForAlert(setup: Setup): string {
  const dir = setup.direction === 'long' ? '🟢 LONG' : '🔴 SHORT'
  const rr = setup.riskReward.toFixed(2)
  const conf = Math.round(setup.confidence * 100)
  return `${dir} ${setup.symbol} ${setup.timeframe} | Entry: ${setup.entryPrice.toFixed(4)} | SL: ${setup.stopLoss.toFixed(4)} | TP1: ${setup.targets[0]?.toFixed(4)} | RR: ${rr} | Conf: ${conf}% | ${setup.type}`
}

export function getMarketSession(): 'asian' | 'london' | 'ny' | 'overlap' | 'closed' {
  const now = new Date()
  const utcHour = now.getUTCHours()
  const utcMin = now.getUTCMinutes()
  const mins = utcHour * 60 + utcMin

  if (mins >= 0 && mins < 8 * 60) return 'asian'
  if (mins >= 8 * 60 && mins < 13 * 60) return 'london'
  if (mins >= 13 * 60 && mins < 17 * 60) return 'overlap'
  if (mins >= 17 * 60 && mins < 21 * 60) return 'ny'
  return 'closed'
}

export function isKillZone(): boolean {
  const session = getMarketSession()
  return session === 'london' || session === 'ny' || session === 'overlap'
}