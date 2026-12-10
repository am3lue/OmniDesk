import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './state/AuthContext'
import Auth from './pages/Auth'
import Shell, { type Route } from './components/Shell'
import Overview from './pages/Overview'
import Signals from './pages/Signals'
import Scanner from './pages/Scanner'
import Strategies from './pages/Strategies'
import StrategyBuilder from './pages/StrategyBuilder'
import Backtest from './pages/Backtest'
import BacktestLab from './pages/BacktestLab'
import Desk from './pages/Desk'
import Market from './pages/Market'
import Agents from './pages/Agents'
import Automation from './pages/Automation'
import Settings from './pages/Settings'

const ROUTES: Route[] = ['overview', 'signals', 'scanner', 'strategies', 'strategy-builder', 'backtest', 'backtest-lab', 'desk', 'automation', 'market', 'agents', 'settings']

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return (ROUTES.includes(raw as Route) ? raw : 'overview') as Route
}

function AppContent() {
  const { user, loading } = useAuth()
  
  if (loading) {
    return (
      <div className="app-loading">
        <div className="loader"></div>
        <p>Loading...</p>
      </div>
    )
  }
  
  if (!user) {
    return <Auth />
  }
  
  const [route, setRoute] = useState<Route>(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (r: Route) => {
    window.location.hash = `#/${r}`
  }

  return (
    <Shell route={route} onNavigate={navigate}>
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
    </Shell>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
