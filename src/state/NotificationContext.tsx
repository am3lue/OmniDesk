import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react'
import type { 
  Notification, 
  NotificationPreferences, 
  NotificationType, 
  NotificationPriority,
} from '../types'
import { DEFAULT_PREFERENCES } from '../types'
import { signalAccount, agentAccount, agentReads, autoPositionCount, signalCandidate, planNotional, type AgentRead, type SignalAutoRule as SignalAutoRuleType } from '../lib/automation'
import { priceOf, metrics, closePosition as closePositionEngine, placeOrder as placeOrderEngine } from '../lib/paper'
import { readMarket } from '../lib/indicators'
import { fmtDateTime } from '../lib/format'
import { uid } from '../lib/format'

const STORAGE_KEY = 'omnidesk.notifications.v1'
const PREFS_KEY = 'omnidesk.notifprefs.v1'
const AUTO_EVENT_KEY = 'omnidesk.autoevents.v1'
const AUTO_PENDING_KEY = 'omnidesk.autopending.v1'

export interface NotificationContextValue {
  notifications: Notification[]
  unreadCount: number
  preferences: NotificationPreferences
  loading: boolean
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived'>) => string
  markRead: (id: string) => void
  markAllRead: () => void
  archive: (id: string) => void
  archiveAll: () => void
  deleteNotification: (id: string) => void
  clearAll: () => void
  updatePreferences: (prefs: Partial<NotificationPreferences>) => void
  requestPushPermission: () => Promise<NotificationPermission>
  subscribeToPush: () => Promise<void>
  unsubscribeFromPush: () => Promise<void>
  testNotification: (type: string) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

function loadNotifications(): Notification[] {
  try {
    const raw = localStorage.getItem('omnidesk.notifications.v1')
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function loadPreferences(): NotificationPreferences {
  try {
    const raw = localStorage.getItem('omnidesk.notifprefs.v1')
    if (!raw) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>
    return { ...DEFAULT_PREFERENCES, ...parsed, types: { ...DEFAULT_PREFERENCES.types, ...(parsed.types || {}) } }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

function saveNotifications(notifications: Notification[]) {
  try {
    localStorage.setItem('omnidesk.notifications.v1', JSON.stringify(notifications.slice(-500)))
  } catch { }
}

function savePreferences(prefs: NotificationPreferences) {
  try {
    localStorage.setItem('omnidesk.notifprefs.v1', JSON.stringify(prefs))
  } catch { }
}

function shouldNotify(prefs: NotificationPreferences, type: string, priority: string): boolean {
  if (!prefs.enabled) return false
  const typePref = prefs.types[type as keyof typeof prefs.types]
  if (!typePref?.enabled) return false
  if (!typePref.channels.includes('inapp')) return false
  
  // Check quiet hours
  if (prefs.quietHours.enabled) {
    const now = new Date()
    const tz = prefs.quietHours.timezone || 'UTC'
    const currentTime = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', timeZone: tz })
    const start = prefs.quietHours.start
    const end = prefs.quietHours.end
    if (start <= end) {
      if (currentTime >= start && currentTime < end) return false
    } else {
      if (currentTime >= start || currentTime < end) return false
    }
    return true
  }
  return true
}

function loadAutoSettings(): any {
  try {
    const raw = localStorage.getItem('omnidesk.automation.v1')
    if (!raw) return null
    return JSON.parse(raw)
  } catch { return null }
}

function saveAutoSettings(settings: any) {
  try {
    localStorage.setItem('omnidesk.automation.v1', JSON.stringify(settings))
  } catch { }
}

function loadPending(): any[] {
  try {
    const raw = localStorage.getItem('omnidesk.autopending.v1')
    if (!raw) return []
    return JSON.parse(raw)
  } catch { return [] }
}

function savePending(list: any[]) {
  try {
    localStorage.setItem('omnidesk.autopending.v1', JSON.stringify(list.slice(0, 40)))
  } catch { }
}

function loadAutoEvents(): any[] {
  try {
    const raw = localStorage.getItem('omnidesk.autoevents.v1')
    if (!raw) return []
    return JSON.parse(raw)
  } catch { return [] }
}

function saveAutoEvents(events: any[]) {
  try {
    localStorage.setItem('omnidesk.autoevents.v1', JSON.stringify(events.slice(0, 200)))
  } catch { }
}

function loadSignals(): any[] {
  try {
    const raw = localStorage.getItem('omnidesk.signals.v1')
    if (!raw) return []
    return JSON.parse(raw)
  } catch { return [] }
}

// Standalone addNotification function for use outside React components
export function addNotification(notification: Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived'>): string {
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
  const newNotification: Notification = {
    ...notification,
    id,
    timestamp: Date.now(),
    read: false,
    archived: false,
  }
  
  // Load current notifications
  const notifications = loadNotifications()
  
  // Load preferences to check if should notify
  const prefs = loadPreferences()
  const shouldNotifyInApp = shouldNotify(prefs, notification.type, notification.priority)
  
  if (shouldNotifyInApp) {
    const updated = [newNotification, ...notifications].slice(0, 500)
    localStorage.setItem('omnidesk.notifications.v1', JSON.stringify(updated))
    // Play sound would be here if we had access to audio
    // showPushNotification would be here if we had access to SW registration
  } else if (notification.channels.includes('inapp')) {
    const updated = [newNotification, ...loadNotifications()].slice(0, 500)
    localStorage.setItem('omnidesk.notifications.v1', JSON.stringify(updated))
  }
  
  return id
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>(() => loadNotifications())
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => loadPreferences())
  const [loading, setLoading] = useState(true)
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const init = async () => {
      setNotifications(loadNotifications())
      setPreferences(loadPreferences())
      
      if (typeof window !== 'undefined') {
        // Initialize audio for notification sounds
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hV0pG2vV7')
        audio.volume = 0.3
        audioRef.current = audio
        
        // Register service worker
        if ('serviceWorker' in navigator) {
          try {
            const reg = await navigator.serviceWorker.register('/sw.js')
            setSwRegistration(reg)
          } catch (e) {
            console.warn('SW registration failed:', e)
          }
        }
      }
      
      setLoading(false)
    }
    init()
  }, [])

  // Persist notifications
  useEffect(() => {
    if (!loading) saveNotifications(notifications)
  }, [notifications, loading])

  // Persist preferences
  useEffect(() => {
    if (!loading) savePreferences(preferences)
  }, [preferences, loading])

  // Play notification sound
  const playSound = useCallback(() => {
    if (preferences.sound && audioRef.current) {
      audioRef.current.currentTime = 0
      audioRef.current.play().catch(() => {})
    }
  }, [preferences.sound])

  // Show browser push notification
  const showPushNotification = useCallback((notification: Notification) => {
    if (!preferences.channels.push) return
    if (Notification.permission !== 'granted') return
    if (swRegistration) {
      swRegistration.showNotification(notification.title, {
        body: notification.message,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: notification.id,
        data: { url: notification.actionUrl || '/', notificationId: notification.id },
        requireInteraction: notification.priority === 'critical' || notification.priority === 'high',
        silent: !preferences.sound,
      })
    } else if ('Notification' in window) {
      new Notification(notification.title, {
        body: notification.message,
        icon: '/icon-192.png',
        tag: notification.id,
        silent: !preferences.sound,
      })
    }
  }, [preferences.channels.push, swRegistration])

  // Add notification
  const addNotification = useCallback((
    notification: Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived'>
  ): string => {
    const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
    const newNotification: Notification = {
      ...notification,
      id,
      timestamp: Date.now(),
      read: false,
      archived: false,
    }

    // Check if should notify based on preferences
    const shouldNotifyInApp = shouldNotify(preferences, notification.type, notification.priority)
    
    if (shouldNotifyInApp) {
      setNotifications(prev => [newNotification, ...prev])
      playSound()
      if (notification.channels.includes('push') || notification.channels.length === 0) {
        showPushNotification(newNotification)
      }
    } else if (notification.channels.includes('inapp')) {
      // Still add to in-app but don't show push/play sound
      setNotifications(prev => [newNotification, ...prev])
    }

    return id
  }, [preferences, playSound, showPushNotification])

  // Notification actions
  const markRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }, [])

  const archive = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, archived: true } : n))
  }, [])

  const archiveAll = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, archived: true })))
  }, [])

  const deleteNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  const clearAll = useCallback(() => {
    setNotifications([])
  }, [])

  const updatePreferences = useCallback((prefs: Partial<NotificationPreferences>) => {
    setPreferences(prev => ({ ...prev, ...prefs, types: { ...prev.types, ...prefs.types } }))
  }, [])

  // Push notification permission
  const requestPushPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (!('Notification' in window)) return 'denied'
    const permission = await Notification.requestPermission()
    setPreferences(prev => ({ ...prev, desktopPermission: permission }))
    return permission
  }, [])

  // Subscribe to push
  const subscribeToPush = useCallback(async () => {
    if (!swRegistration) {
      const reg = await navigator.serviceWorker.register('/sw.js')
      setSwRegistration(reg)
    }
    if (!swRegistration) throw new Error('SW registration failed')
    
    const permission = await requestPushPermission()
    if (permission !== 'granted') throw new Error('Permission denied')
    
    const subscription = await swRegistration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: (import.meta as any).env?.VITE_VAPID_PUBLIC_KEY || '',
    })
    
    setPreferences(prev => ({ ...prev, channels: { ...prev.channels, push: true } }))
  }, [swRegistration, requestPushPermission])

  const unsubscribeFromPush = useCallback(async () => {
    if (swRegistration) {
      const subscription = await swRegistration.pushManager.getSubscription()
      if (subscription) {
        await subscription.unsubscribe()
      }
    }
    setPreferences(prev => ({ ...prev, channels: { ...prev.channels, push: false } }))
  }, [swRegistration])

  // Test notification
  const testNotification = useCallback((type: string) => {
    const testNotifications: Record<string, Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived'>> = {
      signal: { type: 'signal', priority: 'high', title: '📊 New Signal', message: 'BTCUSDT Long setup detected at 48,500', persistent: false, channels: ['inapp', 'push'] },
      price_alert: { type: 'price_alert', priority: 'high', title: '💰 Price Alert', message: 'BTCUSDT hit 48,500 (your alert)', persistent: false, channels: ['inapp', 'push'] },
      autopilot_execution: { type: 'autopilot_execution', priority: 'high', title: '🤖 Autopilot Executed', message: 'Bought 0.05 BTCUSDT at 48,500', persistent: false, channels: ['inapp', 'push'] },
      autopilot_signal: { type: 'autopilot_signal', priority: 'normal', title: '🤖 Autopilot Signal', message: 'BTCUSDT long signal generated (score 78)', persistent: false, channels: ['inapp'] },
      backtest_complete: { type: 'backtest_complete', priority: 'normal', title: '📊 Backtest Complete', message: 'BTCUSDT 15m walk-forward finished: -2.3% return', persistent: false, channels: ['inapp'] },
      order_fill: { type: 'order_fill', priority: 'high', title: '✅ Order Filled', message: 'Long 0.1 ETHUSDT filled at 2,450', persistent: false, channels: ['inapp', 'push'] },
      liquidation_warning: { type: 'liquidation_warning', priority: 'critical', title: '⚠️ Liquidation Warning', message: 'BTCUSDT position at 92% margin used', persistent: true, channels: ['inapp', 'push'] },
      daily_loss_limit: { type: 'daily_loss_limit', priority: 'critical', title: '🛑 Daily Loss Limit Hit', message: 'Daily loss limit of 5% reached. Autopilot paused.', persistent: true, channels: ['inapp', 'push'] },
      system: { type: 'system', priority: 'normal', title: 'ℹ️ System', message: 'Market data feed reconnected', persistent: false, channels: ['inapp'] },
      info: { type: 'info', priority: 'low', title: 'ℹ️ Info', message: 'New Pine script added to library', persistent: false, channels: ['inapp'] },
    }
    
    const test = testNotifications[type]
    if (test) addNotification(test)
  }, [addNotification])

  const value: NotificationContextValue = {
    notifications,
    unreadCount: notifications.filter(n => !n.read && !n.archived).length,
    preferences,
    loading,
    addNotification,
    markRead,
    markAllRead,
    archive,
    archiveAll,
    deleteNotification,
    clearAll,
    updatePreferences,
    requestPushPermission,
    subscribeToPush,
    unsubscribeFromPush,
    testNotification,
  }

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}

// Hook for easy notification sending from anywhere
export function useNotifier() {
  const { addNotification } = useNotifications()
  
  return useCallback((
    type: NotificationType,
    title: string,
    message: string,
    options: Partial<Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived' | 'type'>> = {}
  ) => {
    return addNotification({
      type,
      title,
      message,
      priority: 'normal',
      persistent: false,
      channels: ['inapp'],
      ...options,
    })
  }, [addNotification])
}

// Re-export types from types.ts
export type { 
  Notification, 
  NotificationPreferences, 
  NotificationType, 
  NotificationPriority,
} from '../types'
export { DEFAULT_PREFERENCES } from '../types'