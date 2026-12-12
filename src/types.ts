export type Side = 'long' | 'short'
export type OrderType = 'market' | 'limit'
export type DataSource = 'auto' | 'live' | 'sim'
export type OrderOrigin = 'signal' | 'agent'

export interface Candle {
  t: number
  o: number
  h: number
  l: number
  c: number
  v: number
  /** Where the bar came from: live exchange data or the seeded local feed. */
  source?: 'live' | 'sim'
}

export interface Quote {
  symbol: string
  price: number
  changePct: number
  high: number
  low: number
  volume: number
  updatedAt: number
  source: 'live' | 'sim'
}

export interface PricePoint {
  t: number
  v: number
}

export interface PaperPosition {
  id: string
  symbol: string
  side: Side
  qty: number
  entry: number
  leverage: number
  margin: number
  openedAt: number
  tp?: number
  sl?: number
  feePaid: number
  origin?: OrderOrigin
}

export interface PaperOrder {
  id: string
  symbol: string
  side: Side
  type: OrderType
  qty: number
  limit: number
  leverage: number
  createdAt: number
  tp?: number
  sl?: number
  origin?: OrderOrigin
}

export interface PaperFill {
  id: string
  symbol: string
  side: Side
  action: 'open' | 'close' | 'liquidation'
  qty: number
  price: number
  pnl: number
  fee: number
  at: number
  note?: string
  origin?: OrderOrigin
}

export interface PaperAccount {
  id: string
  name: string
  createdAt: number
  startingBalance: number
  balance: number
  leverage: number
  marginMode: 'isolated' | 'cross'
  feeBps: number
  slippageBps: number
  defaultSymbol: string
  maxPositionPct: number
  riskPerTradePct: number
  dailyLossLimitPct: number
  positions: PaperPosition[]
  orders: PaperOrder[]
  fills: PaperFill[]
  dayKey: string
  dayStartEquity: number
  equityCurve: PricePoint[]
}

export interface AccountMetrics {
  balance: number
  equity: number
  unrealized: number
  marginUsed: number
  freeMargin: number
  marginLevel: number
  exposure: number
  dayPnlPct: number
  openCount: number
}

export interface AppSettings {
  source: DataSource
  refreshMs: number
  confirmTrades: boolean
  compact: boolean
  defaultBalance: number
  defaultLeverage: number
  defaultFeeBps: number
  showSimulated: boolean
}

export interface SignalMeta {
  pair: string | null
  direction: 'long' | 'short' | 'neutral' | null
  entry: string | null
  tp: string[]
  sl: string | null
  status: 'open' | 'partial' | 'closed' | 'stopped' | 'watch' | null
  hit: string | null
  confidence: number
}

export interface SignalItem {
  id: string
  source: 'telegram' | 'whatsapp' | 'webhook' | 'manual'
  chat: string
  sender: string
  category: string
  text: string
  meta: SignalMeta
  createdAt: string
  media?: 'chart' | null
  local?: boolean
}

export interface StrategyInfo {
  slug: string
  name: string
  kind: string
  file: string
  lines: number
  summary: string
  tags: string[]
  origin: string
}

export interface AgentInfo {
  id: string
  name: string
  role: string
  status: string
  desc: string
  tools: string[]
}

export interface SystemInfo {
  id: string
  name: string
  origin: string
  stack: string
  status: string
  desc: string
  metrics: [string, string][]
}

export interface BacktestSummary {
  trades: number
  wins: number
  losses: number
  winRate: number
  pf: number
  net: number
  retPct: number
  expectancyR: number
  avgWin: number
  avgLoss: number
  maxDdPct: number
  bestR: number
  worstR: number
  longPnl: number
  shortPnl: number
  finalEquity: number
}

export interface BacktestTrade {
  side: 1 | -1
  entryBar: number
  exitBar: number
  entry: number
  exit: number
  qty: number
  pnl: number
  /** Fee charged on entry notional, included in `pnl`. */
  entryFee?: number
  /** Fee charged on exit notional, included in `pnl`. */
  exitFee?: number
  r: number
  entryTime: number
  exitTime: number
  exitReason?: 'stop' | 'target' | 'signal' | 'eod'
}

export interface BacktestData {
  symbol: string
  interval: string
  bars: number
  from: number
  to: number
  summary: BacktestSummary
  candles: [number, number, number, number, number][]
  equity: [number, number][]
  trades: BacktestTrade[]
}

export type NotificationType = 
  | 'signal' 
  | 'price_alert' 
  | 'autopilot_execution' 
  | 'autopilot_signal' 
  | 'backtest_complete' 
  | 'order_fill' 
  | 'liquidation_warning' 
  | 'daily_loss_limit' 
  | 'system' 
  | 'info'

export type NotificationPriority = 'low' | 'normal' | 'high' | 'critical'

export interface NotificationPreferences {
  enabled: boolean
  channels: {
    inapp: boolean
    push: boolean
    email: boolean
  }
  types: Record<NotificationType, {
    enabled: boolean
    priority: NotificationPriority
    channels: ('inapp' | 'push' | 'email')[]
  }>
  quietHours: {
    enabled: boolean
    start: string // HH:MM
    end: string // HH:MM
    timezone: string
  }
  sound: boolean
  desktopPermission: NotificationPermission
}

export interface Notification {
  id: string
  type: NotificationType
  priority: NotificationPriority
  title: string
  message: string
  timestamp: number
  read: boolean
  archived: boolean
  persistent?: boolean
  channels: ('inapp' | 'push' | 'email')[]
  actionUrl?: string
  actionLabel?: string
  metadata?: Record<string, unknown>
}

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: true,
  channels: { inapp: true, push: true, email: false },
  types: {
    signal: { enabled: true, priority: 'high', channels: ['inapp', 'push'] },
    price_alert: { enabled: true, priority: 'high', channels: ['inapp', 'push'] },
    autopilot_execution: { enabled: true, priority: 'high', channels: ['inapp', 'push'] },
    autopilot_signal: { enabled: true, priority: 'normal', channels: ['inapp'] },
    backtest_complete: { enabled: true, priority: 'normal', channels: ['inapp'] },
    order_fill: { enabled: true, priority: 'high', channels: ['inapp', 'push'] },
    liquidation_warning: { enabled: true, priority: 'critical', channels: ['inapp', 'push'] },
    daily_loss_limit: { enabled: true, priority: 'critical', channels: ['inapp', 'push'] },
    system: { enabled: true, priority: 'normal', channels: ['inapp'] },
    info: { enabled: true, priority: 'low', channels: ['inapp'] },
  },
  quietHours: { enabled: false, start: '22:00', end: '08:00', timezone: 'UTC' },
  sound: true,
  desktopPermission: 'default',
}
