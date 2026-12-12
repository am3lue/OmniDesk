import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './state/AuthContext'
import { NotificationProvider } from './state/NotificationContext'
import Auth from './pages/Auth'
import Shell, { type Route } from './components/Shell'
import ErrorBoundary from './components/ErrorBoundary'

const Overview = lazy(() => import('./pages/Overview'))
const Signals = lazy(() => import('./pages/Signals'))
const Scanner = lazy(() => import('./pages/Scanner'))
const Strategies = lazy(() => import('./pages/Strategies'))
const StrategyBuilder = lazy(() => import('./pages/StrategyBuilder'))
const Backtest = lazy(() => import('./pages/Backtest'))
const BacktestLab = lazy(() => import('./pages/BacktestLab'))
const Desk = lazy(() => import('./pages/Desk'))
const Market = lazy(() => import('./pages/Market'))
const Agents = lazy(() => import('./pages/Agents'))
const Automation = lazy(() => import('./pages/Automation'))
const Settings = lazy(() => import('./pages/Settings'))
const Notifications = lazy(() => import('./pages/Notifications'))

const ROUTES: Route[] = ['overview', 'signals', 'scanner', 'strategies', 'strategy-builder', 'backtest', 'backtest-lab', 'desk', 'automation', 'market', 'agents', 'settings', 'notifications']

const TITLES: Record<Route, string> = {
  overview: 'Command overview',
  signals: 'Signal board',
  scanner: 'Market Scanner',
  strategies: 'Strategy library',
  'strategy-builder': 'Strategy Builder',
  backtest: 'Backtests',
  'backtest-lab': 'Backtest Lab',
  desk: 'Paper desk',
  automation: 'Autopilot',
  market: 'Market depth',
  agents: 'AI agents',
  settings: 'Settings',
  notifications: 'Notifications',
}

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return (ROUTES.includes(raw as Route) ? raw : 'overview') as Route
}

function PageSkeleton() {
  return (
    <div className="page-skeleton" aria-busy="true" aria-label="Loading view">
      <div className="skel skel-eyebrow" />
      <div className="skel skel-title" />
      <div className="skel skel-copy" />
      <div className="skel-grid">
        <div className="skel skel-card" />
        <div className="skel skel-card" />
        <div className="skel skel-card" />
      </div>
    </div>
  )
}

function AppContent() {
  const { user, loading } = useAuth()
  const [route, setRoute] = useState<Route>(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    document.title = `OmniDesk · ${TITLES[route]}`
  }, [route])

  const navigate = (r: Route) => {
    window.location.hash = `#/${r}`
  }

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loader"></div>
        <p>Loading workspace…</p>
      </div>
    )
  }

  if (!user) {
    return <Auth />
  }

  return (
    <Shell route={route} onNavigate={navigate}>
      <ErrorBoundary key={route}>
        <Suspense fallback={<PageSkeleton />}>
          {route === 'overview' && <Overview onNavigate={navigate} />}
          {route === 'signals' && <Signals />}
          {route === 'scanner' && <Scanner />}
          {route === 'strategies' && <Strategies />}
          {route === 'strategy-builder' && <StrategyBuilder />}
          {route === 'backtest' && <Backtest />}
          {route === 'backtest-lab' && <BacktestLab />}
          {route === 'desk' && <Desk />}
          {route === 'automation' && <Automation />}
          {route === 'market' && <Market />}
          {route === 'agents' && <Agents />}
          {route === 'settings' && <Settings />}
          {route === 'notifications' && <Notifications />}
        </Suspense>
      </ErrorBoundary>
    </Shell>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <AppContent />
      </NotificationProvider>
    </AuthProvider>
  )
}
