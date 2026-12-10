import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Gauge,
  Layers,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge, { sideTone } from '../components/Badge'
import Modal from '../components/Modal'
import CandleChart, { type ChartMarker } from '../components/CandleChart'
import AreaChart from '../components/AreaChart'
import SymbolIcon from '../components/SymbolIcon'
import { useApp } from '../state/AppContext'
import type { PaperAccount, Side, OrderType } from '../types'
import type { AccountInput } from '../lib/paper'
import {
  accountRiskState,
  closePosition as closeEngine,
  estimate,
  liquidationPrice,
  maxSizeForMargin,
} from '../lib/paper'
import { SYMBOLS, cx, fmtDateTime, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd, roe } from '../lib/format'

const SYMBOL_OPTIONS = SYMBOLS.map((s) => s.symbol)

const PRESETS: { id: string; label: string; note: string; patch: Partial<AccountInput> }[] = [
  { id: 'scalp', label: 'Scalper 20×', note: 'fast, tight risk', patch: { leverage: 20, feeBps: 4, maxPositionPct: 400, riskPerTradePct: 0.25, dailyLossLimitPct: 4 } },
  { id: 'swing', label: 'Swing 5×', note: 'balanced', patch: { leverage: 5, feeBps: 5, maxPositionPct: 250, riskPerTradePct: 0.75, dailyLossLimitPct: 5 } },
  { id: 'spot', label: 'Spot 1×', note: 'no leverage', patch: { leverage: 1, feeBps: 10, maxPositionPct: 100, riskPerTradePct: 1, dailyLossLimitPct: 3 } },
]

const EMPTY_FORM: AccountInput = {
  name: '',
  startingBalance: 10000,
  leverage: 5,
  marginMode: 'isolated',
  feeBps: 4,
  slippageBps: 2,
  defaultSymbol: 'BTCUSDT',
  maxPositionPct: 250,
  riskPerTradePct: 0.5,
  dailyLossLimitPct: 5,
}

function toNum(v: string, fallback = 0) {
  const n = Number(v.replaceAll(',', ''))
  return Number.isFinite(n) ? n : fallback
}

export default function Desk() {
  const {
    accounts,
    activeAccount,
    activeId,
    setActiveId,
    createAccount,
    updateAccount,
    deleteAccount,
    resetAccount,
    placeOrder,
    closePosition,
    closeAll,
    cancelOrder,
    getMetrics,
    quotes,
    history,
    settings,
    price,
    toast,
  } = useApp()

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [form, setForm] = useState<AccountInput>(EMPTY_FORM)

  const [symbol, setSymbol] = useState(activeAccount?.defaultSymbol ?? 'BTCUSDT')
  const [side, setSide] = useState<Side>('long')
  const [orderType, setOrderType] = useState<OrderType>('market')
  const [sizeMode, setSizeMode] = useState<'notional' | 'qty'>('notional')
  const [size, setSize] = useState('1000')
  const [limit, setLimit] = useState('')
  const [tp, setTp] = useState('')
  const [sl, setSl] = useState('')

  useEffect(() => {
    if (activeAccount) setSymbol(activeAccount.defaultSymbol)
  }, [activeAccount?.id])

  const metrics = activeAccount ? getMetrics(activeAccount) : null
  const mark = price(symbol)
  const est = activeAccount && mark ? estimate(activeAccount, mark, sizeMode, toNum(size)) : null
  const maxSize = activeAccount && metrics && mark ? maxSizeForMargin(activeAccount, metrics, mark, sizeMode) : 0
  const risk = activeAccount && metrics ? accountRiskState(activeAccount, metrics) : null

  const candles = history[symbol] ?? []
  const markers = useMemo<ChartMarker[]>(() => {
    if (!activeAccount || !candles.length) return []
    return activeAccount.positions
      .filter((p) => p.symbol === symbol)
      .map((p) => {
        let idx = candles.findIndex((c) => c.t >= p.openedAt)
        if (idx < 0) idx = candles.length - 1
        return { i: idx, price: p.entry, kind: 'entry' as const, side: p.side }
      })
  }, [activeAccount, candles, symbol])

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, defaultBalance: settings.defaultBalance, startingBalance: settings.defaultBalance, leverage: settings.defaultLeverage, feeBps: settings.defaultFeeBps } as AccountInput)
    setCreateOpen(true)
  }

  const submitCreate = () => {
    if (!form.name.trim()) {
      toast('error', 'Name required', 'Give the paper account a name.')
      return
    }
    if (form.startingBalance <= 0) {
      toast('error', 'Invalid balance', 'Starting balance must be positive.')
      return
    }
    const created = createAccount(form)
    setCreateOpen(false)
    toast('success', 'Account created', `${created.name} · ${fmtUsd(created.startingBalance, 0)} · ${created.leverage}× leverage`)
  }

  const submitEdit = () => {
    if (!activeAccount) return
    updateAccount(activeAccount.id, {
      name: form.name,
      leverage: form.leverage,
      marginMode: form.marginMode,
      feeBps: form.feeBps,
      slippageBps: form.slippageBps,
      defaultSymbol: form.defaultSymbol,
      maxPositionPct: form.maxPositionPct,
      riskPerTradePct: form.riskPerTradePct,
      dailyLossLimitPct: form.dailyLossLimitPct,
    })
    setEditOpen(false)
    toast('success', 'Account updated', 'New settings apply to future orders.')
  }

  const openEdit = () => {
    if (!activeAccount) return
    setForm({
      name: activeAccount.name,
      startingBalance: activeAccount.startingBalance,
      leverage: activeAccount.leverage,
      marginMode: activeAccount.marginMode,
      feeBps: activeAccount.feeBps,
      slippageBps: activeAccount.slippageBps,
      defaultSymbol: activeAccount.defaultSymbol,
      maxPositionPct: activeAccount.maxPositionPct,
      riskPerTradePct: activeAccount.riskPerTradePct,
      dailyLossLimitPct: activeAccount.dailyLossLimitPct,
    })
    setEditOpen(true)
  }

  const quickSize = (pct: number) => {
    if (!maxSize) return
    const v = maxSize * pct
    setSize(sizeMode === 'notional' ? v.toFixed(0) : v.toFixed(6))
  }

  const buildOrder = () => ({
    symbol,
    side,
    type: orderType,
    sizeMode,
    size: toNum(size),
    limit: orderType === 'limit' ? toNum(limit) : undefined,
    tp: tp ? toNum(tp) : undefined,
    sl: sl ? toNum(sl) : undefined,
  })

  const doSubmit = () => {
    if (!activeAccount) return
    const ok = placeOrder(activeAccount.id, buildOrder())
    if (ok) {
      setTp('')
      setSl('')
      setConfirmOpen(false)
    }
  }

  const onSubmit = () => {
    if (!activeAccount || !mark) return
    if (!toNum(size)) {
      toast('error', 'Size required', 'Enter a quantity or notional.')
      return
    }
    if (risk?.blocked) {
      toast('error', 'Daily loss guard', 'New orders are blocked until the next session.')
      return
    }
    if (settings.confirmTrades) setConfirmOpen(true)
    else doSubmit()
  }

  const curve = activeAccount
    ? activeAccount.equityCurve.length > 1
      ? activeAccount.equityCurve.map((p) => p.v)
      : [activeAccount.startingBalance, activeAccount.balance]
    : []

  return (
    <>
      <PageHead
        eyebrow="Paper desk"
        title="Accounts, leverage and simulated fills."
        description="Create as many paper accounts as you need. Every account has its own balance, leverage, margin mode, fee model and risk limits. Orders are matched locally against the public mark price."
        actions={
          <>
            <span className="feed-chip paper"><ShieldAlert size={12} /> Simulated execution</span>
            <button className="btn primary" onClick={openCreate}>
              <Plus size={15} /> New account
            </button>
          </>
        }
      />

      <section className="account-rail">
        {accounts.map((a) => {
          const m = getMetrics(a)
          const pnl = m.equity - a.startingBalance
          return (
            <button
              key={a.id}
              className={cx('account-card', a.id === activeId && 'active')}
              onClick={() => setActiveId(a.id)}
            >
              <div className="account-card-top">
                <span className="account-avatar"><Wallet size={15} /></span>
                <Badge tone={a.leverage > 1 ? 'amber' : 'neutral'}>{a.leverage}×</Badge>
              </div>
              <strong>{a.name}</strong>
              <div className="account-card-equity">{fmtUsd(m.equity, 2)}</div>
              <div className={cx('account-card-pnl', pnl >= 0 ? 'up' : 'down')}>
                {fmtSignedUsd(pnl)} · {fmtPct((pnl / (a.startingBalance || 1)) * 100)}
              </div>
              <div className="account-card-foot">
                <span>{a.positions.length} open</span>
                <span>{a.marginMode}</span>
              </div>
            </button>
          )
        })}
        <button className="account-card add" onClick={openCreate}>
          <span className="add-circle"><Plus size={19} /></span>
          <strong>Create account</strong>
          <span className="muted">balance · leverage · risk</span>
        </button>
      </section>

      {!activeAccount || !metrics ? (
        <div className="empty-state panel">
          <Wallet size={30} />
          <p>No paper account yet. Create one to start rehearsing trades.</p>
          <button className="btn primary" onClick={openCreate}><Plus size={15} /> Create account</button>
        </div>
      ) : (
        <>
          <section className="panel account-summary">
            <div className="account-summary-head">
              <div>
                <span className="eyebrow">Active account</span>
                <h3>{activeAccount.name}</h3>
                <p>{activeAccount.marginMode} margin · {activeAccount.leverage}× · {activeAccount.feeBps} bps fee · {activeAccount.slippageBps} bps slippage</p>
              </div>
              <div className="account-summary-actions">
                <button className="btn ghost small" onClick={openEdit}><Pencil size={13} /> Settings</button>
                <button className="btn ghost small" onClick={() => { resetAccount(activeAccount.id); toast('info', 'Account reset', 'Balance and trade history restored.') }}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button className="btn ghost small danger" onClick={() => setDeleteOpen(true)}><Trash2 size={13} /> Delete</button>
              </div>
            </div>

            <div className="account-metrics">
              <div><span>Equity</span><strong>{fmtUsd(metrics.equity)}</strong><small>start {fmtUsd(activeAccount.startingBalance, 0)}</small></div>
              <div><span>Balance</span><strong>{fmtUsd(metrics.balance)}</strong><small>cash after fees</small></div>
              <div><span>Unrealized</span><strong className={metrics.unrealized >= 0 ? 'up' : 'down'}>{fmtSignedUsd(metrics.unrealized)}</strong><small>{metrics.openCount} positions</small></div>
              <div><span>Margin used</span><strong>{fmtUsd(metrics.marginUsed)}</strong><small>{metrics.marginLevel ? `${metrics.marginLevel.toFixed(0)}% level` : 'no margin'}</small></div>
              <div><span>Free margin</span><strong>{fmtUsd(metrics.freeMargin)}</strong><small>available</small></div>
              <div><span>Day PnL</span><strong className={metrics.dayPnlPct >= 0 ? 'up' : 'down'}>{fmtPct(metrics.dayPnlPct)}</strong><small>limit {activeAccount.dailyLossLimitPct}%</small></div>
            </div>

            <div className="risk-strip">
              <div className="risk-item">
                <div className="risk-head"><span>Exposure vs cap</span><strong>{risk ? `${Math.min(999, risk.used).toFixed(0)}%` : '—'}</strong></div>
                <div className="meter"><i style={{ width: `${Math.min(100, risk?.used ?? 0)}%` }} /></div>
                <small>{fmtUsd(metrics.exposure)} of {fmtUsd((metrics.equity * activeAccount.maxPositionPct) / 100)} cap</small>
              </div>
              <div className="risk-item">
                <div className="risk-head"><span>Daily loss guard</span><strong className={risk?.blocked ? 'down' : ''}>{risk?.blocked ? 'BLOCKED' : 'ARMED'}</strong></div>
                <div className="meter danger"><i style={{ width: `${Math.min(100, Math.abs(risk?.daily ?? 0))}%` }} /></div>
                <small>halts new orders at -{activeAccount.dailyLossLimitPct}%</small>
              </div>
              <div className="risk-item">
                <div className="risk-head"><span>Margin level</span><strong>{metrics.marginLevel ? `${metrics.marginLevel.toFixed(0)}%` : '—'}</strong></div>
                <div className="meter"><i style={{ width: `${Math.min(100, metrics.marginLevel / 5)}%` }} /></div>
                <small>liquidation buffer on isolated positions</small>
              </div>
            </div>
          </section>

          <div className="desk-grid">
            <div className="panel chart-panel">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">{symbol} · 1H</span>
                  <h3>Mark price</h3>
                </div>
                <div className="symbol-price">
                  <strong>{mark ? fmtPrice(mark) : '—'}</strong>
                  <span className={quotes[symbol]?.changePct && quotes[symbol].changePct >= 0 ? 'up' : 'down'}>
                    {quotes[symbol] ? fmtPct(quotes[symbol].changePct) : '—'}
                  </span>
                </div>
              </div>
              <CandleChart candles={candles} height={300} markers={markers} />
              <div className="symbol-tabs">
                {SYMBOL_OPTIONS.map((s) => (
                  <button key={s} className={symbol === s ? 'active' : ''} onClick={() => setSymbol(s)}>
                    {s.replace('USDT', '')}
                  </button>
                ))}
              </div>
              <div className="chart-foot">
                <AreaChart data={curve} height={72} showAxis={false} color="#c8ff5e" baseline={activeAccount.startingBalance} />
                <span className="muted">Account equity · {activeAccount.equityCurve.length} samples</span>
              </div>
            </div>

            <div className="panel ticket-panel">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">Order ticket</span>
                  <h3>Paper order</h3>
                </div>
                <Badge tone="accent">{activeAccount.leverage}×</Badge>
              </div>

              <div className="side-toggle">
                <button className={side === 'long' ? 'active long' : ''} onClick={() => setSide('long')}>
                  <ArrowUpRight size={15} /> Long
                </button>
                <button className={side === 'short' ? 'active short' : ''} onClick={() => setSide('short')}>
                  <ArrowDownRight size={15} /> Short
                </button>
              </div>

              <div className="ticket-grid">
                <label className="field">
                  <span>Symbol</span>
                  <div className="select-wrap">
                    <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                      {SYMBOL_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <ChevronDown size={13} className="select-arrow" />
                  </div>
                </label>
                <label className="field">
                  <span>Order type</span>
                  <div className="select-wrap">
                    <select value={orderType} onChange={(e) => setOrderType(e.target.value as OrderType)}>
                      <option value="market">Market</option>
                      <option value="limit">Limit</option>
                    </select>
                    <ChevronDown size={13} className="select-arrow" />
                  </div>
                </label>
              </div>

              {orderType === 'limit' && (
                <label className="field">
                  <span>Limit price</span>
                  <input value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={mark ? fmtPrice(mark) : '0.00'} inputMode="decimal" />
                </label>
              )}

              <div className="size-mode">
                <button className={sizeMode === 'notional' ? 'active' : ''} onClick={() => setSizeMode('notional')}>USD</button>
                <button className={sizeMode === 'qty' ? 'active' : ''} onClick={() => setSizeMode('qty')}>Quantity</button>
              </div>

              <label className="field">
                <span>{sizeMode === 'notional' ? 'Notional size' : 'Base quantity'}</span>
                <div className="input-with-suffix">
                  <input value={size} onChange={(e) => setSize(e.target.value)} inputMode="decimal" placeholder="0" />
                  <span>{sizeMode === 'notional' ? 'USDT' : symbol.replace('USDT', '')}</span>
                </div>
                <div className="quick-sizes">
                  {[0.1, 0.25, 0.5, 1].map((p) => (
                    <button key={p} onClick={() => quickSize(p)}>{p === 1 ? 'MAX' : `${p * 100}%`}</button>
                  ))}
                </div>
              </label>

              <div className="ticket-grid">
                <label className="field">
                  <span>Take profit <i>optional</i></span>
                  <input value={tp} onChange={(e) => setTp(e.target.value)} placeholder="0.00" inputMode="decimal" />
                </label>
                <label className="field">
                  <span>Stop loss <i>optional</i></span>
                  <input value={sl} onChange={(e) => setSl(e.target.value)} placeholder="0.00" inputMode="decimal" />
                </label>
              </div>

              <div className="estimate-box">
                <div><span>Quantity</span><strong>{est ? fmtNum(est.qty, 6) : '—'}</strong></div>
                <div><span>Notional</span><strong>{est ? fmtUsd(est.notional) : '—'}</strong></div>
                <div><span>Margin</span><strong>{est ? fmtUsd(est.margin) : '—'}</strong></div>
                <div><span>Fee</span><strong>{est ? fmtUsd(est.fee) : '—'}</strong></div>
              </div>

              {risk?.blocked && (
                <div className="callout bad compact">
                  <ShieldAlert size={15} />
                  <p>Daily loss limit reached. New orders are blocked until the next session or a manual reset.</p>
                </div>
              )}

              <button className={cx('btn wide', side === 'long' ? 'long-btn' : 'short-btn')} onClick={onSubmit} disabled={!mark || risk?.blocked}>
                <Zap size={15} />
                {side === 'long' ? 'Open long' : 'Open short'} · {mark ? fmtPrice(mark) : '—'}
              </button>
              <p className="ticket-note">Fills use the mark ± {activeAccount.slippageBps} bps slippage. No real order is sent.</p>
            </div>
          </div>

          <section className="panel">
            <div className="panel-head">
              <div>
                <span className="eyebrow">Book</span>
                <h3>Open positions</h3>
              </div>
              <div className="panel-actions">
                <Badge tone="neutral">{activeAccount.positions.length} open</Badge>
                {activeAccount.positions.length > 0 && (
                  <button className="btn ghost small danger" onClick={() => closeAll(activeAccount.id)}>
                    <Minus size={13} /> Close all
                  </button>
                )}
              </div>
            </div>
            {activeAccount.positions.length ? (
              <div className="table-wrap">
                <table className="data-table positions-table">
                  <thead>
                    <tr>
                      <th>Market</th>
                      <th>Side</th>
                      <th>Size</th>
                      <th>Entry</th>
                      <th>Mark</th>
                      <th>Liq.</th>
                      <th>Margin</th>
                      <th>uPnL</th>
                      <th>ROE</th>
                      <th>TP / SL</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {activeAccount.positions.map((p) => {
                      const px = price(p.symbol) || p.entry
                      const pnl = (px - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
                      const r = roe(p.side, p.entry, px, p.leverage)
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="market-cell">
                              <SymbolIcon symbol={p.symbol} size={26} />
                              <strong>{p.symbol.replace('USDT', '')}<span>/USDT</span></strong>
                            </div>
                          </td>
                          <td><Badge tone={sideTone(p.side)}>{p.side.toUpperCase()}</Badge></td>
                          <td>{fmtNum(p.qty, 6)}</td>
                          <td>{fmtPrice(p.entry)}</td>
                          <td>{fmtPrice(px)}</td>
                          <td className="muted">{fmtPrice(liquidationPrice(p))}</td>
                          <td>{fmtUsd(p.margin)}</td>
                          <td className={pnl >= 0 ? 'up' : 'down'}>{fmtSignedUsd(pnl)}</td>
                          <td className={r >= 0 ? 'up' : 'down'}>{r.toFixed(2)}%</td>
                          <td className="tp-sl">
                            {p.tp ? <span className="up">TP {fmtPrice(p.tp)}</span> : <span className="muted">—</span>}
                            {p.sl ? <span className="down">SL {fmtPrice(p.sl)}</span> : <span className="muted">—</span>}
                          </td>
                          <td>
                            <button className="icon-btn danger" onClick={() => closePosition(activeAccount.id, p.id)} title="Close position">
                              <X size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-inline">
                <Layers size={20} />
                <span>No open positions. Use the ticket to open a paper trade.</span>
              </div>
            )}
          </section>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">Working</span><h3>Open orders</h3></div>
                <Badge tone="neutral">{activeAccount.orders.length}</Badge>
              </div>
              {activeAccount.orders.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Market</th><th>Side</th><th>Qty</th><th>Limit</th><th>Placed</th><th /></tr></thead>
                    <tbody>
                      {activeAccount.orders.map((o) => (
                        <tr key={o.id}>
                          <td>{o.symbol.replace('USDT', '')}</td>
                          <td><Badge tone={sideTone(o.side)}>{o.side.toUpperCase()}</Badge></td>
                          <td>{fmtNum(o.qty, 6)}</td>
                          <td>{fmtPrice(o.limit)}</td>
                          <td className="muted">{fmtDateTime(o.createdAt)}</td>
                          <td><button className="icon-btn danger" onClick={() => cancelOrder(activeAccount.id, o.id)}><X size={13} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="empty-inline"><Gauge size={19} /><span>No working orders.</span></div>}
            </div>

            <div className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">Ledger</span><h3>Recent fills</h3></div>
                <Badge tone="neutral">{activeAccount.fills.length}</Badge>
              </div>
              {activeAccount.fills.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Action</th><th>Market</th><th>Qty</th><th>Price</th><th>PnL</th><th>Fee</th><th>Time</th></tr></thead>
                    <tbody>
                      {activeAccount.fills.slice(0, 12).map((f) => (
                        <tr key={f.id}>
                          <td>
                            <span className="fill-action">
                              <Badge tone={f.action === 'open' ? 'blue' : f.action === 'liquidation' ? 'red' : 'neutral'}>{f.action}</Badge>
                              {f.origin && <span className={`fill-origin ${f.origin}`}>{f.origin}</span>}
                            </span>
                          </td>
                          <td>{f.symbol.replace('USDT', '')}</td>
                          <td>{fmtNum(f.qty, 6)}</td>
                          <td>{fmtPrice(f.price)}</td>
                          <td className={f.pnl >= 0 ? 'up' : 'down'}>{f.pnl ? fmtSignedUsd(f.pnl) : '—'}</td>
                          <td className="muted">{fmtUsd(f.fee)}</td>
                          <td className="muted">{fmtDateTime(f.at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="empty-inline"><Check size={19} /><span>No fills yet.</span></div>}
            </div>
          </div>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create paper account"
        subtitle="Each account keeps its own balance, leverage, fee model and risk limits."
        width={640}
        footer={
          <>
            <button className="btn ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button className="btn primary" onClick={submitCreate}><Plus size={14} /> Create account</button>
          </>
        }
      >
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button key={p.id} className="preset-card" onClick={() => setForm((f) => ({ ...f, ...p.patch }))}>
              <strong>{p.label}</strong>
              <small>{p.note}</small>
            </button>
          ))}
        </div>
        <AccountForm form={form} setForm={setForm} showBalance />
      </Modal>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Account settings"
        subtitle="Leverage changes apply to existing and future positions. Reset the account to change the starting balance."
        width={640}
        footer={
          <>
            <button className="btn ghost" onClick={() => setEditOpen(false)}>Cancel</button>
            <button className="btn primary" onClick={submitEdit}>Save settings</button>
          </>
        }
      >
        <AccountForm form={form} setForm={setForm} />
      </Modal>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm paper order"
        subtitle="This is a simulated fill on the local matching engine."
        width={480}
        footer={
          <>
            <button className="btn ghost" onClick={() => setConfirmOpen(false)}>Cancel</button>
            <button className={cx('btn', side === 'long' ? 'long-btn' : 'short-btn')} onClick={doSubmit}>
              Confirm {side}
            </button>
          </>
        }
      >
        <div className="confirm-grid">
          <div><span>Market</span><strong>{symbol}</strong></div>
          <div><span>Side</span><strong>{side.toUpperCase()}</strong></div>
          <div><span>Type</span><strong>{orderType}</strong></div>
          <div><span>Size</span><strong>{sizeMode === 'notional' ? fmtUsd(toNum(size)) : `${fmtNum(toNum(size), 6)} ${symbol.replace('USDT', '')}`}</strong></div>
          <div><span>Est. qty</span><strong>{est ? fmtNum(est.qty, 6) : '—'}</strong></div>
          <div><span>Est. margin</span><strong>{est ? fmtUsd(est.margin) : '—'}</strong></div>
          <div><span>Est. fee</span><strong>{est ? fmtUsd(est.fee) : '—'}</strong></div>
          <div><span>Leverage</span><strong>{activeAccount?.leverage ?? 1}×</strong></div>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete paper account?"
        subtitle="The balance, positions and fill history for this account will be removed from this browser."
        width={440}
        footer={
          <>
            <button className="btn ghost" onClick={() => setDeleteOpen(false)}>Keep account</button>
            <button
              className="btn danger-btn"
              onClick={() => {
                if (!activeAccount) return
                deleteAccount(activeAccount.id)
                setDeleteOpen(false)
                toast('info', 'Account deleted')
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </>
        }
      >
        <p className="modal-copy">
          {activeAccount?.name} has {activeAccount?.positions.length ?? 0} open positions and{' '}
          {activeAccount?.fills.length ?? 0} fills. This cannot be undone.
        </p>
      </Modal>
    </>
  )
}

function AccountForm({
  form,
  setForm,
  showBalance,
}: {
  form: AccountInput
  setForm: (fn: (f: AccountInput) => AccountInput) => void
  showBalance?: boolean
}) {
  const set = <K extends keyof AccountInput>(key: K, value: AccountInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  return (
    <div className="form-grid">
      <label className="field wide">
        <span>Account name</span>
        <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. London scalp" />
      </label>
      {showBalance && (
        <label className="field">
          <span>Starting balance (USDT)</span>
          <input value={form.startingBalance} onChange={(e) => set('startingBalance', toNum(e.target.value))} inputMode="decimal" />
        </label>
      )}
      <label className="field">
        <span>Leverage</span>
        <input value={form.leverage} onChange={(e) => set('leverage', Math.max(1, Math.round(toNum(e.target.value))))} inputMode="numeric" />
      </label>
      <label className="field">
        <span>Margin mode</span>
        <div className="select-wrap">
          <select value={form.marginMode} onChange={(e) => set('marginMode', e.target.value as 'isolated' | 'cross')}>
            <option value="isolated">Isolated</option>
            <option value="cross">Cross</option>
          </select>
        </div>
      </label>
      <label className="field">
        <span>Default market</span>
        <div className="select-wrap">
          <select value={form.defaultSymbol} onChange={(e) => set('defaultSymbol', e.target.value)}>
            {SYMBOL_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </label>
      <label className="field">
        <span>Taker fee (bps)</span>
        <input value={form.feeBps} onChange={(e) => set('feeBps', toNum(e.target.value))} inputMode="decimal" />
      </label>
      <label className="field">
        <span>Slippage (bps)</span>
        <input value={form.slippageBps} onChange={(e) => set('slippageBps', toNum(e.target.value))} inputMode="decimal" />
      </label>
      <label className="field">
        <span>Max position (% equity)</span>
        <input value={form.maxPositionPct} onChange={(e) => set('maxPositionPct', toNum(e.target.value))} inputMode="decimal" />
      </label>
      <label className="field">
        <span>Risk per trade (%)</span>
        <input value={form.riskPerTradePct} onChange={(e) => set('riskPerTradePct', toNum(e.target.value))} inputMode="decimal" />
      </label>
      <label className="field">
        <span>Daily loss limit (%)</span>
        <input value={form.dailyLossLimitPct} onChange={(e) => set('dailyLossLimitPct', toNum(e.target.value))} inputMode="decimal" />
      </label>
      <div className="form-note wide">
        <Gauge size={14} />
        <span>Risk guard blocks any order above the position cap and halts new orders at the daily loss limit. Leverage is applied per account, not per order.</span>
      </div>
    </div>
  )
}
