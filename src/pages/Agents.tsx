import { useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  FlaskConical,
  Network,
  Newspaper,
  PenLine,
  Radar,
  Send,
  ShieldCheck,
  Sigma,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import { useApp } from '../state/AppContext'
import type { AgentInfo } from '../types'
import agentsData from '../data/agents.json'
import { readMarket } from '../lib/indicators'
import { fmtNum, fmtPct, fmtPrice, fmtUsd } from '../lib/format'

const agents = agentsData as unknown as AgentInfo[]

const ICONS: Record<string, typeof TrendingUp> = {
  market: TrendingUp,
  quant: Sigma,
  backtest: FlaskConical,
  risk: ShieldCheck,
  exec: Zap,
  subacct: Network,
  news: Newspaper,
  square: PenLine,
  scout: Radar,
}

const STATUS_TONE: Record<string, 'green' | 'amber' | 'blue'> = {
  ready: 'green',
  armed: 'amber',
  simulation: 'blue',
}

interface Message {
  role: 'user' | 'agent'
  text: string
  at: number
}

const RISK = [
  ['Max order size', '$1,000'],
  ['Max drawdown', '5.0%'],
  ['Daily trade limit', '20'],
  ['Max slippage', '1.0%'],
  ['Kill switch', 'Inactive'],
  ['Execution mode', 'SIMULATION'],
]

export default function Agents() {
  const {
    quotes,
    history,
    activeAccount,
    getMetrics,
    toast,
    automation,
    pending,
    autoEvents,
    updateAutomation,
    runAutomation,
  } = useApp()
  const [symbol, setSymbol] = useState('BTCUSDT')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'agent',
      text: 'OmniPilot local preview online. I can read the cached candles, your paper account and the autopilot. Try "analyze BTC", "risk", "autopilot" or "run cycle".',
      at: Date.now(),
    },
  ])
  const scrollRef = useRef<HTMLDivElement>(null)

  const read = useMemo(() => {
    const candles = history[symbol] ?? []
    return readMarket(candles, quotes[symbol]?.price ?? 0)
  }, [history, quotes, symbol])

  const metrics = activeAccount ? getMetrics(activeAccount) : null

  const push = (m: Omit<Message, 'at'>) => {
    setMessages((prev) => [...prev, { ...m, at: Date.now() }])
    setTimeout(() => scrollRef.current?.scrollTo({ top: 99999, behavior: 'smooth' }), 30)
  }

  const runCommand = (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text) return
    push({ role: 'user', text })
    setInput('')
    const lower = text.toLowerCase()

    if (lower.includes('help')) {
      push({ role: 'agent', text: 'Commands: analyze BTC · risk · backtest · scan · autopilot · arm · pause · run cycle · mode. Analysis is read-only; execution only happens through the paper autopilot.' })
      return
    }
    if (lower.includes('autopilot')) {
      const last = autoEvents[0]
      push({
        role: 'agent',
        text: `Autopilot is ${automation.killSwitch ? 'PAUSED' : `ARMED in ${automation.mode} mode`}.\nSignal rule: ${automation.signal.enabled ? 'on' : 'off'} · ${automation.signal.maxOpen} max · ${automation.signal.riskPct}% risk per trade\nAgent rule: ${automation.agent.enabled ? 'on' : 'off'} · entry ≥ ${automation.agent.entryScore} · ${automation.agent.maxOpen} max\n${automation.cycles} cycles · ${automation.opened} opened · ${automation.closed} closed · ${pending.length} awaiting approval${last ? `\nLast event: ${last.status} ${last.symbol} — ${last.detail}` : ''}`,
      })
      return
    }
    if (/\b(arm|resume|engage)\b/.test(lower)) {
      updateAutomation({ killSwitch: false })
      push({ role: 'agent', text: 'Autopilot ARMED. Paper orders will fill on the next cycle using the rules on the Autopilot page. Say "pause" to stop entries instantly.' })
      return
    }
    if (/\b(pause|disarm|halt)\b/.test(lower)) {
      updateAutomation({ killSwitch: true })
      push({ role: 'agent', text: 'Kill switch engaged. No new entries or agent exits will be sent; open positions remain managed by their TP/SL.' })
      return
    }
    if (lower.includes('run cycle') || lower.includes('execute')) {
      if (automation.killSwitch) {
        push({ role: 'agent', text: 'The autopilot is paused. Say "arm" first, then "run cycle".' })
        return
      }
      runAutomation(true)
      push({ role: 'agent', text: 'Cycle triggered on the paper engine. Check the Autopilot page for the execution log and any proposals waiting for approval.' })
      return
    }
    if (lower.includes('risk')) {
      if (!metrics) {
        push({ role: 'agent', text: 'No active paper account. Create one on the desk first.' })
        return
      }
      push({
        role: 'agent',
        text: `Risk read for ${activeAccount?.name}: equity ${fmtUsd(metrics.equity)}, free margin ${fmtUsd(metrics.freeMargin)}, exposure ${fmtUsd(metrics.exposure)}. Daily PnL ${fmtPct(metrics.dayPnlPct)} against a ${activeAccount?.dailyLossLimitPct}% halt. ${metrics.dayPnlPct <= -(activeAccount?.dailyLossLimitPct ?? 0) ? 'New orders are BLOCKED by the daily guard.' : 'The guard is armed but not triggered.'}`,
      })
      return
    }
    if (lower.includes('backtest')) {
      push({ role: 'agent', text: 'The MySure engine produced six datasets. Open the Backtest lab for the equity curves and trade ledger. Headline: the current parameter set has negative expectancy on every tested window, so it is a lab result, not a deployable edge.' })
      return
    }
    if (lower.includes('scan')) {
      const rows = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT']
        .map((s) => `${s.replace('USDT', '')} ${quotes[s] ? fmtPct(quotes[s].changePct) : '—'}`)
        .join(' · ')
      push({ role: 'agent', text: `Momentum screen: ${rows}. This is a local snapshot of the public ticker, not an order recommendation.` })
      return
    }
    if (lower.includes('mode')) {
      push({ role: 'agent', text: 'BNB OmniPilot is pinned to EXECUTION_MODE=SIMULATION. LLM provider: Nemotron 3 Ultra (nvidia/nemotron-3-ultra) via OpenRouter. The Python orchestrator is not running in this browser build; this console is a local rule-based preview.' })
      return
    }

    const found = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'].find((s) => lower.includes(s.toLowerCase()))
    if (lower.includes('analyze') || found) {
      const sym = found ?? 'BTC'
      setSymbol(`${sym}USDT`)
      const candles = history[`${sym}USDT`] ?? []
      const price = quotes[`${sym}USDT`]?.price ?? 0
      const m = readMarket(candles, price)
      push({
        role: 'agent',
        text: `${sym}/USDT · trend ${m.trend} · score ${m.score}/100\nRSI ${m.rsi ? m.rsi.toFixed(1) : '—'} · EMA20 ${m.ema20 ? fmtPrice(m.ema20) : '—'} · EMA50 ${m.ema50 ? fmtPrice(m.ema50) : '—'}\nATR ${m.atr ? fmtNum(m.atr, 2) : '—'} (${m.atrPct ? m.atrPct.toFixed(2) : '—'}%) · vol ${m.volatility}\nRange: ${fmtPrice(m.support)} – ${fmtPrice(m.resistance)}\nPlan: ${m.plan.side.toUpperCase()} @ ${fmtPrice(m.plan.entry)} · stop ${fmtPrice(m.plan.stop)} · target ${fmtPrice(m.plan.target)} · ${m.plan.rr.toFixed(2)}R\n${m.bias}\nAdvisory only. Rehearse it on the paper desk.`,
      })
      return
    }

    push({
      role: 'agent',
      text: 'I did not match that command. This local preview understands analyze <symbol>, risk, backtest, scan, autopilot, arm, pause, run cycle, mode and help. The full OmniPilot orchestrator (LLM tool loop) is a separate Python service.',
    })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    runCommand()
  }

  return (
    <>
      <PageHead
        eyebrow="Agent console"
        title="Nine specialists, one simulation."
        description="The OmniPilot agent stack is represented read-only: market analyst, quant, backtester, risk guardian, execution, sub-account router, news sentinel, Square creator and token scout. The chat below is a local preview, not the Python orchestrator."
        actions={
          <>
            <span className="feed-chip paper"><ShieldCheck size={12} /> SIMULATION</span>
            <button className="btn ghost" onClick={() => { window.location.hash = '#/desk' }}>
              Open paper desk <ArrowRight size={14} />
            </button>
          </>
        }
      />

      <section className="agent-hero panel">
        <div className="agent-hero-left">
          <span className="hero-kicker"><Sparkles size={13} /> LLM engine · Nemotron 3 Ultra (via OpenRouter)</span>
          <h2>The pipeline is an assembly line, <em>not a oracle.</em></h2>
          <p>
            Each specialist produces a typed artifact: a market read, a quant report, a backtest,
            a risk verdict, an execution plan. The risk guardian sits between analysis and any
            order. In this workspace every order is paper-only.
          </p>
          <div className="agent-hero-stats">
            <div><span>Agents</span><strong>{agents.length}</strong></div>
            <div><span>Execution</span><strong>SIM</strong></div>
            <div><span>Max order</span><strong>$1,000</strong></div>
            <div><span>Kill switch</span><strong>off</strong></div>
          </div>
        </div>
        <div className="pipeline">
          {[
            ['Market', 'read'],
            ['Quant', 'model'],
            ['Backtest', 'validate'],
            ['Risk', 'gate'],
            ['Execution', 'sim'],
            ['Sub-account', 'route'],
          ].map(([label, sub], i) => (
            <div key={label} className="pipeline-step">
              <span>{sub}</span>
              <strong>{label}</strong>
              {i < 5 && <ArrowRight size={13} className="pipeline-arrow" />}
            </div>
          ))}
        </div>
      </section>

      <section className="agent-grid">
        {agents.map((a) => {
          const Icon = ICONS[a.id] ?? Bot
          return (
            <article key={a.id} className="agent-card">
              <div className="agent-card-top">
                <span className={`agent-icon ${a.status}`}><Icon size={17} /></span>
                <Badge tone={STATUS_TONE[a.status] ?? 'neutral'} dot>{a.status}</Badge>
              </div>
              <h3>{a.name}</h3>
              <small>{a.role}</small>
              <p>{a.desc}</p>
              <div className="tag-row">
                {a.tools.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
            </article>
          )
        })}
      </section>

      <div className="grid-2 wide-left">
        <div className="panel console-panel">
          <div className="panel-head">
            <div><span className="eyebrow">Local preview</span><h3>Agent console</h3></div>
            <Badge tone="accent" dot>paper control</Badge>
          </div>
          <div className="console" ref={scrollRef}>
            {messages.map((m, i) => (
              <div key={i} className={`console-msg ${m.role}`}>
                {m.role === 'agent' && <span className="console-avatar"><BrainCircuit size={14} /></span>}
                <div className="console-bubble">
                  <pre>{m.text}</pre>
                </div>
              </div>
            ))}
          </div>
          <div className="console-suggestions">
            {['analyze BTC', 'risk', 'autopilot', 'run cycle', 'scan'].map((s) => (
              <button key={s} onClick={() => runCommand(s)}>{s}</button>
            ))}
          </div>
          <form className="console-form" onSubmit={onSubmit}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the local preview…"
              aria-label="Agent command"
            />
            <button className="btn primary" type="submit"><Send size={14} /> Run</button>
          </form>
          <div className="panel-foot">
            <span>Local rule engine · no model call</span>
            <span className="muted">The Python OmniPilot API is not running</span>
          </div>
        </div>

        <div className="stack">
          <div className="panel">
            <div className="panel-head">
              <div><span className="eyebrow">Risk guardian</span><h3>Hard limits</h3></div>
              <ShieldCheck size={17} className="panel-icon" />
            </div>
            <div className="kv-list">
              {RISK.map(([k, v]) => (
                <div key={k}><span>{k}</span><strong className={v === 'SIMULATION' ? 'down' : ''}>{v}</strong></div>
              ))}
            </div>
            <div className="panel-foot"><span>Values mirror BNB-OmniPilot/.env · LLM: Nemotron 3 Ultra</span><span className="muted">not editable here</span></div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div><span className="eyebrow">{symbol} · live read</span><h3>Market snapshot</h3></div>
              <Badge tone={read.trend === 'bullish' ? 'green' : read.trend === 'bearish' ? 'red' : 'neutral'}>
                {read.trend}
              </Badge>
            </div>
            <div className="score-row">
              <div className="score-ring" style={{ ['--score' as string]: `${read.score}%` }}>
                <span>{read.score}</span>
                <small>/100</small>
              </div>
              <div className="score-copy">
                <strong>{read.bias}</strong>
                <span>RSI {read.rsi ? read.rsi.toFixed(1) : '—'} · ATR {read.atrPct ? `${read.atrPct.toFixed(2)}%` : '—'} · {read.volatility} vol</span>
              </div>
            </div>
            <div className="kv-list">
              <div><span>EMA 20 / 50</span><strong>{read.ema20 ? fmtPrice(read.ema20) : '—'} / {read.ema50 ? fmtPrice(read.ema50) : '—'}</strong></div>
              <div><span>Support</span><strong>{fmtPrice(read.support)}</strong></div>
              <div><span>Resistance</span><strong>{fmtPrice(read.resistance)}</strong></div>
              <div><span>Paper plan</span><strong>{read.plan.side.toUpperCase()} · {read.plan.rr.toFixed(2)}R</strong></div>
            </div>
            <button
              className="btn ghost wide"
              onClick={() => {
                toast('info', 'Plan is advisory', 'Use the desk ticket to size and rehearse it.')
                window.location.hash = '#/desk'
              }}
            >
              Rehearse on paper desk <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
