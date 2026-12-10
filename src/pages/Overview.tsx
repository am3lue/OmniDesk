import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  FlaskConical,
  Radio,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge, { sideTone, statusTone } from '../components/Badge'
import Stat from '../components/Stat'
import AreaChart from '../components/AreaChart'
import Sparkline from '../components/Sparkline'
import SymbolIcon from '../components/SymbolIcon'
import { useApp } from '../state/AppContext'
import type { BacktestData, SignalItem, SystemInfo } from '../types'
import signalData from '../data/signals.json'
import systemsData from '../data/systems.json'
import {
  fmtPct,
  fmtPrice,
  fmtSignedUsd,
  fmtUsd,
  symbolMeta,
  timeAgo,
} from '../lib/format'
import type { Route } from '../components/Shell'

const signals = (signalData.items as unknown as SignalItem[]) ?? []
const systems = systemsData as unknown as SystemInfo[]

const backtestModules = import.meta.glob<BacktestData>('../data/backtests/*.json', {
  eager: true,
  import: 'default',
})
const backtests = Object.values(backtestModules)

const STATUS_LABEL: Record<string, string> = {
  connected: 'Connected',
  paper: 'Paper',
  simulation: 'Simulation',
  offline: 'Bridge offline',
}

export default function Overview({ onNavigate }: { onNavigate: (r: Route) => void }) {
  const { quotes, history, accounts, activeAccount, getMetrics, settings, live, automation, pending, lastAutoRun } = useApp()

  const totalEquity = accounts.reduce((sum, a) => sum + getMetrics(a).equity, 0)
  const totalStart = accounts.reduce((sum, a) => sum + a.startingBalance, 0)
  const totalPnl = totalEquity - totalStart
  const activeMetrics = activeAccount ? getMetrics(activeAccount) : null

  const tickers = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map((symbol) => {
    const q = quotes[symbol]
    const closes = history[symbol]?.map((c) => c.c) ?? []
    return { symbol, q, closes }
  })

  const openSignals = signals
    .filter((s) => s.category === 'trading_signal' && (s.meta.status === 'open' || s.meta.status === 'partial'))
    .slice(0, 5)

  const curve = activeAccount
    ? activeAccount.equityCurve.length > 1
      ? activeAccount.equityCurve.map((p) => p.v)
      : [activeAccount.startingBalance, activeAccount.balance]
    : [0, 0]

  const ranked = [...backtests].sort((a, b) => b.summary.retPct - a.summary.retPct)
  const best = ranked[0]

  return (
    <>
      <PageHead
        eyebrow="Overview"
        title="Four systems. One desk."
        description="The signal board, the MySure SMC engine, the OmniPilot agent stack and the OpenScalp depth bridge — unified in a read-only workspace with a local paper book."
        actions={
          <>
            <span className={`feed-chip ${live ? 'live' : 'sim'}`}>
              <i className="dot" />
              {live ? 'Live market data' : 'Simulated market data'}
            </span>
            <button className="btn primary" onClick={() => onNavigate('desk')}>
              <Wallet size={15} /> Open paper desk
            </button>
          </>
        }
      />

      <section className="hero">
        <div className="hero-glow" />
        <div className="hero-main">
          <span className="hero-kicker">
            <ShieldCheck size={13} /> Paper execution only · no exchange keys
          </span>
          <h2>
            One workspace for signals, <em>structure</em> and execution.
          </h2>
          <p>
            Ingest a WhatsApp signal, validate it against the SMC playbook, inspect three years of
            backtest output, then rehearse the trade on a leverage-aware paper account. The four
            original projects keep their logic; this desk gives them a single surface.
          </p>
          <div className="hero-actions">
            <button className="btn primary" onClick={() => onNavigate('signals')}>
              <Radio size={15} /> Review signals
            </button>
            <button className="btn ghost" onClick={() => onNavigate('backtest')}>
              <FlaskConical size={15} /> Open backtest lab
            </button>
            <button className="btn ghost" onClick={() => onNavigate('agents')}>
              <Bot size={15} /> Agent console
            </button>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-panel-head">
            <span>Aggregate paper equity</span>
            <Badge tone={totalPnl >= 0 ? 'green' : 'red'} dot>
              {fmtPct((totalPnl / (totalStart || 1)) * 100)}
            </Badge>
          </div>
          <div className="hero-big">{fmtUsd(totalEquity, 2)}</div>
          <div className="hero-sub">
            {fmtSignedUsd(totalPnl)} across {accounts.length} accounts
          </div>
          <div className="hero-bars">
            {accounts.map((a) => {
              const m = getMetrics(a)
              const share = totalEquity > 0 ? (m.equity / totalEquity) * 100 : 0
              return (
                <div key={a.id} className="hero-bar-row">
                  <span>{a.name}</span>
                  <div className="hero-bar">
                    <i style={{ width: `${Math.max(3, share)}%` }} />
                  </div>
                  <strong>{fmtUsd(m.equity, 0)}</strong>
                </div>
              )
            })}
          </div>
          <button className="text-link" onClick={() => onNavigate('desk')}>
            Manage accounts <ArrowRight size={13} />
          </button>
        </div>
      </section>

      <section className={`auto-strip ${automation.killSwitch ? 'paused' : 'armed'}`}>
        <button className="auto-strip-main" onClick={() => onNavigate('automation')}>
          <span className={`auto-pulse ${automation.killSwitch ? 'off' : 'on'}`} />
          <div>
            <strong>
              Autopilot {automation.killSwitch ? 'paused' : `armed · ${automation.mode === 'auto' ? 'auto-fill' : 'review queue'}`}
            </strong>
            <small>
              {lastAutoRun
                ? `Last cycle ${timeAgo(lastAutoRun)} · ${automation.opened} opened · ${automation.closed} closed`
                : 'Signals and agent reads can execute paper orders automatically'}
            </small>
          </div>
        </button>
        <div className="auto-strip-stats">
          <span>{automation.cycles} cycles</span>
          <span>{automation.blocked} blocked</span>
          <span className={pending.length ? 'up' : ''}>{pending.length} pending</span>
        </div>
        <button className="text-link" onClick={() => onNavigate('automation')}>
          {automation.killSwitch ? 'Arm it' : 'Open autopilot'} <ArrowRight size={13} />
        </button>
      </section>

      <section className="ticker-grid">
        {tickers.map(({ symbol, q, closes }) => {
          const meta = symbolMeta(symbol)
          const up = (q?.changePct ?? 0) >= 0
          return (
            <button key={symbol} className="ticker-card" onClick={() => onNavigate('market')}>
              <div className="ticker-card-top">
                <div className="ticker-name">
                  <SymbolIcon symbol={symbol} size={32} />
                  <div>
                    <strong>{meta.base}<span>/USDT</span></strong>
                    <small>{meta.name}</small>
                  </div>
                </div>
                <Badge tone={up ? 'green' : 'red'}>
                  {up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                  {q ? fmtPct(q.changePct) : '—'}
                </Badge>
              </div>
              <div className="ticker-price">{q ? fmtPrice(q.price) : '—'}</div>
              <div className="ticker-foot">
                <span>24h {q ? `${fmtPrice(q.low)} – ${fmtPrice(q.high)}` : '—'}</span>
                <Sparkline data={closes.slice(-48)} width={86} height={26} color={up ? '#3ddc97' : '#fb7185'} />
              </div>
            </button>
          )
        })}
      </section>

      <section className="grid-2">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Paper desk</span>
              <h3>{activeAccount?.name ?? 'No account selected'}</h3>
            </div>
            <Badge tone="accent">{settings.source === 'sim' ? 'SIMULATED' : 'MARKET DATA'}</Badge>
          </div>
          {activeAccount && activeMetrics ? (
            <>
              <div className="metric-row">
                <div>
                  <span>Equity</span>
                  <strong>{fmtUsd(activeMetrics.equity)}</strong>
                </div>
                <div>
                  <span>Unrealized</span>
                  <strong className={activeMetrics.unrealized >= 0 ? 'up' : 'down'}>
                    {fmtSignedUsd(activeMetrics.unrealized)}
                  </strong>
                </div>
                <div>
                  <span>Free margin</span>
                  <strong>{fmtUsd(activeMetrics.freeMargin)}</strong>
                </div>
                <div>
                  <span>Leverage</span>
                  <strong>{activeAccount.leverage}×</strong>
                </div>
              </div>
              <div className="chart-wrap">
                <AreaChart
                  data={curve}
                  height={188}
                  color={totalPnl >= 0 ? '#c8ff5e' : '#fb7185'}
                  baseline={activeAccount.startingBalance}
                />
              </div>
              <div className="panel-foot">
                <span>{activeMetrics.openCount} open positions · {activeAccount.marginMode} margin</span>
                <button className="text-link" onClick={() => onNavigate('desk')}>
                  Trade <ArrowRight size={13} />
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <Wallet size={26} />
              <p>Create a paper account to start rehearsing trades.</p>
              <button className="btn primary" onClick={() => onNavigate('desk')}>Create account</button>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Ingestion</span>
              <h3>Live signal board</h3>
            </div>
            <button className="text-link" onClick={() => onNavigate('signals')}>
              View all <ArrowRight size={13} />
            </button>
          </div>
          <div className="signal-mini-list">
            {openSignals.map((s) => (
              <div key={s.id} className="signal-mini">
                <div className="signal-mini-left">
                  <SymbolIcon symbol={s.meta.pair?.replace('/', '') ?? 'BTCUSDT'} size={30} />
                  <div>
                    <strong>{s.meta.pair ?? 'Unparsed'}</strong>
                    <small>{s.chat} · {timeAgo(s.createdAt)}</small>
                  </div>
                </div>
                <div className="signal-mini-right">
                  <Badge tone={sideTone(s.meta.direction === 'short' ? 'short' : 'long')}>
                    {s.meta.direction?.toUpperCase() ?? 'WATCH'}
                  </Badge>
                  <Badge tone={statusTone(s.meta.status ?? 'open')}>{s.meta.status ?? 'open'}</Badge>
                </div>
              </div>
            ))}
          </div>
          <div className="panel-foot">
            <span>{signals.filter((s) => s.category === 'trading_signal').length} parsed signals in the demo board</span>
            <span className="muted">WhatsApp + Telegram schema</span>
          </div>
        </div>
      </section>

      <section className="grid-3">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Validation</span>
              <h3>MySure engine</h3>
            </div>
            <FlaskConical size={17} className="panel-icon" />
          </div>
          {best ? (
            <>
              <div className="big-figure">
                {fmtPct(best.summary.retPct)}
                <small>{best.symbol} · {best.interval}</small>
              </div>
              <div className="kv-list">
                <div><span>Trades</span><strong>{best.summary.trades}</strong></div>
                <div><span>Win rate</span><strong>{best.summary.winRate.toFixed(1)}%</strong></div>
                <div><span>Profit factor</span><strong>{best.summary.pf.toFixed(2)}</strong></div>
                <div><span>Max drawdown</span><strong>{best.summary.maxDdPct.toFixed(2)}%</strong></div>
              </div>
              <div className="panel-foot">
                <span>{ranked.length} datasets · 0.04% fee · 0.5% risk</span>
                <button className="text-link" onClick={() => onNavigate('backtest')}>Inspect</button>
              </div>
            </>
          ) : (
            <div className="empty-state"><p>No backtest files found.</p></div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Automation</span>
              <h3>System status</h3>
            </div>
            <Sparkles size={17} className="panel-icon" />
          </div>
          <div className="system-list">
            {systems.map((s) => (
              <div key={s.id} className="system-row">
                <div>
                  <strong>{s.name}</strong>
                  <small>{s.stack}</small>
                </div>
                <Badge
                  tone={
                    s.status === 'connected' || s.status === 'paper'
                      ? 'green'
                      : s.status === 'simulation'
                        ? 'amber'
                        : 'neutral'
                  }
                  dot
                >
                  {STATUS_LABEL[s.status] ?? s.status}
                </Badge>
              </div>
            ))}
          </div>
          <div className="panel-foot">
            <span>All execution remains local</span>
            <button className="text-link" onClick={() => onNavigate('agents')}>Agents</button>
          </div>
        </div>

        <div className="panel accent-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Next move</span>
              <h3>Rehearse a trade</h3>
            </div>
            <Wallet size={17} className="panel-icon" />
          </div>
          <p className="panel-copy">
            Pick a signal, size it against your account equity, set leverage and stop, then send it
            to the local matching engine. Every fill, fee and liquidation is simulated.
          </p>
          <div className="quick-facts">
            <div><span>Accounts</span><strong>{accounts.length}</strong></div>
            <div><span>Open positions</span><strong>{accounts.reduce((n, a) => n + a.positions.length, 0)}</strong></div>
            <div><span>Total fills</span><strong>{accounts.reduce((n, a) => n + a.fills.length, 0)}</strong></div>
          </div>
          <button className="btn primary wide" onClick={() => onNavigate('desk')}>
            Go to the desk <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </>
  )
}
