import { useState, useEffect } from 'react'
import { useNotifications, useNotifier } from '../state/NotificationContext'
import { useApp } from '../state/AppContext'
import NotificationCenter from '../components/NotificationCenter'
import PageHead from '../components/PageHead'
import { Bell, BellOff, Zap, AlertTriangle, CheckCircle2, Shield, MessageSquare, Smartphone, Mail, Volume2, VolumeX, Moon, Sun, Settings, Filter, Archive, Trash2, Check, X } from 'lucide-react'

export default function Notifications() {
  const { toast } = useApp()
  const notify = useNotifier()
  const [showTestPanel, setShowTestPanel] = useState(false)

  const quickTests = [
    { type: 'signal' as const, label: 'Signal', icon: Zap, color: 'green' },
    { type: 'price_alert' as const, label: 'Price Alert', icon: AlertTriangle, color: 'amber' },
    { type: 'autopilot_execution' as const, label: 'Autopilot Exec', icon: CheckCircle2, color: 'blue' },
    { type: 'order_fill' as const, label: 'Order Fill', icon: Shield, color: 'green' },
    { type: 'liquidation_warning' as const, label: 'Liquidation', icon: AlertTriangle, color: 'red' },
    { type: 'backtest_complete' as const, label: 'Backtest Done', icon: AlertTriangle, color: 'blue' },
  ]

  const runTest = (type: string) => {
    const testMap: Record<string, any> = {
      signal: { type: 'signal', priority: 'high', title: '📊 New Signal', message: 'BTCUSDT Long setup detected at 48,500', persistent: false, channels: ['inapp', 'push'], actionUrl: '#/signals', actionLabel: 'View Signal' },
      price_alert: { type: 'price_alert', priority: 'high', title: '💰 Price Alert', message: 'BTCUSDT hit 48,500 (your alert)', persistent: false, channels: ['inapp', 'push'], actionUrl: '#/scanner', actionLabel: 'View Scanner' },
      autopilot_execution: { type: 'autopilot_execution', priority: 'high', title: '🤖 Autopilot Executed', message: 'Bought 0.05 BTCUSDT at 48,500', persistent: false, channels: ['inapp', 'push'], actionUrl: '#/automation', actionLabel: 'View Autopilot' },
      order_fill: { type: 'order_fill', priority: 'high', title: '✅ Order Filled', message: 'Long 0.1 ETHUSDT filled at 2,450', persistent: false, channels: ['inapp', 'push'], actionUrl: '#/desk', actionLabel: 'View Desk' },
      liquidation_warning: { type: 'liquidation_warning', priority: 'critical', title: '⚠️ Liquidation Warning', message: 'BTCUSDT position at 92% margin used', persistent: true, channels: ['inapp', 'push'], actionUrl: '#/desk', actionLabel: 'View Position' },
      backtest_complete: { type: 'backtest_complete', priority: 'normal', title: '📊 Backtest Complete', message: 'BTCUSDT 15m walk-forward finished: -2.3% return', persistent: false, channels: ['inapp'], actionUrl: '#/backtest-lab', actionLabel: 'View Results' },
    }
    const test = testMap[type]
    if (test) {
      notify(test.type, test.title, test.message, { priority: test.priority, channels: test.channels, persistent: test.persistent, actionUrl: test.actionUrl, actionLabel: test.actionLabel })
    }
  }

  return (
    <div className="notifications-page">
      <PageHead
        eyebrow="Notifications"
        title="Notification Center"
        description="Manage all your trading notifications, signals, alerts, and system messages in one place."
        actions={
          <>
            <button className="btn ghost" onClick={() => setShowTestPanel(!showTestPanel)}>
              <Filter size={15} /> {showTestPanel ? 'Hide' : 'Show'} Test Panel
            </button>
          </>
        }
      />

      {showTestPanel && (
        <section className="panel test-panel">
          <div className="panel-head">
            <div><span className="eyebrow">Testing</span><h3>Quick Test Notifications</h3></div>
          </div>
          <div className="test-grid">
            {quickTests.map(({ type, label, icon: Icon, color }) => (
              <button
                key={type}
                className="test-btn"
                onClick={() => runTest(type)}
                style={{ borderLeftColor: color }}
              >
                <Icon size={18} style={{ color }} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <p className="panel-copy small">Click any button to send a test notification. Check the notification center (bell icon in header) to see them.</p>
        </section>
      )}

      <NotificationCenter />
    </div>
  )
}