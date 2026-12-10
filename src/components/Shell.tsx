import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  BarChart3,
  Bot,
  Brain,
  ChevronRight,
  Code2,
  FileCode2,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Radio,
  Search,
  Settings2,
  ShieldCheck,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { useApp } from '../state/AppContext'
import { fmtPct, fmtPrice, symbolMeta } from '../lib/format'
import ToastStack from './ToastStack'

export type Route =
  | 'overview'
  | 'signals'
  | 'scanner'
  | 'strategies'
  | 'strategy-builder'
  | 'backtest'
  | 'backtest-lab'
  | 'desk'
  | 'automation'
  | 'market'
  | 'agents'
  | 'settings'

const NAV: { id: Route; label: string; hint: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', hint: 'Desk at a glance', icon: LayoutDashboard },
  { id: 'signals', label: 'Signal board', hint: 'WhatsApp · Telegram', icon: Radio },
  { id: 'scanner', label: 'Market Scanner', hint: 'Real-time SMC analysis', icon: Search },
  { id: 'strategies', label: 'Strategies', hint: 'Pine source library', icon: FileCode2 },
  { id: 'strategy-builder', label: 'Strategy Builder', hint: 'Visual block-based design', icon: Code2 },
  { id: 'backtest', label: 'Backtests', hint: 'MySure engine results', icon: FlaskConical },
  { id: 'backtest-lab', label: 'Backtest Lab', hint: 'Walk-forward & Monte Carlo', icon: Brain },
  { id: 'desk', label: 'Paper desk', hint: 'Accounts & execution', icon: Wallet },
  { id: 'automation', label: 'Autopilot', hint: 'Signals & agents trade', icon: Zap },
  { id: 'market', label: 'Market depth', hint: 'OpenScalp view', icon: BarChart3 },
  { id: 'agents', label: 'AI agents', hint: 'OmniPilot console', icon: Bot },
  { id: 'settings', label: 'Settings', hint: 'Data & workspace', icon: Settings2 },
]

const TITLES: Record<Route, { eyebrow: string; title: string }> = {
  overview: { eyebrow: 'Workspace', title: 'Command overview' },
  signals: { eyebrow: 'Ingestion', title: 'Signal board' },
  scanner: { eyebrow: 'Scanner', title: 'Market Scanner' },
  strategies: { eyebrow: 'Research', title: 'Strategy library' },
  'strategy-builder': { eyebrow: 'Research', title: 'Strategy Builder' },
  backtest: { eyebrow: 'Validation', title: 'Backtest lab' },
  'backtest-lab': { eyebrow: 'Validation', title: 'Backtest Lab' },
  desk: { eyebrow: 'Execution', title: 'Paper trading desk' },
  automation: { eyebrow: 'Automation', title: 'Autopilot' },
  market: { eyebrow: 'Depth', title: 'Market microstructure' },
  agents: { eyebrow: 'Automation', title: 'Agent console' },
  settings: { eyebrow: 'Workspace', title: 'Settings' },
}

export default function Shell({
  route,
  onNavigate,
  children,
}: {
  route: Route
  onNavigate: (r: Route) => void
  children: ReactNode
}) {
  const { quotes, live, accounts, activeAccount, automation } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const [clock, setClock] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => setMenuOpen(false), [route])

  const tickers = useMemo(
    () => ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map((s) => ({ symbol: s, q: quotes[s] })),
    [quotes],
  )

  const totalEquity = accounts.reduce((sum, a) => {
    const positions = a.positions.reduce((p, pos) => {
      const mark = quotes[pos.symbol]?.price ?? pos.entry
      return p + (mark - pos.entry) * pos.qty * (pos.side === 'long' ? 1 : -1)
    }, 0)
    return sum + a.balance + positions
  }, 0)

  return (
    <div className={`app-shell${menuOpen ? ' menu-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand" onClick={() => onNavigate('overview')} role="button" tabIndex={0}>
          <span className="brand-mark">
            <Activity size={19} strokeWidth={2.4} />
          </span>
          <span className="brand-copy">
            <strong>OMNIDESK</strong>
            <small>unified trading workspace</small>
          </span>
          <button className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-label">Workspace</div>
        <nav className="nav">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-item${route === item.id ? ' active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={17} strokeWidth={1.9} />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <ChevronRight size={14} className="nav-arrow" />
              </button>
            )
          })}
        </nav>

        <div className="sidebar-card">
          <div className="sidebar-card-head">
            <ShieldCheck size={15} />
            <span>Paper only</span>
            <i className={`dot ${live ? 'live' : 'sim'}`} />
          </div>
          <p>Orders are simulated locally. No exchange key is ever used by this app.</p>
          <div className="sidebar-stat">
            <span>Total equity</span>
            <strong>
              ${totalEquity.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="sidebar-stat">
            <span>Active desk</span>
            <strong>{activeAccount?.name ?? '—'}</strong>
          </div>
          <div className="sidebar-stat">
            <span>Autopilot</span>
            <strong className={automation.killSwitch ? 'down' : 'up'}>
              {automation.killSwitch ? 'Paused' : automation.mode === 'auto' ? 'Armed · auto' : 'Armed · review'}
            </strong>
          </div>
        </div>

        <div className="sidebar-foot">
          <span>v1.0</span>
          <span>local-first</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <div className="page-id">
              <span className="eyebrow">{TITLES[route].eyebrow}</span>
              <strong>{TITLES[route].title}</strong>
            </div>
          </div>

          <div className="ticker-strip">
            {tickers.map(({ symbol, q }) => {
              const meta = symbolMeta(symbol)
              return (
                <button
                  key={symbol}
                  className="mini-ticker"
                  onClick={() => onNavigate('market')}
                  title={`${meta.name} · open market depth`}
                >
                  <span className="mini-ticker-base" style={{ color: meta.color }}>
                    {meta.base}
                  </span>
                  <strong>{q ? fmtPrice(q.price) : '—'}</strong>
                  <small className={q && q.changePct >= 0 ? 'up' : 'down'}>
                    {q ? fmtPct(q.changePct) : '—'}
                  </small>
                </button>
              )
            })}
          </div>

          <div className="topbar-right">
            <span className={`feed-chip ${live ? 'live' : 'sim'}`}>
              <i className="dot" />
              {live ? 'Live public feed' : 'Simulated feed'}
            </span>
            <span className="clock">
              {clock.toLocaleTimeString('en-GB', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                timeZone: 'UTC',
              })}{' '}
              UTC
            </span>
          </div>
        </header>

        <main className="page" key={route}>
          {children}
        </main>
      </div>

      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <ToastStack />
    </div>
  )
}
