import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Cable,
  Clock3,
  Gauge,
  Radio,
  Server,
  Signal,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import CandleChart from '../components/CandleChart'
import SymbolIcon from '../components/SymbolIcon'
import { useApp } from '../state/AppContext'
import type { DepthLevel } from '../lib/priceFeed'
import { simulatedDepth, simulatedTrade } from '../lib/priceFeed'
import { SYMBOLS, cx, fmtCompact, fmtNum, fmtPct, fmtPrice, fmtUsd, symbolMeta } from '../lib/format'

interface TapeTrade {
  id: string
  price: number
  qty: number
  side: 'buy' | 'sell'
  at: number
}

interface BookState {
  bids: DepthLevel[]
  asks: DepthLevel[]
  source: 'live' | 'sim'
}

function useOrderBook(symbol: string, price: number, enabled: boolean): BookState {
  const [book, setBook] = useState<BookState>({ bids: [], asks: [], source: 'sim' })
  const priceRef = useRef(price)
  priceRef.current = price
  const lastUpdate = useRef(0)
  const liveRef = useRef(false)

  useEffect(() => {
    let ws: WebSocket | null = null
    let stopped = false
    liveRef.current = false

    const sim = () => {
      if (stopped || liveRef.current) return
      const p = priceRef.current
      if (!p) return
      setBook({
        bids: simulatedDepth(p, 'bids', 11),
        asks: simulatedDepth(p, 'asks', 11),
        source: 'sim',
      })
    }
    sim()
    const simTimer = setInterval(sim, 1400)

    if (enabled) {
      try {
        ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@depth20@100ms`)
        ws.onmessage = (ev) => {
          const now = Date.now()
          if (now - lastUpdate.current < 550) return
          lastUpdate.current = now
          try {
            const d = JSON.parse(ev.data as string)
            if (!d.bids || !d.asks) return
            liveRef.current = true
            let bt = 0
            const bids = (d.bids as string[][]).slice(0, 11).map(([p, q]) => {
              bt += Number(q)
              return { price: Number(p), qty: Number(q), total: bt }
            })
            let at = 0
            const asks = (d.asks as string[][]).slice(0, 11).map(([p, q]) => {
              at += Number(q)
              return { price: Number(p), qty: Number(q), total: at }
            })
            setBook({ bids, asks, source: 'live' })
          } catch {
            /* ignore */
          }
        }
        ws.onerror = () => {
          liveRef.current = false
          if (ws) ws.close()
        }
        ws.onclose = () => {
          liveRef.current = false
        }
      } catch {
        /* fallback */
      }
    }

    return () => {
      stopped = true
      clearInterval(simTimer)
      if (ws) ws.close()
    }
  }, [symbol, enabled])

  return book
}

function useTape(symbol: string, price: number, enabled: boolean) {
  const [tape, setTape] = useState<TapeTrade[]>([])
  const [live, setLive] = useState(false)
  const priceRef = useRef(price)
  priceRef.current = price
  const liveRef = useRef(false)

  useEffect(() => {
    let ws: WebSocket | null = null
    let stopped = false
    liveRef.current = false

    const sim = () => {
      if (stopped || liveRef.current) return
      const t = simulatedTrade(priceRef.current)
      if (!t.price) return
      setTape((prev) => [t, ...prev].slice(0, 20))
    }

    if (enabled) {
      try {
        ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@trade`)
        ws.onopen = () => setLive(true)
        ws.onmessage = (ev) => {
          try {
            const d = JSON.parse(ev.data as string)
            if (!d.p) return
            liveRef.current = true
            setLive(true)
            setTape((prev) =>
              [
                {
                  id: `${d.t}-${d.T}`,
                  price: Number(d.p),
                  qty: Number(d.q),
                  side: d.m ? ('sell' as const) : ('buy' as const),
                  at: Number(d.T),
                },
                ...prev,
              ].slice(0, 20),
            )
          } catch {
            /* ignore */
          }
        }
        ws.onerror = () => {
          liveRef.current = false
          setLive(false)
        }
        ws.onclose = () => {
          liveRef.current = false
          setLive(false)
        }
      } catch {
        setLive(false)
      }
    }

    const simTimer = setInterval(sim, 1200)
    return () => {
      stopped = true
      clearInterval(simTimer)
      if (ws) ws.close()
    }
  }, [symbol, enabled])

  return { tape, live }
}

export default function Market() {
  const { quotes, history, live } = useApp()
  const [symbol, setSymbol] = useState('BTCUSDT')
  const q = quotes[symbol]
  const mark = q?.price ?? 0
  const book = useOrderBook(symbol, mark, live)
  const { tape } = useTape(symbol, mark, live)

  const candles = history[symbol] ?? []
  const meta = symbolMeta(symbol)

  const maxQty = useMemo(
    () => Math.max(0.00001, ...[...book.bids, ...book.asks].map((l) => l.qty)),
    [book],
  )

  const spread = book.asks[0] && book.bids[0] ? book.asks[0].price - book.bids[0].price : 0
  const spreadBps = mark ? (spread / mark) * 10_000 : 0
  const bidVol = book.bids.reduce((a, l) => a + l.qty, 0)
  const askVol = book.asks.reduce((a, l) => a + l.qty, 0)
  const imbalance = bidVol + askVol ? (bidVol / (bidVol + askVol)) * 100 : 50

  return (
    <>
      <PageHead
        eyebrow="Market depth"
        title="The order book, read-only."
        description="The OpenScalp project relays QUIK order books over SignalR. In the browser we use Binance's public depth and trade streams when available, and a deterministic simulated ladder when the stream is blocked."
        actions={
          <>
            <span className={`feed-chip ${book.source === 'live' ? 'live' : 'sim'}`}>
              <i className="dot" /> {book.source === 'live' ? 'Live depth' : 'Simulated ladder'}
            </span>
            <span className="feed-chip paper"><Cable size={12} /> QUIK bridge offline</span>
          </>
        }
      />

      <section className="market-symbol-bar">
        {SYMBOLS.map((s) => (
          <button
            key={s.symbol}
            className={symbol === s.symbol ? 'active' : ''}
            onClick={() => setSymbol(s.symbol)}
          >
            <SymbolIcon symbol={s.symbol} size={24} />
            <span>{s.base}</span>
            <strong>{quotes[s.symbol] ? fmtPrice(quotes[s.symbol].price) : '—'}</strong>
            <small className={(quotes[s.symbol]?.changePct ?? 0) >= 0 ? 'up' : 'down'}>
              {quotes[s.symbol] ? fmtPct(quotes[s.symbol].changePct) : '—'}
            </small>
          </button>
        ))}
      </section>

      <section className="market-head panel">
        <div className="market-id">
          <SymbolIcon symbol={symbol} size={44} />
          <div>
            <span className="eyebrow">{meta.name} · spot</span>
            <h2>{meta.base}<span>/USDT</span></h2>
          </div>
        </div>
        <div className="market-price">
          <strong>{mark ? fmtPrice(mark) : '—'}</strong>
          <span className={(q?.changePct ?? 0) >= 0 ? 'up' : 'down'}>
            {(q?.changePct ?? 0) >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
            {q ? fmtPct(q.changePct) : '—'}
          </span>
        </div>
        <div className="market-quick">
          <div><span>24h high</span><strong>{q ? fmtPrice(q.high) : '—'}</strong></div>
          <div><span>24h low</span><strong>{q ? fmtPrice(q.low) : '—'}</strong></div>
          <div><span>Quote volume</span><strong>{q ? `$${fmtCompact(q.volume)}` : '—'}</strong></div>
          <div><span>Spread</span><strong>{spreadBps < 0.1 ? spreadBps.toFixed(3) : spreadBps.toFixed(2)} bps</strong></div>
        </div>
      </section>

      <div className="market-grid">
        <div className="panel depth-panel">
          <div className="panel-head">
            <div><span className="eyebrow">Level 2</span><h3>Order book</h3></div>
            <Badge tone={book.source === 'live' ? 'green' : 'amber'} dot>{book.source}</Badge>
          </div>
          <div className="depth-head"><span>Price</span><span>Size</span><span>Total</span></div>
          <div className="depth-side asks">
            {[...book.asks].reverse().map((l, i) => (
              <div key={`a-${i}`} className="depth-row">
                <i style={{ width: `${(l.qty / maxQty) * 100}%` }} />
                <span className="down">{fmtPrice(l.price)}</span>
                <span>{fmtNum(l.qty, 4)}</span>
                <span className="muted">{fmtNum(l.total, 3)}</span>
              </div>
            ))}
          </div>
          <div className="depth-mid">
            <strong>{mark ? fmtPrice(mark) : '—'}</strong>
            <span className="muted">spread {spread ? fmtPrice(spread) : '—'}</span>
          </div>
          <div className="depth-side bids">
            {book.bids.map((l, i) => (
              <div key={`b-${i}`} className="depth-row">
                <i style={{ width: `${(l.qty / maxQty) * 100}%` }} />
                <span className="up">{fmtPrice(l.price)}</span>
                <span>{fmtNum(l.qty, 4)}</span>
                <span className="muted">{fmtNum(l.total, 3)}</span>
              </div>
            ))}
          </div>
          <div className="imbalance">
            <div className="imbalance-head">
              <span>Bid / ask imbalance</span>
              <strong>{imbalance.toFixed(1)}% bid</strong>
            </div>
            <div className="imbalance-bar">
              <i className="bid" style={{ width: `${imbalance}%` }} />
              <i className="ask" style={{ width: `${100 - imbalance}%` }} />
            </div>
            <div className="split-labels"><span className="up">{fmtNum(bidVol, 2)} bid</span><span className="down">{fmtNum(askVol, 2)} ask</span></div>
          </div>
        </div>

        <div className="panel market-chart-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">{symbol} · 1H</span>
              <h3>Price action</h3>
            </div>
            <div className="legend">
              <span><i className="legend-dot green" /> up</span>
              <span><i className="legend-dot red" /> down</span>
            </div>
          </div>
          <CandleChart candles={candles} height={350} />
          <div className="market-facts">
            <div><span>Bars</span><strong>{candles.length}</strong></div>
            <div><span>Last close</span><strong>{candles.length ? fmtPrice(candles[candles.length - 1].c) : '—'}</strong></div>
            <div><span>Feed</span><strong>{q?.source ?? '—'}</strong></div>
            <div><span>Updated</span><strong>{q ? new Date(q.updatedAt).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour12: false }) : '—'}</strong></div>
          </div>
        </div>

        <div className="panel tape-panel">
          <div className="panel-head">
            <div><span className="eyebrow">Time & sales</span><h3>Trade tape</h3></div>
            <Badge tone="neutral" dot>{tape.length}</Badge>
          </div>
          <div className="tape-head"><span>Price</span><span>Size</span><span>Time</span></div>
          <div className="tape-list">
            {tape.map((t) => (
              <div key={t.id} className="tape-row">
                <span className={t.side === 'buy' ? 'up' : 'down'}>{fmtPrice(t.price)}</span>
                <span>{fmtNum(t.qty, 5)}</span>
                <span className="muted">{new Date(t.at).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour12: false })}</span>
              </div>
            ))}
            {!tape.length && <div className="empty-inline"><Signal size={18} /><span>Waiting for prints…</span></div>}
          </div>
          <div className="panel-foot"><span>Public trade stream</span><span className="muted">no account</span></div>
        </div>
      </div>

      <section className="grid-2">
        <div className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">OpenScalp</span><h3>QUIK bridge</h3></div>
            <Server size={17} className="panel-icon" />
          </div>
          <p className="panel-copy">
            The .NET service subscribes to QUIK order books and trades, then broadcasts them on the
            <code> /tradingHub</code> SignalR hub. It is read-only: the current abstraction exposes
            subscriptions and ticket info, not order entry.
          </p>
          <div className="bridge-grid">
            <div><span>Response</span><strong>localhost:34130</strong></div>
            <div><span>Callback</span><strong>localhost:34131</strong></div>
            <div><span>Transport</span><strong>TCP sockets</strong></div>
            <div><span>Metrics</span><strong>/metrics</strong></div>
            <div><span>Swagger</span><strong>/swagger</strong></div>
            <div><span>Status</span><strong className="down">not reachable from browser</strong></div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Feed health</span><h3>Stream diagnostics</h3></div>
            <Activity size={17} className="panel-icon" />
          </div>
          <div className="diag-grid">
            <div><Radio size={15} /><span>Quote stream</span><strong>{live ? 'connected' : 'simulated'}</strong></div>
            <div><Signal size={15} /><span>Depth stream</span><strong>{book.source}</strong></div>
            <div><Clock3 size={15} /><span>Latency</span><strong>{live ? '~120 ms' : 'local'}</strong></div>
            <div><Gauge size={15} /><span>Updates</span><strong>10 / s cap</strong></div>
          </div>
          <p className="panel-copy small">
            Binance public streams can be geo-blocked or rate-limited. The ladder falls back to a
            deterministic simulation anchored to the live mark so the view stays usable offline.
          </p>
          <div className="panel-foot"><span>OpenScalp abstraction: read-only</span><span className="muted">{fmtUsd(mark * 0.001)} demo notional</span></div>
        </div>
      </section>
    </>
  )
}
