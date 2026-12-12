import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Brain,
  ChevronRight,
  Code2,
  Command,
  FileCode2,
  FlaskConical,
  LayoutDashboard,
  LogOut,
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
import { useAuth } from '../state/AuthContext'
import { useNotifications } from '../state/NotificationContext'
import { fmtPct, fmtPrice, symbolMeta } from '../lib/format'
import ToastStack from './ToastStack'
import CommandPalette from './CommandPalette'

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
  | 'notifications'

const NAV: { id: Route; label: string; hint: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'overview', label: 'Overview', hint: 'Desk at a glance', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'desk', label: 'Paper desk', hint: 'Accounts & execution', icon: Wallet, group: 'Trade' },
  { id: 'signals', label: 'Signal board', hint: 'WhatsApp · Telegram', icon: Radio, group: 'Trade' },
  { id: 'market', label: 'Market depth', hint: 'OpenScalp view', icon: BarChart3, group: 'Trade' },
  { id: 'scanner', label: 'Market Scanner', hint: 'Real-time SMC analysis', icon: Search, group: 'Research' },
  { id: 'strategies', label: 'Strategies', hint: 'Pine source library', icon: FileCode2, group: 'Research' },
  { id: 'strategy-builder', label: 'Strategy Builder', hint: 'Visual block design', icon: Code2, group: 'Research' },
  { id: 'backtest', label: 'Backtests', hint: 'MySure engine results', icon: FlaskConical, group: 'Research' },
  { id: 'backtest-lab', label: 'Backtest Lab', hint: 'Walk-forward & Monte Carlo', icon: Brain, group: 'Research' },
  { id: 'automation', label: 'Autopilot', hint: 'Signals & agents trade', icon: Zap, group: 'Automate' },
  { id: 'agents', label: 'AI agents', hint: 'OmniPilot console', icon: Bot, group: 'Automate' },
  { id: 'settings', label: 'Settings', hint: 'Data & workspace', icon: Settings2, group: 'System' },
  { id: 'notifications', label: 'Notifications', hint: 'Signals, alerts & system', icon: Bell, group: 'System' },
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
  notifications: { eyebrow: 'Notifications', title: 'Notification Center' },
}

const MOBILE_TABS: Array<{ id: Route; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Home', icon: LayoutDashboard },
  { id: 'signals', label: 'Signals', icon: Radio },
  { id: 'desk', label: 'Desk', icon: Wallet },
  { id: 'scanner', label: 'Scan', icon: Search },
  { id: 'automation', label: 'Auto', icon: Zap },
]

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
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [clock, setClock] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => setMenuOpen(false), [route])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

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

  let lastGroup = ''

  return (
    <div className={`app-shell${menuOpen ? ' menu-open' : ''}`}>
      <a className="skip-link" href="#main-content">Skip to content</a>

      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand" onClick={() => onNavigate('overview')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onNavigate('overview')}>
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

        <button className="sidebar-search" onClick={() => setPaletteOpen(true)}>
          <Search size={14} />
          <span>Search workspace</span>
          <kbd>⌘K</kbd>
        </button>

        <nav className="nav" aria-label="Sections">
          {NAV.map((item) => {
            const Icon = item.icon
            const showGroup = item.group !== lastGroup
            lastGroup = item.group
            return (
              <div key={item.id} className="nav-wrap">
                {showGroup && <div className="sidebar-label">{item.group}</div>}
                <button
                  className={`nav-item${route === item.id ? ' active' : ''}`}
                  onClick={() => onNavigate(item.id)}
                  aria-current={route === item.id ? 'page' : undefined}
                >
                  <Icon size={17} strokeWidth={1.9} />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                  <ChevronRight size={14} className="nav-arrow" />
                </button>
              </div>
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
            <strong>${totalEquity.toLocaleString('en-US', { maximumFractionDigits: 0 })}</strong>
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
          <span>{user ? 'demo · local-first' : 'local-first'}</span>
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

          <div className="ticker-strip" aria-label="Live market tickers">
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
            <button
              className="palette-trigger"
              onClick={() => setPaletteOpen(true)}
              title="Search workspace (⌘K)"
              aria-label="Search workspace"
            >
              <Command size={14} />
              <span>Search</span>
              <kbd>⌘K</kbd>
            </button>
            <span className={`feed-chip ${live ? 'live' : 'sim'}`} title={live ? 'Streaming public Binance ticker data' : 'Live stream unavailable — simulated random walk'}>
              <i className="dot" />
              <span className="feed-label">{live ? 'Live' : 'Sim'}</span>
            </span>
            <button
              className="icon-btn notification-bell"
              onClick={() => onNavigate('notifications')}
              title="Notifications"
              aria-label={`Open notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="notification-badge" aria-hidden="true">{unreadCount}</span>
              )}
            </button>
            <span className="clock">
              {clock.toLocaleTimeString('en-GB', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                timeZone: 'UTC',
              })}{' '}
              UTC
            </span>
            {user && (
              <button className="user-chip" onClick={() => { void logout(); onNavigate('overview') }} title="Sign out">
                <span className="user-avatar">{user.email.slice(0, 1).toUpperCase()}</span>
                <span className="user-copy">
                  <strong>Demo</strong>
                  <small>Local workspace</small>
                </span>
                <LogOut size={13} />
              </button>
            )}
          </div>
        </header>

        <main className="page" id="main-content" key={route} tabIndex={-1}>
          {children}
        </main>

        <nav className="mobile-tabbar" aria-label="Mobile navigation">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                className={route === tab.id ? 'active' : ''}
                onClick={() => onNavigate(tab.id)}
                aria-current={route === tab.id ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={1.9} />
                <span>{tab.label}</span>
              </button>
            )
          })}
          <button className={menuOpen ? 'active' : ''} onClick={() => setMenuOpen(true)}>
            <Menu size={19} strokeWidth={1.9} />
            <span>More</span>
          </button>
        </nav>
      </div>

      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <ToastStack />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={onNavigate} />
    </div>
  )
}
