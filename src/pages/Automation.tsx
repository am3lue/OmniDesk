import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CircleSlash,
  Eraser,
  Gauge,
  Pause,
  Play,
  Power,
  Radio,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import { useApp } from '../state/AppContext'
import {
  AGENT_UNIVERSE,
  agentAccount,
  agentReads,
  autoPositionCount,
  signalAccount,
  signalCandidate,
  type AutoEvent,
  type AutoStatus,
} from '../lib/automation'
import { fmtDateTime, fmtPrice, fmtUsd, timeAgo } from '../lib/format'
import type { SignalItem } from '../types'
import demoSignalData from '../data/signals.json'

const DEMO_SIGNALS = demoSignalData.items as unknown as SignalItem[]

const SOURCES: { id: SignalItem['source']; label: string }[] = [
  { id: 'telegram', label: 'Telegram' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'webhook', label: 'Webhook' },
  { id: 'manual', label: 'Manual' },
]

const INTERVALS = [5, 10, 30, 60]

export default function Automation() {
  const {
    accounts,
    activeId,
    quotes,
    history,
    signals,
    automation,
    autoEvents,
    pending,
    autoBusy,
    lastAutoRun,
    updateAutomation,
    updateSignalRule,
    updateAgentRule,
    runAutomation,
    approveProposal,
    rejectProposal,
    clearAutoEvents,
    resetAutomation,
  } = useApp()

  const [logFilter, setLogFilter] = useState<'all' | AutoStatus>('all')

  const armed = !automation.killSwitch
  const signalRule = automation.signal
  const agentRule = automation.agent

  const sAccount = useMemo(
    () => signalAccount(signalRule, accounts, activeId),
    [signalRule, accounts, activeId],
  )
  const aAccount = useMemo(
    () => agentAccount(agentRule, accounts, activeId),
    [agentRule, accounts, activeId],
  )

  const signalRows = useMemo(() => {
    if (!sAccount) return []
    const universe = signalRule.includeDemo ? [...signals, ...DEMO_SIGNALS] : signals
    return universe
      .filter((s) => s.category === 'trading_signal' && s.meta.status === 'open')
      .slice(0, 12)
      .map((s) => {
        const handled = automation.handledSignals.includes(s.id)
        const queued = pending.some((p) => p.origin === s.id)
        const candidate = signalCandidate(s, signalRule, sAccount, quotes)
        const proposal = candidate.proposal
        const state: 'ready' | 'queued' | 'handled' | 'blocked' = handled
          ? 'handled'
          : queued
            ? 'queued'
            : proposal
              ? 'ready'
              : 'blocked'
        return {
          id: s.id,
          pair: candidate.symbol ?? s.meta.pair ?? '—',
          chat: s.chat,
          side: s.meta.direction,
          confidence: s.meta.confidence,
          state,
          reason: state === 'handled' ? 'already actioned' : candidate.reason ?? 'manual ticket',
          notional: proposal?.notional ?? 0,
        }
      })
  }, [sAccount, signalRule, signals, automation.handledSignals, pending, quotes])

  const agentRows = useMemo(() => {
    if (!aAccount) return []
    return agentReads(agentRule, aAccount, quotes, history, automation.lastEntry)
  }, [aAccount, agentRule, quotes, history, automation.lastEntry])

  const readySignals = signalRows.filter((r) => r.state === 'ready').length
  const readyAgents = agentRows.filter((r) => r.action === 'open-long' || r.action === 'open-short').length

  const filteredLog = useMemo(
    () => (logFilter === 'all' ? autoEvents : autoEvents.filter((e) => e.status === logFilter)),
    [autoEvents, logFilter],
  )

  const totalAuto = accounts.reduce(
    (n, a) => n + a.positions.filter((p) => p.origin === 'signal' || p.origin === 'agent').length,
    0,
  )

  const toggleSymbol = (symbol: string) => {
    const has = agentRule.symbols.includes(symbol)
    updateAgentRule({
      symbols: has ? agentRule.symbols.filter((s) => s !== symbol) : [...agentRule.symbols, symbol],
    })
  }

  const toggleSource = (id: SignalItem['source']) => {
    const has = signalRule.sources.includes(id)
    updateSignalRule({
      sources: has ? signalRule.sources.filter((s) => s !== id) : [...signalRule.sources, id],
    })
  }

  return (
    <>
      <PageHead
        eyebrow="Automation"
        title="Signals and agents that pull the trigger."
        description="Two autopilots watch the signal board and the market model. When a setup clears your rules they size it by risk and open a paper position on the account you nominate. Every fill is simulated."
        actions={
          <>
            <button
              className="btn ghost"
              onClick={() => runAutomation(true)}
              disabled={autoBusy || !armed}
            >
              <Play size={15} /> {autoBusy ? 'Running…' : 'Run cycle now'}
            </button>
            <button
              className={armed ? 'btn ghost danger' : 'btn primary'}
              onClick={() => updateAutomation({ killSwitch: armed })}
            >
              {armed ? <><Pause size={15} /> Pause all</> : <><Power size={15} /> Arm autopilot</>}
            </button>
          </>
        }
      />

      <section className={`panel auto-hero ${armed ? 'armed' : 'paused'}`}>
        <div className="auto-hero-main">
          <span className={`auto-pulse ${armed ? 'on' : 'off'}`} />
          <div>
            <span className="eyebrow">Autopilot state</span>
            <h2>
              {armed
                ? automation.mode === 'auto'
                  ? 'Armed · executes paper orders automatically'
                  : 'Armed · queues proposals for your approval'
                : 'Paused · no new orders will be fired'}
            </h2>
            <p>
              {armed
                ? 'Each cycle reads the signal board and the EMA/RSI/ATR model, then fills through the local paper engine. The kill switch stops entries instantly; open positions stay managed by TP/SL.'
                : 'Arm the autopilot to start cycling. Positions and the paper engine keep running while paused, but no new entries or agent exits are sent.'}
            </p>
          </div>
        </div>

        <div className="auto-stats">
          <div><span>Cycles</span><strong>{automation.cycles}</strong><small>{lastAutoRun ? timeAgo(lastAutoRun) : 'never run'}</small></div>
          <div><span>Opened</span><strong>{automation.opened}</strong><small>paper entries</small></div>
          <div><span>Closed</span><strong>{automation.closed}</strong><small>agent exits</small></div>
          <div><span>Auto positions</span><strong>{totalAuto}</strong><small>{pending.length} awaiting approval</small></div>
        </div>

        <div className="auto-controls">
          <label className="toggle-row">
            <div>
              <strong>Master arm</strong>
              <span>{armed ? 'Cycling every ' + automation.intervalSec + 's' : 'Kill switch engaged'}</span>
            </div>
            <input
              type="checkbox"
              className="switch"
              checked={armed}
              onChange={(e) => updateAutomation({ killSwitch: !e.target.checked })}
            />
          </label>

          <div className="auto-control-row">
            <span className="auto-control-label">Execution</span>
            <div className="segmented">
              <button
                className={automation.mode === 'auto' ? 'active' : ''}
                onClick={() => updateAutomation({ mode: 'auto' })}
              >
                Auto-fill
              </button>
              <button
                className={automation.mode === 'review' ? 'active' : ''}
                onClick={() => updateAutomation({ mode: 'review' })}
              >
                Review queue
              </button>
            </div>
          </div>

          <div className="auto-control-row">
            <span className="auto-control-label">Cycle interval</span>
            <div className="segmented">
              {INTERVALS.map((sec) => (
                <button
                  key={sec}
                  className={automation.intervalSec === sec ? 'active' : ''}
                  onClick={() => updateAutomation({ intervalSec: sec })}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="auto-grid">
        <section className="panel auto-rule">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Channel 1</span>
              <h3>Signal autopilot</h3>
            </div>
            <label className="toggle-inline">
              <span>{signalRule.enabled ? 'on' : 'off'}</span>
              <input
                type="checkbox"
                className="switch"
                checked={signalRule.enabled}
                onChange={(e) => updateSignalRule({ enabled: e.target.checked })}
              />
            </label>
          </div>

          <p className="panel-copy small">
            Trades open posts from the board. The signal's own stop and first target are used when
            present; otherwise the position gets a 2R target and the stop comes from your rule.
          </p>

          <div className="form-grid">
            <label className="field">
              <span>Target account</span>
              <div className="select-wrap">
                <select
                  value={signalRule.accountId}
                  onChange={(e) => updateSignalRule({ accountId: e.target.value })}
                >
                  <option value="">Active desk ({accounts.find((a) => a.id === activeId)?.name ?? 'none'})</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </label>

            <label className="field">
              <span>Risk per trade (% equity)</span>
              <input
                inputMode="decimal"
                value={signalRule.riskPct}
                onChange={(e) => updateSignalRule({ riskPct: Math.max(0, Number(e.target.value) || 0) })}
              />
              <small className="field-hint">Capped by the account's own risk limit</small>
            </label>

            <label className="field">
              <span>Min parser confidence · {Math.round(signalRule.minConfidence * 100)}%</span>
              <input
                type="range"
                min={40}
                max={95}
                step={5}
                value={Math.round(signalRule.minConfidence * 100)}
                onChange={(e) => updateSignalRule({ minConfidence: Number(e.target.value) / 100 })}
              />
            </label>

            <label className="field">
              <span>Max entry drift (%)</span>
              <input
                inputMode="decimal"
                value={signalRule.maxDriftPct}
                onChange={(e) => updateSignalRule({ maxDriftPct: Math.max(0.1, Number(e.target.value) || 0) })}
              />
              <small className="field-hint">Skip if price has already run away from the posted entry</small>
            </label>

            <label className="field">
              <span>Max concurrent positions</span>
              <input
                inputMode="numeric"
                value={signalRule.maxOpen}
                onChange={(e) => updateSignalRule({ maxOpen: Math.max(1, Number(e.target.value) || 1) })}
              />
            </label>

            <div className="field">
              <span>Holds now</span>
              <div className="auto-readout">
                <strong>{sAccount ? autoPositionCount(sAccount, 'signal') : 0}</strong>
                <small>of {signalRule.maxOpen} · {readySignals} ready</small>
              </div>
            </div>
          </div>

          <div className="toggle-list">
            <label className="toggle-row">
              <div><strong>Require a stop loss</strong><span>Refuse posts that do not publish one.</span></div>
              <input
                type="checkbox"
                className="switch"
                checked={signalRule.requireStop}
                onChange={(e) => updateSignalRule({ requireStop: e.target.checked })}
              />
            </label>
            <label className="toggle-row">
              <div><strong>Include demo board</strong><span>Evaluate the 18 curated posts, not just your pasted ones.</span></div>
              <input
                type="checkbox"
                className="switch"
                checked={signalRule.includeDemo}
                onChange={(e) => updateSignalRule({ includeDemo: e.target.checked })}
              />
            </label>
          </div>

          <div className="chip-row">
            {SOURCES.map((src) => (
              <button
                key={src.id}
                className={`chip-toggle${signalRule.sources.includes(src.id) ? ' active' : ''}`}
                onClick={() => toggleSource(src.id)}
              >
                {signalRule.sources.includes(src.id) && <Check size={11} />}
                {src.label}
              </button>
            ))}
          </div>
        </section>

        <section className="panel auto-rule">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Channel 2</span>
              <h3>Agent autopilot</h3>
            </div>
            <label className="toggle-inline">
              <span>{agentRule.enabled ? 'on' : 'off'}</span>
              <input
                type="checkbox"
                className="switch"
                checked={agentRule.enabled}
                onChange={(e) => updateAgentRule({ enabled: e.target.checked })}
              />
            </label>
          </div>

          <p className="panel-copy small">
            Runs the EMA 20/50 + RSI + ATR model over the cached candles. Strong reads open a
            position with the model's stop and 2.6R target; a read back through 50 closes it.
          </p>

          <div className="form-grid">
            <label className="field">
              <span>Target account</span>
              <div className="select-wrap">
                <select
                  value={agentRule.accountId}
                  onChange={(e) => updateAgentRule({ accountId: e.target.value })}
                >
                  <option value="">Active desk ({accounts.find((a) => a.id === activeId)?.name ?? 'none'})</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </label>

            <label className="field">
              <span>Risk per trade (% equity)</span>
              <input
                inputMode="decimal"
                value={agentRule.riskPct}
                onChange={(e) => updateAgentRule({ riskPct: Math.max(0, Number(e.target.value) || 0) })}
              />
              <small className="field-hint">Capped by the account's own risk limit</small>
            </label>

            <label className="field">
              <span>Entry conviction · {agentRule.entryScore}</span>
              <input
                type="range"
                min={55}
                max={90}
                step={1}
                value={agentRule.entryScore}
                onChange={(e) => updateAgentRule({ entryScore: Number(e.target.value) })}
              />
              <small className="field-hint">
                Long ≥ {agentRule.entryScore} · short ≤ {100 - agentRule.entryScore}
              </small>
            </label>

            <label className="field">
              <span>Re-entry cooldown (min)</span>
              <input
                inputMode="numeric"
                value={agentRule.cooldownMin}
                onChange={(e) => updateAgentRule({ cooldownMin: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>

            <label className="field">
              <span>Max concurrent positions</span>
              <input
                inputMode="numeric"
                value={agentRule.maxOpen}
                onChange={(e) => updateAgentRule({ maxOpen: Math.max(1, Number(e.target.value) || 1) })}
              />
            </label>

            <div className="field">
              <span>Holds now</span>
              <div className="auto-readout">
                <strong>{aAccount ? autoPositionCount(aAccount, 'agent') : 0}</strong>
                <small>of {agentRule.maxOpen} · {readyAgents} ready</small>
              </div>
            </div>
          </div>

          <div className="chip-row">
            {AGENT_UNIVERSE.map((symbol) => (
              <button
                key={symbol}
                className={`chip-toggle${agentRule.symbols.includes(symbol) ? ' active' : ''}`}
                onClick={() => toggleSymbol(symbol)}
                disabled={!(quotes[symbol]?.price > 0)}
                title={quotes[symbol]?.price ? 'Public feed available' : 'No feed for this symbol right now'}
              >
                {agentRule.symbols.includes(symbol) && <Check size={11} />}
                {symbol.replace('USDT', '')}
              </button>
            ))}
          </div>
          <p className="panel-foot">
            <span>Only symbols with a public feed can trade</span>
            <span className="muted">model is local, no LLM call</span>
          </p>
        </section>
      </div>

      {pending.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Review queue</span><h3>Waiting for approval</h3></div>
            <Badge tone="blue" dot>{pending.length}</Badge>
          </div>
          <div className="pending-list">
            {pending.map((p) => (
              <div key={p.id} className="pending-row">
                <div className="pending-main">
                  <Badge tone={p.source === 'signal' ? 'violet' : 'blue'}>{p.source}</Badge>
                  <strong>{p.symbol}</strong>
                  <Badge tone={p.side === 'long' ? 'green' : 'red'}>{p.side.toUpperCase()}</Badge>
                  <span className="muted">{p.action === 'close' ? 'close' : fmtUsd(p.notional, 0)}</span>
                  <span className="pending-reason">{p.reason}</span>
                </div>
                <div className="pending-actions">
                  <span className="muted">{timeAgo(p.at)}</span>
                  <button className="btn primary small" onClick={() => approveProposal(p.id)}>
                    <Check size={13} /> Approve
                  </button>
                  <button className="btn ghost small" onClick={() => rejectProposal(p.id)}>
                    <X size={13} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid-2 wide-left">
        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Signal queue</span><h3>Eligibility right now</h3></div>
            <Badge tone={readySignals ? 'green' : 'neutral'}>{readySignals} ready</Badge>
          </div>
          {signalRows.length ? (
            <div className="table-wrap">
              <table className="data-table auto-table">
                <thead>
                  <tr><th>Signal</th><th>Side</th><th>Conf.</th><th>Size</th><th>Outcome</th></tr>
                </thead>
                <tbody>
                  {signalRows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="auto-symbol">
                          <strong>{r.pair}</strong>
                          <small>{r.chat}</small>
                        </div>
                      </td>
                      <td>
                        {r.side === 'long' || r.side === 'short' ? (
                          <Badge tone={r.side === 'long' ? 'green' : 'red'}>{r.side.toUpperCase()}</Badge>
                        ) : <span className="muted">—</span>}
                      </td>
                      <td>{Math.round(r.confidence * 100)}%</td>
                      <td>{r.notional ? fmtUsd(r.notional, 0) : '—'}</td>
                      <td>
                        <span className={`auto-outcome ${r.state}`}>{r.reason}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-inline">
              <Radio size={19} />
              <span>No open signals. Paste one on the signal board or enable the demo board.</span>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Agent reads</span><h3>Model state per symbol</h3></div>
            <Badge tone={readyAgents ? 'green' : 'neutral'}>{readyAgents} ready</Badge>
          </div>
          {agentRows.length ? (
            <div className="table-wrap">
              <table className="data-table auto-table">
                <thead>
                  <tr><th>Market</th><th>Score</th><th>Trend</th><th>Decision</th></tr>
                </thead>
                <tbody>
                  {agentRows.map((r) => (
                    <tr key={r.symbol}>
                      <td>
                        <div className="auto-symbol">
                          <strong>{r.symbol.replace('USDT', '')}</strong>
                          <small>{r.mark ? fmtPrice(r.mark) : 'no feed'}</small>
                        </div>
                      </td>
                      <td>
                        <div className="score-cell">
                          <div className="score-track">
                            <i
                              style={{ width: `${r.read.score}%` }}
                              className={r.read.score >= 62 ? 'up' : r.read.score <= 38 ? 'down' : ''}
                            />
                          </div>
                          <span>{r.read.score}</span>
                        </div>
                      </td>
                      <td>
                        <Badge tone={r.read.trend === 'bullish' ? 'green' : r.read.trend === 'bearish' ? 'red' : 'neutral'}>
                          {r.read.trend}
                        </Badge>
                      </td>
                      <td><span className={`auto-outcome ${r.action.startsWith('open') ? 'ready' : 'blocked'}`}>{r.reason}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-inline"><Bot size={19} /><span>No symbols selected for the agent.</span></div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div><span className="eyebrow">Execution log</span><h3>What the autopilot did</h3></div>
          <div className="panel-actions">
            <div className="segmented small">
              {(['all', 'filled', 'queued', 'blocked', 'closed', 'rejected'] as const).map((f) => (
                <button key={f} className={logFilter === f ? 'active' : ''} onClick={() => setLogFilter(f)}>
                  {f === 'all' ? 'All' : f}
                </button>
              ))}
            </div>
            <button className="btn ghost small" onClick={clearAutoEvents} disabled={!autoEvents.length}>
              <Eraser size={13} /> Clear
            </button>
          </div>
        </div>

        {filteredLog.length ? (
          <div className="table-wrap">
            <table className="data-table auto-log">
              <thead>
                <tr><th>Time</th><th>Source</th><th>Status</th><th>Market</th><th>Account</th><th>Size</th><th>Detail</th></tr>
              </thead>
              <tbody>
                {filteredLog.slice(0, 60).map((e: AutoEvent) => (
                  <tr key={e.id}>
                    <td className="muted">{fmtDateTime(e.at)}</td>
                    <td><Badge tone={e.source === 'signal' ? 'violet' : 'blue'}>{e.source}</Badge></td>
                    <td>
                      <Badge tone={e.status === 'filled' ? 'green' : e.status === 'closed' ? 'green' : e.status === 'queued' ? 'blue' : e.status === 'blocked' ? 'amber' : 'neutral'}>
                        {e.status}
                      </Badge>
                    </td>
                    <td>{e.symbol}{e.side ? ` · ${e.side}` : ''}</td>
                    <td className="muted">{e.account}</td>
                    <td>{e.notional ? fmtUsd(e.notional, 0) : '—'}</td>
                    <td className="auto-log-detail">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-inline">
            <Activity size={19} />
            <span>No autopilot events yet. Arm the master switch and run a cycle.</span>
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Guardrails</span><h3>Hard limits on every fill</h3></div>
            <ShieldCheck size={17} className="panel-icon" />
          </div>
          <div className="kv-list">
            <div><span>Order type</span><strong>Market · paper engine</strong></div>
            <div><span>Position cap</span><strong>Account max position %</strong></div>
            <div><span>Risk per trade</span><strong>min(rule, account risk %)</strong></div>
            <div><span>Daily loss halt</span><strong>Blocks new entries</strong></div>
            <div><span>One position / symbol</span><strong>Enforced</strong></div>
            <div><span>Kill switch</span><strong className={armed ? 'up' : 'down'}>{armed ? 'Armed' : 'Engaged'}</strong></div>
          </div>
          <div className="panel-foot"><span>All fills are simulated locally</span><span className="muted">no exchange key</span></div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Notes</span><h3>How to read this</h3></div>
            <Sparkles size={17} className="panel-icon" />
          </div>
          <div className="callout">
            <Gauge size={17} />
            <p>
              Expect long quiet stretches: the model only fires outside the neutral band and the
              signal parser needs a pair, a direction and a stop. That is the design, not a bug.
            </p>
          </div>
          <div className="callout warn">
            <AlertTriangle size={17} />
            <p>
              Backtests of this parameter family are negative. Autopilot makes execution faster, not
              the edge better. Watch the equity curve before you trust the rules.
            </p>
          </div>
          <div className="button-row">
            <button className="btn ghost" onClick={() => { window.location.hash = '#/desk' }}>
              Inspect positions <ArrowRight size={14} />
            </button>
            <button className="btn ghost danger" onClick={resetAutomation}>
              <Trash2 size={14} /> Reset autopilot
            </button>
          </div>
          <div className="panel-foot">
            <span><Timer size={12} /> Cycle every {automation.intervalSec}s</span>
            <span className="muted"><CircleSlash size={12} /> nothing here can place a real order</span>
          </div>
        </section>
      </div>
    </>
  )
}
