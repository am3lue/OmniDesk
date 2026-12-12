import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Globe,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
  Zap,
  X
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import SymbolIcon from '../components/SymbolIcon'
import Sparkline from '../components/Sparkline'
import AreaChart from '../components/AreaChart'
import CandleChart from '../components/CandleChart'
import { useApp } from '../state/AppContext'
import { fmtPct, fmtPrice, fmtUsd, timeAgo, seeded } from '../lib/format'
import { runFullScan, type ScanResult, type ScannerConfig, DEFAULT_SCANNER_CONFIG, loadScannerConfig, saveScannerConfig, getMarketSession, isKillZone } from '../lib/scanner'
import { analyzeSymbol } from '../lib/smc'

const TIMEFRAMES = ['5m', '15m', '30m', '1h', '4h', '1d']
const ALL_SYMBOLS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
  'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'MATICUSDT',
  'DOTUSDT', 'LTCUSDT', 'TRXUSDT', 'TONUSDT', 'SUIUSDT',
  'APTUSDT', 'ARBUSDT', 'OPUSDT', 'NEARUSDT', 'ATOMUSDT'
]

const SETUP_TYPE_LABELS: Record<string, string> = {
  FVG_ENTRY: 'FVG Entry',
  IFVG_ENTRY: 'IFVG Entry',
  OTE_ENTRY: 'OTE Entry',
  CHOCH_REVERSAL: 'CHoCH Reversal',
  BOS_CONTINUATION: 'BOS Continuation',
  MSS_SHIFT: 'MSS Shift'
}

const SETUP_TYPE_COLORS: Record<string, 'green' | 'red' | 'blue' | 'amber' | 'violet'> = {
  FVG_ENTRY: 'green',
  IFVG_ENTRY: 'violet',
  OTE_ENTRY: 'amber',
  CHOCH_REVERSAL: 'blue',
  BOS_CONTINUATION: 'green',
  MSS_SHIFT: 'red'
}

function chartSeries(seed: number, len = 50) {
  const rand = seeded(seed)
  let p = 100
  return Array.from({ length }, () => { p += (rand() - 0.48) * 3; return p })
}

export default function Scanner() {
  const { quotes, toast, settings } = useApp()
  const [config, setConfig] = useState<ScannerConfig>(loadScannerConfig)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [lastScanTime, setLastScanTime] = useState<number | null>(null)
  const [expandedSymbols, setExpandedSymbols] = useState<Set<string>>(new Set())
  const [selectedSetup, setSelectedSetup] = useState<{ setup: any; analysis: any } | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const scanIntervalRef = useRef<number | null>(null)
  const scanningRef = useRef(false)

  useEffect(() => {
    const saved = localStorage.getItem('omnidesk.lastscan.v1')
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ScanResult
        setResult(parsed)
        setLastScanTime(parsed.timestamp)
      } catch { }
    }
  }, [])

  useEffect(() => {
    saveScannerConfig(config)
    if (config.enabled) {
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current)
      scanIntervalRef.current = window.setInterval(() => runScan(false), config.intervalSec * 1000)
      runScan(false)
    } else {
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current)
    }
    return () => { if (scanIntervalRef.current) clearInterval(scanIntervalRef.current) }
  }, [config, settings.source])

  const runScan = async (manual = false) => {
    if (scanningRef.current) return
    scanningRef.current = true
    setScanning(true)
    setProgress({ done: 0, total: Math.max(1, config.symbols.length * config.timeframes.length) })
    try {
      const res = await runFullScan(config, settings.source, (done, total) => setProgress({ done, total }))
      setResult(res)
      setLastScanTime(Date.now())
      localStorage.setItem('omnidesk.lastscan.v1', JSON.stringify(res))
      if (manual) {
        toast(
          'success',
          'Scan complete',
          `${res.topSetups.length} high-confidence setups across ${res.analyses.length} market reads`,
        )
      }
    } catch (e: any) {
      toast('error', 'Scan failed', e.message)
    } finally {
      scanningRef.current = false
      setScanning(false)
      window.setTimeout(() => setProgress(null), 900)
    }
  }

  const toggleSymbol = (sym: string) => {
    setExpandedSymbols(prev => {
      const next = new Set(prev)
      if (next.has(sym)) next.delete(sym)
      else next.add(sym)
      return next
    })
  }

  const toggleSymbolConfig = (sym: string) => {
    setConfig(prev => ({
      ...prev,
      symbols: prev.symbols.includes(sym)
        ? prev.symbols.filter(s => s !== sym)
        : [...prev.symbols, sym]
    }))
  }

  const toggleTimeframe = (tf: string) => {
    setConfig(prev => ({
      ...prev,
      timeframes: prev.timeframes.includes(tf)
        ? prev.timeframes.filter(t => t !== tf)
        : [...prev.timeframes, tf]
    }))
  }

  const session = getMarketSession()
  const killZone = isKillZone()

  const topLong = result?.summary.bestLong
  const topShort = result?.summary.bestShort

  return (
    <>
      <PageHead
        eyebrow="Market Scanner"
        title="Every market. Every setup. One view."
        description="Real-time SMC analysis across symbols and timeframes. FVG, IFVG, OTE, CHoCH, BOS, Premium/Discount — scanned automatically on your schedule."
        actions={
          <>
            <button className="btn ghost" onClick={() => setConfigOpen(true)}>
              <Settings size={15} /> Config
            </button>
            <button className={config.enabled ? 'btn ghost danger' : 'btn primary'} onClick={() => runScan(true)} disabled={scanning}>
              {config.enabled ? <><Pause size={15} /> Auto-scan ON</> : <><Play size={15} /> Run Scan</>}
            </button>
          </>
        }
      />

      <section className="scanner-hero panel">
        <div className="scanner-hero-main">
          <div className="scanner-status">
            <span className={`scanner-dot ${config.enabled ? 'live' : 'paused'}`} />
            <strong>{config.enabled ? 'Auto-scanning' : 'Manual mode'}</strong>
            <small>{config.enabled ? `Every ${config.intervalSec}s · ${config.symbols.length} symbols · ${config.timeframes.length} TFs` : 'Click Run Scan to start'}</small>
          </div>
          <div className="session-badge">
            <span className={`session ${session}`}>{session.toUpperCase()}</span>
            {killZone && <span className="kill-zone"><Zap size={12} /> Kill Zone Active</span>}
          </div>
        </div>
        <div className="scanner-stats">
          <div className="stat"><span>Markets Scanned</span><strong>{result?.analyses.length ?? 0}</strong></div>
          <div className="stat"><span>Bullish Bias</span><strong className="up">{result?.summary.bullish ?? 0}</strong></div>
          <div className="stat"><span>Bearish Bias</span><strong className="down">{result?.summary.bearish ?? 0}</strong></div>
          <div className="stat"><span>Ranging</span><strong>{result?.summary.ranging ?? 0}</strong></div>
          <div className="stat"><span>Total Setups</span><strong>{result?.summary.totalSetups ?? 0}</strong></div>
          <div className="stat"><span>Qualified</span><strong className="up">{result?.topSetups.length ?? 0}</strong></div>
        </div>
        {progress && (
          <div className={`scan-progress${scanning ? ' running' : ''}`} aria-live="polite">
            <div className="scan-progress-copy">
              <span>{scanning ? 'Scanning markets…' : 'Scan complete'}</span>
              <strong>{progress.done} / {progress.total}</strong>
            </div>
            <div className="scan-progress-track">
              <i style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} />
            </div>
          </div>
        )}
        {lastScanTime && (
          <div className="scanner-last-update">
            Last scan: {timeAgo(lastScanTime)} · {new Date(lastScanTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' })} UTC
            {result?.failures?.length ? ` · ${result.failures.length} market reads failed` : ' · all requested markets returned'}
          </div>
        )}
      </section>

      {topLong && (
        <section className="panel best-setup long">
          <div className="best-setup-head">
            <Badge tone="green" dot>BEST LONG</Badge>
            <div>
              <strong>{topLong.symbol} {topLong.timeframe}</strong>
              <small>{SETUP_TYPE_LABELS[topLong.type] || topLong.type} · {Math.round(topLong.confidence * 100)}% conf · {topLong.riskReward.toFixed(2)}R</small>
            </div>
            <button className="btn ghost small" onClick={() => setSelectedSetup({ setup: topLong, analysis: result!.analyses.find(a => a.symbol === topLong.symbol && a.timeframe === topLong.timeframe) })}>
              <Maximize2 size={14} /> Details
            </button>
          </div>
          <div className="best-setup-levels">
            <div><span>Entry</span><strong>{fmtPrice(topLong.entryPrice)}</strong></div>
            <div><span>Stop</span><strong className="down">{fmtPrice(topLong.stopLoss)}</strong></div>
            <div><span>TP1</span><strong className="up">{fmtPrice(topLong.targets[0])}</strong></div>
            <div><span>TP2</span><strong className="up">{fmtPrice(topLong.targets[1])}</strong></div>
            <div><span>Confluence</span><span className="confluence-tags">{topLong.confluence.map((c, i) => <span key={i} className="tag">{c}</span>)}</span></div>
          </div>
        </section>
      )}

      {topShort && (
        <section className="panel best-setup short">
          <div className="best-setup-head">
            <Badge tone="red" dot>BEST SHORT</Badge>
            <div>
              <strong>{topShort.symbol} {topShort.timeframe}</strong>
              <small>{SETUP_TYPE_LABELS[topShort.type] || topShort.type} · {Math.round(topShort.confidence * 100)}% conf · {topShort.riskReward.toFixed(2)}R</small>
            </div>
            <button className="btn ghost small" onClick={() => setSelectedSetup({ setup: topShort, analysis: result!.analyses.find(a => a.symbol === topShort.symbol && a.timeframe === topShort.timeframe) })}>
              <Maximize2 size={14} /> Details
            </button>
          </div>
          <div className="best-setup-levels">
            <div><span>Entry</span><strong>{fmtPrice(topShort.entryPrice)}</strong></div>
            <div><span>Stop</span><strong className="up">{fmtPrice(topShort.stopLoss)}</strong></div>
            <div><span>TP1</span><strong className="down">{fmtPrice(topShort.targets[0])}</strong></div>
            <div><span>TP2</span><strong className="down">{fmtPrice(topShort.targets[1])}</strong></div>
            <div><span>Confluence</span><span className="confluence-tags">{topShort.confluence.map((c, i) => <span key={i} className="tag">{c}</span>)}</span></div>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <div><span className="eyebrow">All Markets</span><h3>Real-time SMC Analysis</h3></div>
          <div className="panel-actions">
            <input className="input search-input" placeholder="Filter symbols..." onChange={e => setFilter(e.target.value)} />
            <button className="btn ghost small" onClick={() => runScan(true)} disabled={scanning}>
              <RefreshCw size={13} className={scanning ? 'spin' : ''} /> {scanning ? 'Scanning…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="symbol-filters">
          <div className="filter-group">
            <span className="filter-label">Timeframes</span>
            {TIMEFRAMES.map(tf => (
              <button key={tf} className={config.timeframes.includes(tf) ? 'active' : ''} onClick={() => toggleTimeframe(tf)}>{tf}</button>
            ))}
          </div>
        </div>

        <div className="symbol-grid">
          {ALL_SYMBOLS
            .filter(s => config.symbols.includes(s))
            .filter(s => !filter || s.toLowerCase().includes(filter.toLowerCase()))
            .map(symbol => {
              const q = quotes[symbol]
              const analyses = result?.analyses.filter(a => a.symbol === symbol) || []
              const bestAnalysis = analyses.reduce((best, a) => (a.setups.length > (best?.setups.length || 0) ? a : best), analyses[0])
              const expanded = expandedSymbols.has(symbol)
              const setups = bestAnalysis?.setups || []
              const bias = bestAnalysis?.bias || 'neutral'
              const price = q?.price || bestAnalysis?.price || 0

              return (
                <article key={symbol} className={`symbol-card ${expanded ? 'expanded' : ''} ${bias === 'bullish' ? 'bullish' : bias === 'bearish' ? 'bearish' : ''}`}>
                  <header className="symbol-card-head" onClick={() => toggleSymbol(symbol)}>
                    <div className="symbol-info">
                      <SymbolIcon symbol={symbol} size={28} />
                      <div>
                        <strong>{symbol.replace('USDT', '')}</strong>
                        <small>{symbol}</small>
                      </div>
                    </div>
                    <div className="symbol-price">
                      <strong>{price ? fmtPrice(price) : '—'}</strong>
                      {q && <small className={q.changePct >= 0 ? 'up' : 'down'}>{fmtPct(q.changePct)}</small>}
                    </div>
                    <div className="symbol-bias">
                      <Badge tone={bias === 'bullish' ? 'green' : bias === 'bearish' ? 'red' : 'neutral'} dot>{bias}</Badge>
                    </div>
                    <div className="symbol-setup-count">
                      <Badge tone={setups.length > 0 ? 'green' : 'neutral'}>{setups.length} setups</Badge>
                    </div>
                    <ChevronDown size={16} className={expanded ? 'rotated' : ''} />
                  </header>

                  {expanded && (
                    <div className="symbol-expanded">
                      <div className="timeframe-tabs">
                        {config.timeframes.map(tf => {
                          const a = analyses.find(an => an.timeframe === tf)
                          return (
                            <button key={tf} className="tf-tab" onClick={() => setSelectedSetup({ setup: a?.setups[0], analysis: a })}>
                              {tf} {a && a.setups.length > 0 && <span className="tf-badge">{a.setups.length}</span>}
                            </button>
                          )
                        })}
                      </div>

                      {bestAnalysis && (
                        <div className="analysis-detail">
                          <div className="detail-grid">
                            <div className="detail-item"><span>Structure</span><strong>{bestAnalysis.structure.trend}</strong></div>
                            <div className="detail-item"><span>Equilibrium</span><strong>{fmtPrice(bestAnalysis.premiumDiscount.equilibrium)}</strong></div>
                            <div className="detail-item"><span>Zone</span><Badge tone={bestAnalysis.premiumDiscount.currentZone === 'premium' ? 'red' : bestAnalysis.premiumDiscount.currentZone === 'discount' ? 'green' : 'neutral'}>{bestAnalysis.premiumDiscount.currentZone}</Badge></div>
                            <div className="detail-item"><span>FVGs</span><strong>{bestAnalysis.fvgs.filter(f => f.status === 'fresh').length} fresh</strong></div>
                            <div className="detail-item"><span>IFVGs</span><strong>{bestAnalysis.ifvgs.length}</strong></div>
                            <div className="detail-item"><span>OTE Active</span><strong>{bestAnalysis.oteZones.filter(o => o.active).length}</strong></div>
                          </div>

                          {bestAnalysis.setups.length > 0 && (
                            <div className="setups-list">
                              {bestAnalysis.setups.slice(0, 3).map(s => (
                                <button key={s.id} className="setup-row" onClick={() => setSelectedSetup({ setup: s, analysis: bestAnalysis })}>
                                  <div className="setup-main">
                                    <Badge tone={SETUP_TYPE_COLORS[s.type] || 'neutral'}>{SETUP_TYPE_LABELS[s.type] || s.type}</Badge>
                                    <Badge tone={s.direction === 'long' ? 'green' : 'red'}>{s.direction.toUpperCase()}</Badge>
                                    <span className="setup-rr">{s.riskReward.toFixed(2)}R</span>
                                    <span className="setup-conf">{Math.round(s.confidence * 100)}%</span>
                                  </div>
                                  <div className="setup-levels">
                                    <span>E: {fmtPrice(s.entryPrice)}</span>
                                    <span className="sl">SL: {fmtPrice(s.stopLoss)}</span>
                                    <span className="tp">TP: {fmtPrice(s.targets[0])}</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="mini-chart">
                            {/* @ts-ignore */}
                            <Sparkline data={chartSeries(Number((symbol as string).split('').reduce((a: number, c: string) => a + c.charCodeAt(0), 0)))} width="100%" height={60} color={bias === 'bullish' ? '#3ddc97' : bias === 'bearish' ? '#fb7185' : '#8b98a5'} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
        </div>

        {!result?.analyses.length && !scanning && (
          <div className="empty-state panel">
            <Radio size={24} />
            <p>No scan data yet. Run a scan to analyze markets.</p>
            <button className="btn primary" onClick={() => runScan(true)} disabled={scanning}>
              <Play size={15} /> Run First Scan
            </button>
          </div>
        )}

        {!result?.analyses.length && scanning && (
          <div className="scan-skeleton">
            {Array.from({ length: 6 }).map((_, i) => (
              <div className="skel skel-row" key={i} />
            ))}
          </div>
        )}
      </section>

      <Modal open={configOpen} onClose={() => setConfigOpen(false)} title="Scanner Configuration" width={640}>
        <div className="config-section">
          <h4>Symbols ({config.symbols.length} selected)</h4>
          <div className="symbol-multi-select">
            {ALL_SYMBOLS.map(s => (
              <label key={s} className="symbol-checkbox">
                <input type="checkbox" checked={config.symbols.includes(s)} onChange={() => toggleSymbolConfig(s)} />
                <span>{s.replace('USDT', '')}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="config-section">
          <h4>Timeframes ({config.timeframes.length} selected)</h4>
          <div className="tf-multi-select">
            {TIMEFRAMES.map(tf => (
              <label key={tf} className="tf-checkbox">
                <input type="checkbox" checked={config.timeframes.includes(tf)} onChange={() => toggleTimeframe(tf)} />
                <span>{tf}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="config-grid">
          <label className="field">
            <span>Scan Interval (seconds)</span>
            <input type="number" min={30} max={3600} value={config.intervalSec} onChange={e => setConfig(prev => ({ ...prev, intervalSec: Number(e.target.value) }))} />
          </label>
          <label className="field">
            <span>Min Confidence</span>
            <input type="range" min={0.5} max={0.95} step={0.05} value={config.minConfidence} onChange={e => setConfig(prev => ({ ...prev, minConfidence: Number(e.target.value) }))} />
            <small className="field-hint">{Math.round(config.minConfidence * 100)}%</small>
          </label>
          <label className="field">
            <span>Min Risk:Reward</span>
            <input type="range" min={1} max={5} step={0.5} value={config.minRR} onChange={e => setConfig(prev => ({ ...prev, minRR: Number(e.target.value) }))} />
            <small className="field-hint">{config.minRR}R</small>
          </label>
        </div>

        <div className="toggle-list">
          <label className="toggle-row">
            <div><strong>Auto-scan enabled</strong><span>Run automatically on interval</span></div>
            <input type="checkbox" className="switch" checked={config.enabled} onChange={e => setConfig(prev => ({ ...prev, enabled: e.target.checked }))} />
          </label>
          <label className="toggle-row">
            <div><strong>Require discount/premium</strong><span>Only long in discount, short in premium</span></div>
            <input type="checkbox" className="switch" checked={config.onlyDiscountPremium} onChange={e => setConfig(prev => ({ ...prev, onlyDiscountPremium: e.target.checked }))} />
          </label>
          <label className="toggle-row">
            <div><strong>Require displacement</strong><span>FVG/OTE must have displacement candles</span></div>
            <input type="checkbox" className="switch" checked={config.requireDisplacement} onChange={e => setConfig(prev => ({ ...prev, requireDisplacement: e.target.checked }))} />
          </label>
          <label className="toggle-row">
            <div><strong>Notify on new setups</strong><span>Toast when high-confidence setups appear</span></div>
            <input type="checkbox" className="switch" checked={config.notifyOnNew} onChange={e => setConfig(prev => ({ ...prev, notifyOnNew: e.target.checked }))} />
          </label>
        </div>
      </Modal>

      {selectedSetup && (
        <Modal open={true} onClose={() => setSelectedSetup(null)} title={`${selectedSetup.setup.symbol} ${selectedSetup.setup.timeframe} · ${SETUP_TYPE_LABELS[selectedSetup.setup.type] || selectedSetup.setup.type}`} width={800}>
          <div className="setup-detail-modal">
            <div className="setup-header">
              <Badge tone={selectedSetup.setup.direction === 'long' ? 'green' : 'red'}>{selectedSetup.setup.direction.toUpperCase()}</Badge>
              <Badge tone={SETUP_TYPE_COLORS[selectedSetup.setup.type] || 'neutral'}>{SETUP_TYPE_LABELS[selectedSetup.setup.type] || selectedSetup.setup.type}</Badge>
              <span className="setup-rr-large">{selectedSetup.setup.riskReward.toFixed(2)}R</span>
              <span className="setup-conf-large">{Math.round(selectedSetup.setup.confidence * 100)}% confidence</span>
            </div>

            <div className="setup-levels-grid">
              <div className="level-card entry"><span>Entry</span><strong>{fmtPrice(selectedSetup.setup.entryPrice)}</strong></div>
              <div className="level-card sl"><span>Stop Loss</span><strong>{fmtPrice(selectedSetup.setup.stopLoss)}</strong></div>
              <div className="level-card tp"><span>Target 1</span><strong>{fmtPrice(selectedSetup.setup.targets[0])}</strong></div>
              <div className="level-card tp"><span>Target 2</span><strong>{fmtPrice(selectedSetup.setup.targets[1])}</strong></div>
              <div className="level-card risk"><span>Risk $</span><strong>{fmtUsd(Math.abs(selectedSetup.setup.entryPrice - selectedSetup.setup.stopLoss) * 1)}</strong></div>
              <div className="level-card reward"><span>Reward $</span><strong>{fmtUsd(Math.abs(selectedSetup.setup.targets[0] - selectedSetup.setup.entryPrice) * 1)}</strong></div>
            </div>

            <div className="setup-confluence">
              <h4>Confluence</h4>
              <div className="confluence-tags">
                {selectedSetup.setup.confluence.map((c: string) => <span key={c} className="tag">{c}</span>)}
              </div>
            </div>

            {selectedSetup.analysis && (
              <div className="setup-charts">
                <div className="chart-half">
                  <h4>Price Action</h4>
                  <CandleChart
                    candles={selectedSetup.analysis.structure.swings.slice(-50).map((s: any) => ({
                      t: s.index * 60000,
                      o: s.price,
                      h: s.price,
                      l: s.price,
                      c: s.price,
                      v: 0
                    }))}
                    height={300}
                    markers={selectedSetup.analysis.fvgs.filter((f: any) => f.status === 'fresh').map((f: any) => ({
                      i: f.index,
                      price: f.mid,
                      kind: 'entry' as const,
                      side: f.type === 'bullish' ? 'long' as const : 'short' as const
                    }))}
                  />
                </div>
                <div className="chart-half">
                  <h4>Equity Projection</h4>
                  <AreaChart
                    data={Array.from({ length: 20 }, (_, i) => selectedSetup.setup.entryPrice * (1 + (i - 10) * 0.005))}
                    height={300}
                    color={selectedSetup.setup.direction === 'long' ? '#3ddc97' : '#fb7185'}
                    baseline={selectedSetup.setup.entryPrice}
                  />
                </div>
              </div>
            )}

            <div className="setup-action">
              <button className="btn primary" onClick={() => { window.location.hash = '#/desk'; toast('info', 'Open desk to place paper order', `${selectedSetup.setup.symbol} ${selectedSetup.setup.direction}`) }}>
                Rehearse on Paper Desk <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}