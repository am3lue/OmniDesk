import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BarChart2,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  TrendingUp,
  Zap
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import AreaChart from '../components/AreaChart'
import CandleChart from '../components/CandleChart'
import { useApp } from '../state/AppContext'
import { runBacktest, runWalkForward, monteCarloSimulation, type BacktestConfig, type BacktestResult, type WalkForwardWindow } from '../lib/backtestEngineV2'
import { fmtPct, fmtPrice, fmtUsd, fmtDateTime, timeAgo } from '../lib/format'
import { pineScripts } from '../data/pine'
import { EXAMPLE_STRATEGIES } from '../lib/strategyBuilder'
import { validateGraph } from '../lib/strategyBuilder'

const STRATEGY_PRESETS = [
  { id: 'SMC_AUTO', name: 'SMC Auto (Scanner)', desc: 'FVG/OTE/CHoCH/BOS from live scanner' },
  { id: 'FVG_TREND', name: 'FVG Trend Follow', desc: 'Bullish FVG in discount, Bearish FVG in premium' },
  { id: 'OTE_PULLBACK', name: 'OTE Pullback', desc: 'Enter at 70.5% retracement with FVG confluence' },
  { id: 'CHOCH_REVERSAL', name: 'CHoCH Reversal', desc: 'MSS-confirmed structure shifts with liquidity draw' },
  { id: 'PINE', name: 'Pine Script', desc: 'Backtest a Pine v6 script from the library' },
  { id: 'STRATEGY_BUILDER', name: 'Strategy Builder', desc: 'Backtest a visual strategy from the builder' }
]

const TIMEFRAMES = ['5m', '15m', '30m', '1h', '4h', '1d']
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT']

const PINE_SCRIPTS = Object.entries(pineScripts).map(([name, content]) => ({
  name: name.replace('.txt', '').replace(/-/g, ' '),
  filename: name,
  content
}))

export default function BacktestLab() {
  const { toast } = useApp()
  const [config, setConfig] = useState<BacktestConfig>({
    symbol: 'BTCUSDT',
    timeframe: '15m',
    startDate: Date.now() - 90 * 24 * 60 * 60 * 1000,
    endDate: Date.now(),
    initialEquity: 10000,
    riskPerTrade: 0.5,
    feeBps: 4,
    slippageBps: 1.5,
    leverage: 10,
    maxPositionPct: 200,
    strategy: 'SMC_AUTO'
  })
  const [result, setResult] = useState<BacktestResult | null>(null)
  const [walkForward, setWalkForward] = useState<WalkForwardWindow[] | null>(null)
  const [monteCarlo, setMonteCarlo] = useState<any>(null)
  const [running, setRunning] = useState(false)
  const [wfRunning, setWfRunning] = useState(false)
  const [mcRunning, setMcRunning] = useState(false)
  const [activeTab, setActiveTab] = useState<'results' | 'walkforward' | 'montecarlo' | 'trades' | 'pine' | 'builder'>('results')
  const [savedResults, setSavedResults] = useState<Array<{ id: string; name: string; result: BacktestResult; date: number }>>(() => {
    try { return JSON.parse(localStorage.getItem('omnidesk.backtests.v1') || '[]') } catch { return [] }
  })
  const [pineScriptModal, setPineScriptModal] = useState(false)
  const [selectedPineScript, setSelectedPineScript] = useState<{ name: string; filename: string; content: string } | null>(null)
  const [builderModal, setBuilderModal] = useState(false)
  const [selectedBuilderStrategy, setSelectedBuilderStrategy] = useState<{ name: string; graph: any } | null>(null)
  const [pineEditorContent, setPineEditorContent] = useState('')

  const runSingle = async () => {
    setRunning(true)
    try {
      let finalConfig = { ...config }
      
      if (config.strategy === 'PINE' && selectedPineScript) {
        finalConfig = { ...config, pineScript: selectedPineScript.content, pineScriptName: selectedPineScript.name }
      } else if (config.strategy === 'STRATEGY_BUILDER' && selectedBuilderStrategy) {
        finalConfig = { ...config, strategyGraph: selectedBuilderStrategy.graph }
      }
      
      const res = await runBacktest(finalConfig)
      setResult(res)
      setWalkForward(null)
      setMonteCarlo(null)
      toast('success', 'Backtest complete', `${res.summary.trades} trades · ${res.summary.retPct.toFixed(2)}% return · PF ${res.summary.pf.toFixed(2)}`)
    } catch (e: any) {
      toast('error', 'Backtest failed', e.message)
    } finally {
      setRunning(false)
    }
  }

  const runWF = async () => {
    setWfRunning(true)
    try {
      let finalConfig = { ...config }
      
      if (config.strategy === 'PINE' && selectedPineScript) {
        finalConfig = { ...config, pineScript: selectedPineScript.content, pineScriptName: selectedPineScript.name }
      } else if (config.strategy === 'STRATEGY_BUILDER' && selectedBuilderStrategy) {
        finalConfig = { ...config, strategyGraph: selectedBuilderStrategy.graph }
      }
      
      const windows = await runWalkForward(finalConfig, 6, 3)
      setWalkForward(windows)
      toast('success', 'Walk-forward complete', `${windows.length} windows tested`)
    } catch (e: any) {
      toast('error', 'Walk-forward failed', e.message)
    } finally {
      setWfRunning(false)
    }
  }

  const runMC = async () => {
    if (!result) { toast('error', 'Run a backtest first'); return }
    setMcRunning(true)
    try {
      const mc = monteCarloSimulation(result.trades, 500, config.initialEquity)
      setMonteCarlo(mc)
      toast('success', 'Monte Carlo complete', `Ruin probability: ${(mc.ruinProbability * 100).toFixed(1)}%`)
    } catch (e: any) {
      toast('error', 'Monte Carlo failed', e.message)
    } finally {
      setMcRunning(false)
    }
  }

  const saveResult = () => {
    if (!result) return
    const name = prompt('Save as:', `${config.symbol} ${config.timeframe} ${config.strategy}`)
    if (!name) return
    const entry = { id: `bt_${Date.now()}`, name, result, date: Date.now() }
    setSavedResults(prev => [entry, ...prev.slice(0, 19)])
    localStorage.setItem('omnidesk.backtests.v1', JSON.stringify([entry, ...savedResults.slice(0, 19)]))
    toast('success', 'Backtest saved', name)
  }

  const equityData = useMemo(() => result?.equityCurve.map(([t, v]) => v) || [], [result])
  const drawdownData = useMemo(() => result?.drawdownCurve.map(([t, v]) => v) || [], [result])

  const monthlyLabels = useMemo(() => {
    if (!result) return []
    return Object.entries(result.monthlyReturns).map(([month, ret]) => ({ month, ret }))
  }, [result])

  return (
    <>
      <PageHead
        eyebrow="Backtest Lab"
        title="Validate before you allocate."
        description="Full historical simulation with walk-forward analysis and Monte Carlo stress testing. SMC strategies tested on real Binance data with realistic fees, slippage, and margin logic."
        actions={
          <>
            <select value={config.strategy} onChange={e => setConfig(prev => ({ ...prev, strategy: e.target.value as any }))} className="select-small">
              {STRATEGY_PRESETS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {config.strategy === 'PINE' && (
              <button className="btn ghost" onClick={() => { setSelectedPineScript(null); setPineEditorContent(''); setPineScriptModal(true) }}>
                <FileCode2 size={15} /> Select / Edit Script
              </button>
            )}
            {config.strategy === 'STRATEGY_BUILDER' && (
              <button className="btn ghost" onClick={() => setBuilderModal(true)}>
                <Settings size={15} /> Select Strategy
              </button>
            )}
            <button className="btn primary" onClick={runSingle} disabled={running}>
              <Play size={15} /> {running ? 'Running…' : 'Run Backtest'}
            </button>
          </>
        }
      />

      <section className="config-panel panel">
        <div className="panel-head"><div><span className="eyebrow">Configuration</span><h3>Simulation Parameters</h3></div></div>
        <div className="config-grid">
          <label className="field"><span>Symbol</span>
            <select value={config.symbol} onChange={e => setConfig(prev => ({ ...prev, symbol: e.target.value }))}>
              {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="field"><span>Timeframe</span>
            <select value={config.timeframe} onChange={e => setConfig(prev => ({ ...prev, timeframe: e.target.value }))}>
              {TIMEFRAMES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="field"><span>Start Date</span>
            <input type="date" value={new Date(config.startDate).toISOString().split('T')[0]} onChange={e => setConfig(prev => ({ ...prev, startDate: new Date(e.target.value).getTime() }))} />
          </label>
          <label className="field"><span>End Date</span>
            <input type="date" value={new Date(config.endDate).toISOString().split('T')[0]} onChange={e => setConfig(prev => ({ ...prev, endDate: new Date(e.target.value).getTime() }))} />
          </label>
          <label className="field"><span>Initial Equity (USDT)</span>
            <input type="number" value={config.initialEquity} onChange={e => setConfig(prev => ({ ...prev, initialEquity: Number(e.target.value) }))} />
          </label>
          <label className="field"><span>Risk per Trade (%)</span>
            <input type="number" step="0.1" min="0.1" max="5" value={config.riskPerTrade} onChange={e => setConfig(prev => ({ ...prev, riskPerTrade: Number(e.target.value) }))} />
          </label>
          <label className="field"><span>Fee (bps)</span>
            <input type="number" step="0.1" value={config.feeBps} onChange={e => setConfig(prev => ({ ...prev, feeBps: Number(e.target.value) }))} />
          </label>
          <label className="field"><span>Slippage (bps)</span>
            <input type="number" step="0.1" value={config.slippageBps} onChange={e => setConfig(prev => ({ ...prev, slippageBps: Number(e.target.value) }))} />
          </label>
          <label className="field"><span>Leverage</span>
            <input type="number" min="1" max="100" value={config.leverage} onChange={e => setConfig(prev => ({ ...prev, leverage: Number(e.target.value) }))} />
          </label>
          <label className="field"><span>Max Position %</span>
            <input type="number" min="10" max="500" value={config.maxPositionPct} onChange={e => setConfig(prev => ({ ...prev, maxPositionPct: Number(e.target.value) }))} />
          </label>
        </div>
        <div className="panel-foot">
          <span>Data: Binance public klines · Fee: {config.feeBps}bps · Slippage: {config.slippageBps}bps</span>
          <span className="muted">Margin: isolated · Liquidation: entry × (1 − 1/lev + 0.5%)</span>
        </div>
      </section>

      {result && (
        <>
          <section className="results-hero panel">
            <div className="hero-stats">
              <div className={`stat ${result.summary.net >= 0 ? 'positive' : 'negative'}`}><span>Net PnL</span><strong>{fmtUsd(result.summary.net)}</strong><small>{fmtPct(result.summary.retPct)}</small></div>
              <div className="stat"><span>Total Trades</span><strong>{result.summary.trades}</strong><small>{result.summary.wins}W / {result.summary.losses}L</small></div>
              <div className="stat"><span>Win Rate</span><strong>{result.summary.winRate.toFixed(1)}%</strong><small>Expectancy {result.summary.expectancyR.toFixed(2)}R</small></div>
              <div className="stat"><span>Profit Factor</span><strong>{result.summary.pf.toFixed(2)}</strong><small>Max DD {result.summary.maxDdPct.toFixed(1)}%</small></div>
              <div className="stat"><span>Avg Win</span><strong className="up">{fmtUsd(result.summary.avgWin)}</strong></div>
              <div className="stat"><span>Avg Loss</span><strong className="down">{fmtUsd(result.summary.avgLoss)}</strong></div>
              <div className="stat"><span>Best Trade</span><strong className="up">{result.summary.bestR.toFixed(2)}R</strong></div>
              <div className="stat"><span>Worst Trade</span><strong className="down">{result.summary.worstR.toFixed(2)}R</strong></div>
            </div>
            <div className="hero-actions">
              <button className="btn ghost" onClick={runWF} disabled={wfRunning}><Brain size={14} /> {wfRunning ? 'Running…' : 'Walk-Forward'}</button>
              <button className="btn ghost" onClick={runMC} disabled={mcRunning || !result}><BarChart2 size={14} /> {mcRunning ? 'Running…' : 'Monte Carlo (500)'}</button>
              <button className="btn ghost" onClick={saveResult}><Save size={14} /> Save Result</button>
            </div>
          </section>

          {result.warnings?.length > 0 && (
            <section className="panel bt-warnings" role="status">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">Run Notes · {result.dataSource === 'sim' ? 'Simulated feed' : result.dataSource === 'live' ? 'Binance klines' : 'Unknown feed'}</span>
                  <h3>What this test actually used</h3>
                </div>
              </div>
              <ul>
                {result.warnings.map((warning, i) => (
                  <li key={i}>{warning}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="tabs">
            <button className={activeTab === 'results' ? 'active' : ''} onClick={() => setActiveTab('results')}>Equity & Drawdown</button>
            <button className={activeTab === 'walkforward' ? 'active' : ''} onClick={() => setActiveTab('walkforward')}>Walk-Forward</button>
            <button className={activeTab === 'montecarlo' ? 'active' : ''} onClick={() => setActiveTab('montecarlo')}>Monte Carlo</button>
            <button className={activeTab === 'trades' ? 'active' : ''} onClick={() => setActiveTab('trades')}>Trade Ledger ({result.trades.length})</button>
            <button className={activeTab === 'pine' ? 'active' : ''} onClick={() => setActiveTab('pine')}>Pine Script</button>
            <button className={activeTab === 'builder' ? 'active' : ''} onClick={() => setActiveTab('builder')}>Strategy Builder</button>
          </div>

          {activeTab === 'results' && (
            <div className="grid-2">
              <section className="panel chart-panel">
                <div className="panel-head"><div><span className="eyebrow">Equity Curve</span><h3>Portfolio Value Over Time</h3></div></div>
                <AreaChart data={equityData} height={350} color="#c8ff5e" baseline={config.initialEquity} />
              </section>
              <section className="panel chart-panel">
                <div className="panel-head"><div><span className="eyebrow">Drawdown</span><h3>Peak-to-Valley</h3></div></div>
                <AreaChart data={drawdownData} height={350} color="#fb7185" showAxis />
              </section>
            </div>
          )}

          {activeTab === 'walkforward' && walkForward && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">Walk-Forward Analysis</span>
                  <h3>Strategy selected on train · results reported on unseen test</h3>
                </div>
              </div>
              <p className="bt-wf-note">
                {result.config.strategy === 'PINE' || result.config.strategy === 'STRATEGY_BUILDER'
                  ? 'This preset has no parameter grid to tune, so both segments use the same rules. Test columns are still out-of-sample.'
                  : 'Each window ranks the four SMC presets on the train segment, then applies the winner to the following test segment. Train Return is in-sample and is shown for reference only; every Test column is out-of-sample.'}
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Window</th><th>Train Period</th><th>Test Period</th><th>Selected</th><th>Train Ret</th><th>Test Trades</th><th>Test Return</th><th>PF</th><th>Max DD</th><th>Expectancy</th></tr></thead>
                  <tbody>
                    {walkForward.map((w, i) => (
                      <tr key={i}>
                        <td>#{i + 1}</td>
                        <td>{fmtDateTime(w.trainStart)} → {fmtDateTime(w.trainEnd)}</td>
                        <td>{fmtDateTime(w.testStart)} → {fmtDateTime(w.testEnd)}</td>
                        <td><span className="badge badge-accent">{w.selectedStrategy}</span></td>
                        <td className="muted">{fmtPct(w.trainResult.summary.retPct)}</td>
                        <td>{w.result.summary.trades}</td>
                        <td className={w.result.summary.retPct >= 0 ? 'up' : 'down'}>{fmtPct(w.result.summary.retPct)}</td>
                        <td>{w.result.summary.pf.toFixed(2)}</td>
                        <td>{w.result.summary.maxDdPct.toFixed(1)}%</td>
                        <td>{w.result.summary.expectancyR.toFixed(2)}R</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {walkForward.length > 0 && (
                <div className="wf-summary">
                  <div className="stat"><span>Avg Test Return</span><strong>{fmtPct(walkForward.reduce((s, w) => s + w.result.summary.retPct, 0) / walkForward.length)}</strong></div>
                  <div className="stat"><span>Profitable Windows</span><strong>{walkForward.filter(w => w.result.summary.retPct > 0).length} / {walkForward.length}</strong></div>
                  <div className="stat"><span>Avg PF</span><strong>{(walkForward.reduce((s, w) => s + w.result.summary.pf, 0) / walkForward.length).toFixed(2)}</strong></div>
                  <div className="stat"><span>Consistency</span><strong>{fmtPct(walkForward.filter(w => w.result.summary.retPct > 0).length / walkForward.length * 100)}</strong></div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'montecarlo' && monteCarlo && (
            <section className="panel">
              <div className="panel-head"><div><span className="eyebrow">Monte Carlo Simulation</span><h3>500 randomized trade sequences</h3></div></div>
              <div className="mc-stats">
                <div className="stat"><span>Ruin Probability (≤10% equity)</span><strong className={monteCarlo.ruinProbability > 0.1 ? 'down' : 'up'}>{(monteCarlo.ruinProbability * 100).toFixed(1)}%</strong></div>
                <div className="stat"><span>Median Final Equity</span><strong>{fmtUsd(monteCarlo.percentile50[monteCarlo.percentile50.length - 1])}</strong></div>
                <div className="stat"><span>5th Percentile</span><strong>{fmtUsd(monteCarlo.percentile5[monteCarlo.percentile5.length - 1])}</strong></div>
                <div className="stat"><span>95th Percentile</span><strong>{fmtUsd(monteCarlo.percentile95[monteCarlo.percentile95.length - 1])}</strong></div>
              </div>
              <AreaChart data={monteCarlo.percentile50} height={300} color="#6ea8fe" baseline={config.initialEquity} />
              <div className="mc-fan">
                <AreaChart data={monteCarlo.percentile5} height={150} color="#fb7185" showAxis />
                <AreaChart data={monteCarlo.percentile95} height={150} color="#3ddc97" showAxis />
              </div>
            </section>
          )}

          {activeTab === 'trades' && (
            <section className="panel">
              <div className="panel-head"><div><span className="eyebrow">Trade Ledger</span><h3>{result.trades.length} executed trades</h3></div></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>#</th><th>Side</th><th>Entry</th><th>Exit</th><th>Qty</th><th>PnL</th><th>R</th><th>Entry Time</th><th>Exit Time</th></tr></thead>
                  <tbody>
                    {result.trades.map((t, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        <td><Badge tone={t.side === 1 ? 'green' : 'red'}>{t.side === 1 ? 'LONG' : 'SHORT'}</Badge></td>
                        <td>{fmtPrice(t.entry)}</td>
                        <td>{fmtPrice(t.exit)}</td>
                        <td>{fmtPrice(t.qty)}</td>
                        <td className={t.pnl >= 0 ? 'up' : 'down'}>{fmtUsd(t.pnl)}</td>
                        <td>{t.r.toFixed(2)}R</td>
                        <td className="muted">{fmtDateTime(t.entryTime)}</td>
                        <td className="muted">{fmtDateTime(t.exitTime)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {activeTab === 'pine' && (
            <section className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">Pine Script</span><h3>Pine v6 Script Backtesting</h3></div>
                <Badge tone={selectedPineScript ? 'green' : 'amber'}>{selectedPineScript ? selectedPineScript.name : 'No script selected'}</Badge>
              </div>
              
              <div className="pine-editor">
                <div className="editor-toolbar">
                  <select value={selectedPineScript?.filename || ''} onChange={async e => {
                    const filename = e.target.value
                    if (!filename) { setSelectedPineScript(null); setPineEditorContent(''); return }
                    const script = PINE_SCRIPTS.find(s => s.filename === filename)
                    if (script) {
                      // Fetch the actual content from the file
                      try {
                        const response = await fetch(`/src/data/pine/${filename}`)
                        const content = await response.text()
                        setSelectedPineScript({ ...script, content })
                        setPineEditorContent(content)
                      } catch {
                        setSelectedPineScript({ ...script, content: '' })
                        setPineEditorContent('')
                      }
                    } else {
                      setSelectedPineScript(null)
                      setPineEditorContent('')
                    }
                  }}>
                    <option value="">-- Select from library --</option>
                    {PINE_SCRIPTS.map(s => <option key={s.filename} value={s.filename}>{s.name}</option>)}
                  </select>
                  <button className="btn ghost" onClick={() => { setSelectedPineScript(null); setPineEditorContent('') }}>
                    <FileCode2 size={14} /> New Script
                  </button>
                  <button className="btn ghost" onClick={() => navigator.clipboard.writeText(pineEditorContent)}>
                    <Copy size={14} /> Copy
                  </button>
                  <button className="btn primary" onClick={() => {
                    const name = selectedPineScript?.name || 'Custom Script'
                    setSelectedPineScript({ name, filename: 'custom.txt', content: pineEditorContent })
                    setPineScriptModal(false)
                  }}>
                    <Check size={14} /> Use for Backtest
                  </button>
                </div>
                
                <textarea
                  className="pine-textarea"
                  value={pineEditorContent}
                  onChange={e => setPineEditorContent(e.target.value)}
                  placeholder={
                    "// Paste or write your Pine v6 script here\n" +
                    "// Example:\n" +
                    "// strategy(\"My Strategy\", overlay=true)\n" +
                    "// longCondition = ta.crossover(ta.sma(close, 20), ta.sma(close, 50))\n" +
                    "// if (longCondition)\n" +
                    "//     strategy.entry(\"Long\", strategy.long)"
                  }
                  spellCheck={false}
                />
                
                <div className="pine-info">
                  <small>Supported: strategy(), indicator(), ta.sma/ema/rsi/macd/atr/bb, crossover/crossunder, strategy.entry/close, input(), plot()</small>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'builder' && (
            <section className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">Strategy Builder</span><h3>Visual Strategy Backtesting</h3></div>
                <Badge tone={selectedBuilderStrategy ? 'green' : 'amber'}>{selectedBuilderStrategy ? selectedBuilderStrategy.name : 'No strategy selected'}</Badge>
              </div>

              <div className="builder-list">
                {Object.entries(EXAMPLE_STRATEGIES).map(([key, strat]) => (
                  <div key={key} className="builder-option" onClick={() => { setSelectedBuilderStrategy({ name: key, graph: strat }); setBuilderModal(false) }}>
                    <div>
                      <strong>{strat.metadata.name}</strong>
                      <small>{strat.metadata.description}</small>
                    </div>
                    <button className="btn primary small">Select</button>
                  </div>
                ))}
                
                <div className="builder-info">
                  <small>Create custom strategies in the <a href="#/strategy-builder">Strategy Builder</a> page, then select them here for backtesting.</small>
                </div>
              </div>
            </section>
          )}

        </>
      )}

      {!result && (
        <section className="panel empty-state">
          <Brain size={48} />
          <h3>No backtest results yet</h3>
          <p>Configure your parameters and run a simulation to see the equity curve, trade ledger, and advanced analytics.</p>
          <button className="btn primary" onClick={runSingle} disabled={running}>
            <Play size={15} /> Run First Backtest
          </button>
        </section>
      )}

      {savedResults.length > 0 && (
        <section className="panel">
          <div className="panel-head"><div><span className="eyebrow">Saved Backtests</span><h3>Historical Results</h3></div></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Symbol/TF</th><th>Strategy</th><th>Return</th><th>PF</th><th>Trades</th><th>Date</th><th/></tr></thead>
              <tbody>
                {savedResults.map(s => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.result.config.symbol} {s.result.config.timeframe}</td>
                    <td>{s.result.config.strategy}</td>
                    <td className={s.result.summary.retPct >= 0 ? 'up' : 'down'}>{fmtPct(s.result.summary.retPct)}</td>
                    <td>{s.result.summary.pf.toFixed(2)}</td>
                    <td>{s.result.summary.trades}</td>
                    <td className="muted">{fmtDateTime(s.date)}</td>
                    <td><button className="btn ghost danger small" onClick={() => setSavedResults(prev => prev.filter(x => x.id !== s.id))}><Trash2 size={12} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}