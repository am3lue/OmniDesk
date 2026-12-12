import { useMemo, useState } from 'react'
import {
  Archive, AlertTriangle, AlertCircle, BellOff, Check, CheckCircle2, Clock, Copy,
  Download, Eye, EyeOff, FileCode2, Filter, Info, Mail, MessageSquare,
  Moon, RotateCcw, Save, Settings, Shield, Smartphone, Sun, Trash2,
  Volume2, VolumeX, X, Zap
} from 'lucide-react'
import Badge from './Badge'
import Modal from './Modal'
import { useNotifications, DEFAULT_PREFERENCES } from '../state/NotificationContext'
import type { Notification, NotificationPreferences } from '../state/NotificationContext'
import { cx } from '../lib/format'

const TYPE_ICONS: Record<string, typeof MessageSquare> = {
  signal: Zap,
  price_alert: AlertTriangle,
  autopilot_execution: CheckCircle2,
  autopilot_signal: Zap,
  backtest_complete: AlertTriangle,
  order_fill: CheckCircle2,
  liquidation_warning: AlertTriangle,
  daily_loss_limit: AlertTriangle,
  system: Info,
  info: Info,
}

const TYPE_LABELS: Record<string, string> = {
  signal: 'Signal',
  price_alert: 'Price Alert',
  autopilot_execution: 'Autopilot Execution',
  autopilot_signal: 'Autopilot Signal',
  backtest_complete: 'Backtest Complete',
  order_fill: 'Order Fill',
  liquidation_warning: 'Liquidation Warning',
  daily_loss_limit: 'Daily Loss Limit',
  system: 'System',
  info: 'Info',
}

const PRIORITY_COLORS: Record<string, string> = {
  low: '#59636e',
  normal: '#6ea8fe',
  high: '#fbbf24',
  critical: '#fb7185',
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'archived', label: 'Archived' },
  { id: 'signal', label: 'Signals' },
  { id: 'price_alert', label: 'Price Alerts' },
  { id: 'autopilot', label: 'Autopilot' },
  { id: 'trading', label: 'Trading' },
  { id: 'system', label: 'System' },
] as const

type FilterId = typeof FILTERS[number]['id']

export default function NotificationCenter() {
  const {
    notifications,
    unreadCount,
    preferences,
    addNotification,
    markRead,
    markAllRead,
    archive,
    archiveAll,
    deleteNotification,
    clearAll,
    updatePreferences,
    testNotification,
  } = useNotifications()
  
  const [filter, setFilter] = useState<FilterId>('all')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    let list = notifications

    // The archived tab is an explicit override: it always shows archived
    // items even while the "show archived" toggle is off.
    if (filter === 'archived') {
      return list.filter(n => n.archived)
    }

    if (!showArchived) {
      list = list.filter(n => !n.archived)
    }

    switch (filter) {
      case 'unread':
        list = list.filter(n => !n.read && !n.archived)
        break
      case 'signal':
        list = list.filter(n => n.type === 'signal')
        break
      case 'price_alert':
        list = list.filter(n => n.type === 'price_alert')
        break
      case 'autopilot':
        list = list.filter(n => n.type === 'autopilot_execution' || n.type === 'autopilot_signal')
        break
      case 'trading':
        list = list.filter(n => ['order_fill', 'liquidation_warning', 'daily_loss_limit'].includes(n.type))
        break
      case 'system':
        list = list.filter(n => ['system', 'info'].includes(n.type))
        break
    }

    return list
  }, [notifications, filter, showArchived])

  const grouped = useMemo(() => {
    const groups: Record<string, Notification[]> = {}
    const ordered = [...filtered].sort((a, b) => b.timestamp - a.timestamp)
    for (const n of ordered) {
      const date = new Date(n.timestamp).toLocaleDateString('en-GB', { 
        weekday: 'short', 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric' 
      })
      if (!groups[date]) groups[date] = []
      groups[date].push(n)
    }
    return groups
  }, [filtered])

  const handleTestNotification = (type: string) => {
    testNotification(type as any)
  }

  return (
    <div className="notification-center">
      <div className="center-header">
        <div className="header-left">
          <Badge tone={unreadCount > 0 ? 'amber' : 'neutral'}>{unreadCount} unread</Badge>
        </div>
        <div className="header-actions">
          <button className="btn ghost" onClick={() => setSettingsOpen(true)}>
            <Settings size={16} /> Preferences
          </button>
          <button className="btn ghost" onClick={() => setShowArchived(!showArchived)}>
            <Archive size={16} /> {showArchived ? 'Hide' : 'Show'} Archived
          </button>
        </div>
      </div>

      <div className="center-toolbar">
        <div className="filter-group">
          {FILTERS.map(f => (
            <button
              key={f.id}
              className={cx('filter-btn', filter === f.id && 'active')}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="toolbar-actions">
          {unreadCount > 0 && (
            <button className="btn ghost small" onClick={markAllRead}>
              <Check size={14} /> Mark All Read
            </button>
          )}
          {notifications.some(n => n.archived) && (
            <button className="btn ghost small" onClick={archiveAll}>
              <Archive size={14} /> Archive All
            </button>
          )}
          <button className="btn ghost danger small" onClick={clearAll}>
            <Trash2 size={14} /> Clear All
          </button>
        </div>
      </div>

      {notifications.length === 0 && (
        <div className="empty-state">
          <BellOff size={48} />
          <h3>No notifications yet</h3>
          <p>Notifications will appear here when signals trigger, autopilot executes, or price alerts hit.</p>
          <div className="test-buttons">
            <span className="text-link" onClick={() => handleTestNotification('signal')}>Test Signal</span>
            <span className="text-link" onClick={() => handleTestNotification('price_alert')}>Test Price Alert</span>
            <span className="text-link" onClick={() => handleTestNotification('autopilot_execution')}>Test Autopilot</span>
          </div>
        </div>
      )}

      {Object.entries(grouped).map(([date, items]) => (
        <div key={date} className="notification-group">
          <div className="group-header">
            <span className="group-date">{date}</span>
            <span className="group-count">{items.length} notification{items.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="notification-list">
            {items.map(notification => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onRead={markRead}
                onArchive={archive}
                onDelete={deleteNotification}
                onExpand={() => setExpandedId(expandedId === notification.id ? null : notification.id)}
                expanded={expandedId === notification.id}
              />
            ))}
          </div>
        </div>
      ))}

      {Object.keys(grouped).length === 0 && notifications.length > 0 && (
        <div className="empty-state">
          <Filter size={48} />
          <h3>No notifications match this filter</h3>
        </div>
      )}

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Notification Preferences" width={720}>
        <NotificationSettings preferences={preferences} onChange={updatePreferences} />
      </Modal>
    </div>
  )
}

interface NotificationItemProps {
  notification: Notification
  onRead: (id: string) => void
  onArchive: (id: string) => void
  onDelete: (id: string) => void
  onExpand: () => void
  expanded: boolean
}

function NotificationItem({ notification, onRead, onArchive, onDelete, onExpand, expanded }: NotificationItemProps) {
  const Icon = TYPE_ICONS[notification.type] || Info
  const priorityColor = PRIORITY_COLORS[notification.priority]
  const isUnread = !notification.read && !notification.archived

  return (
    <div className={cx('notification-item', notification.priority, isUnread && 'unread', expanded && 'expanded', notification.archived && 'archived')}>
      <div className="notification-main" onClick={onExpand}>
        <div className="notification-icon" style={{ borderColor: priorityColor }}>
          <Icon size={18} style={{ color: priorityColor }} />
        </div>
        <div className="notification-content">
          <div className="notification-header">
            <span className="notification-title">{notification.title}</span>
            <div className="notification-meta">
              <span className="notification-time">{formatTime(notification.timestamp)}</span>
              <Badge tone={notification.priority as any}>{notification.priority.toUpperCase()}</Badge>
              <Badge tone="neutral">{TYPE_LABELS[notification.type] || notification.type}</Badge>
              {notification.persistent && <span className="persistent-badge">Pinned</span>}
            </div>
          </div>
          <p className="notification-message">{notification.message}</p>
          {notification.actionUrl && notification.actionLabel && (
            <a href={notification.actionUrl} className="notification-action" onClick={e => e.stopPropagation()}>
              {notification.actionLabel} <span>→</span>
            </a>
          )}
          {expanded && notification.metadata && (
            <details className="notification-details">
              <summary>Metadata</summary>
              <pre>{JSON.stringify(notification.metadata, null, 2)}</pre>
            </details>
          )}
        </div>
        <div className="notification-indicator" style={{ borderColor: priorityColor }} />
      </div>

      <div className="notification-actions">
        {!notification.read && (
          <button className="icon-btn" onClick={e => { e.stopPropagation(); onRead(notification.id) }} aria-label="Mark as read">
            <Check size={14} />
          </button>
        )}
        {!notification.archived && (
          <button className="icon-btn" onClick={e => { e.stopPropagation(); onArchive(notification.id) }} aria-label="Archive">
            <Archive size={14} />
          </button>
        )}
        <button className="icon-btn danger" onClick={e => { e.stopPropagation(); onDelete(notification.id) }} aria-label="Delete">
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

function formatTime(ts: number): string {
  const date = new Date(ts)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  
  if (diff < 60000) return 'Just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function NotificationSettings({ preferences, onChange }: { preferences: NotificationPreferences; onChange: (prefs: Partial<NotificationPreferences>) => void }) {
  const [activeTab, setActiveTab] = useState<'general' | 'types' | 'channels' | 'quiet'>('general')

  return (
    <div className="settings-modal">
      <div className="settings-tabs">
        {['general', 'types', 'channels', 'quiet'].map(tab => (
          <button
            key={tab}
            className={activeTab === tab ? 'active' : ''}
            onClick={() => setActiveTab(tab as any)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="settings-section">
          <h4>General</h4>
          <label className="toggle-row">
            <div><strong>Enable Notifications</strong><span>Master switch for all notifications</span></div>
            <input type="checkbox" className="switch" checked={preferences.enabled} onChange={e => onChange({ enabled: e.target.checked })} />
          </label>
          <label className="toggle-row">
            <div><strong>Notification Sound</strong><span>Play sound for new notifications</span></div>
            <input type="checkbox" className="switch" checked={preferences.sound} onChange={e => onChange({ sound: e.target.checked })} />
          </label>
          <label className="toggle-row">
            <div><strong>Desktop Notifications</strong><span>Show browser push notifications</span></div>
            <input type="checkbox" className="switch" checked={preferences.channels.push} onChange={e => onChange({ channels: { ...preferences.channels, push: e.target.checked } })} />
          </label>
        </div>
      )}

      {activeTab === 'channels' && (
        <div className="settings-section">
          <h4>Delivery Channels</h4>
          <div className="channel-grid">
            {[
              { id: 'inapp', label: 'In-App', icon: MessageSquare, desc: 'Show in notification center' },
              { id: 'push', label: 'Push', icon: Smartphone, desc: 'Browser push notifications' },
              { id: 'email', label: 'Email', icon: Mail, desc: 'Email notifications (future)' },
            ].map(ch => (
              <label key={ch.id} className="channel-card">
                <input type="checkbox" checked={preferences.channels[ch.id as keyof typeof preferences.channels]} onChange={e => onChange({ channels: { ...preferences.channels, [ch.id]: e.target.checked } })} />
                <div className="channel-info">
                  <div className="channel-icon"><ch.icon size={20} /></div>
                  <strong>{ch.label}</strong>
                  <small>{ch.desc}</small>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'types' && (
        <div className="settings-section">
          <h4>Notification Types</h4>
          <p className="section-desc">Configure which notification types you want to receive and their priority.</p>
          {Object.entries(preferences.types).map(([type, config]) => {
            const Icon = TYPE_ICONS[type] || Info
            return (
              <div key={type} className="type-row">
                <div className="type-info">
                  <Icon size={16} style={{ color: PRIORITY_COLORS[config.priority] }} />
                  <div>
                    <strong>{TYPE_LABELS[type] || type}</strong>
                    <small>{type.replace('_', ' ')} notifications</small>
                  </div>
                </div>
                <div className="type-controls">
                  <label className="toggle-inline">
                    <input type="checkbox" checked={config.enabled} onChange={e => onChange({ types: { ...preferences.types, [type]: { ...config, enabled: e.target.checked } } })} />
                  </label>
                  <select value={config.priority} onChange={e => onChange({ types: { ...preferences.types, [type]: { ...config, priority: e.target.value as any } } })} className="priority-select">
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                  <div className="channel-toggles">
                    {(['inapp', 'push', 'email'] as const).map(ch => (
                      <label key={ch} className="mini-toggle">
                        <input type="checkbox" checked={config.channels.includes(ch)} onChange={e => onChange({ types: { ...preferences.types, [type]: { ...config, channels: e.target.checked ? [...config.channels, ch] : config.channels.filter(c => c !== ch) } } })} />
                        <span className="mini-label">{ch}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {activeTab === 'quiet' && (
        <div className="settings-section">
          <h4>Quiet Hours</h4>
          <label className="toggle-row">
            <div><strong>Enable Quiet Hours</strong><span>Suppress notifications during specified hours</span></div>
            <input type="checkbox" className="switch" checked={preferences.quietHours.enabled} onChange={e => onChange({ quietHours: { ...preferences.quietHours, enabled: e.target.checked } })} />
          </label>
          <div className="quiet-config">
            <label className="field">
              <span>Start Time</span>
              <input type="time" value={preferences.quietHours.start} onChange={e => onChange({ quietHours: { ...preferences.quietHours, start: e.target.value } })} />
            </label>
            <label className="field">
              <span>End Time</span>
              <input type="time" value={preferences.quietHours.end} onChange={e => onChange({ quietHours: { ...preferences.quietHours, end: e.target.value } })} />
            </label>
            <label className="field">
              <span>Timezone</span>
              <input type="text" value={preferences.quietHours.timezone} onChange={e => onChange({ quietHours: { ...preferences.quietHours, timezone: e.target.value } })} />
            </label>
          </div>
        </div>
      )}

      <div className="settings-actions">
        <button className="btn ghost" onClick={() => onChange({ ...DEFAULT_PREFERENCES })}>Reset to Defaults</button>
        <button className="btn primary" onClick={() => {}}>Save Preferences</button>
      </div>
    </div>
  )
}
