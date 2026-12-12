import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AccountMetrics,
  AppSettings,
  Candle,
  Notification,
  OrderType,
  PaperAccount,
  Quote,
  Side,
  SignalItem,
} from '../types'
import { DEFAULT_SETTINGS, clearPersisted, downloadJson, loadPersisted, savePersisted } from '../lib/storage'
import { fetchKlines, fetchQuotes, simTick, subscribeQuotes } from '../lib/priceFeed'
import {
  advanceAccount,
  closeAll as closeAllEngine,
  closePosition as closePositionEngine,
  metrics as metricsOf,
  newAccount,
  placeOrder as placeOrderEngine,
  type AccountInput,
  type OrderInput,
} from '../lib/paper'
import {
  AUTO_EVENT_KEY,
  AUTO_KEY,
  AUTO_PENDING_KEY,
  agentAccount,
  agentReads,
  defaultAutoSettings,
  loadAutoEvents,
  loadAutoSettings,
  loadPending,
  saveAutoEvents,
  saveAutoSettings,
  savePending,
  signalAccount,
  signalCandidate,
  type AgentAutoRule,
  type AutoEvent,
  type AutoProposal,
  type AutoSettings,
  type AutoStatus,
  type SignalAutoRule,
} from '../lib/automation'
import { SYMBOLS } from '../lib/format'
import demoSignalData from '../data/signals.json'
import { addNotification } from './NotificationContext'

const DEMO_SIGNALS = demoSignalData.items as unknown as SignalItem[]

export interface Toast {
  id: string
  kind: 'success' | 'error' | 'info'
  title: string
  message?: string
}

interface AppContextValue {
  accounts: PaperAccount[]
  activeAccount: PaperAccount | null
  activeId: string
  settings: AppSettings
  quotes: Record<string, Quote>
  history: Record<string, Candle[]>
  live: boolean
  lastTick: number
  toasts: Toast[]
  setActiveId: (id: string) => void
  createAccount: (input: AccountInput) => PaperAccount
  updateAccount: (id: string, patch: Partial<PaperAccount>) => void
  deleteAccount: (id: string) => void
  resetAccount: (id: string) => void
  placeOrder: (accountId: string, input: OrderInput) => boolean
  closePosition: (accountId: string, positionId: string) => void
  closeAll: (accountId: string) => void
  cancelOrder: (accountId: string, orderId: string) => void
  updateSettings: (patch: Partial<AppSettings>) => void
  toast: (kind: Toast['kind'], title: string, message?: string) => void
  dismissToast: (id: string) => void
  resetAll: () => void
  exportBackup: () => void
  importBackup: (text: string) => boolean
  getMetrics: (account: PaperAccount) => AccountMetrics
  price: (symbol: string) => number
  /* signal board */
  signals: SignalItem[]
  addSignal: (item: SignalItem) => void
  deleteSignal: (id: string) => void
  /* autopilot */
  automation: AutoSettings
  autoEvents: AutoEvent[]
  pending: AutoProposal[]
  autoBusy: boolean
  lastAutoRun: number
  updateAutomation: (patch: Partial<AutoSettings>) => void
  updateSignalRule: (patch: Partial<SignalAutoRule>) => void
  updateAgentRule: (patch: Partial<AgentAutoRule>) => void
  runAutomation: (manual?: boolean) => void
  approveProposal: (id: string) => void
  rejectProposal: (id: string) => void
  clearAutoEvents: () => void
  resetAutomation: () => void
  notify: (type: string, title: string, message: string, options?: { priority?: string; channels?: ('inapp' | 'push' | 'email')[]; persistent?: boolean; actionUrl?: string; actionLabel?: string }) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function seedAccounts(): PaperAccount[] {
  return [
    newAccount({
      name: 'Momentum · 10×',
      startingBalance: 10000,
      leverage: 10,
      marginMode: 'cross',
      feeBps: 4,
      slippageBps: 1.5,
      defaultSymbol: 'BTCUSDT',
      maxPositionPct: 300,
      riskPerTradePct: 0.5,
      dailyLossLimitPct: 5,
    }),
    newAccount({
      name: 'Swing · 3×',
      startingBalance: 25000,
      leverage: 3,
      marginMode: 'isolated',
      feeBps: 5,
      slippageBps: 2,
      defaultSymbol: 'ETHUSDT',
      maxPositionPct: 200,
      riskPerTradePct: 0.75,
      dailyLossLimitPct: 4,
    }),
    newAccount({
      name: 'Spot · 1×',
      startingBalance: 50000,
      leverage: 1,
      marginMode: 'isolated',
      feeBps: 10,
      slippageBps: 1,
      defaultSymbol: 'SOLUSDT',
      maxPositionPct: 100,
      riskPerTradePct: 1,
      dailyLossLimitPct: 3,
    }),
  ]
}

function hydrate(account: PaperAccount): PaperAccount {
  return {
    ...account,
    positions: account.positions ?? [],
    orders: account.orders ?? [],
    fills: account.fills ?? [],
    equityCurve: account.equityCurve ?? [{ t: account.createdAt ?? Date.now(), v: account.balance ?? 0 }],
    dayStartEquity: account.dayStartEquity ?? account.balance ?? 0,
    dayKey: account.dayKey ?? '',
  }
}

const SIGNALS_KEY = 'omnidesk.signals.v1'

function loadSignals(): SignalItem[] {
  try {
    const raw = localStorage.getItem(SIGNALS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SignalItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function applyProposal(
  proposal: AutoProposal,
  accounts: PaperAccount[],
  quotes: Record<string, Quote>,
): { accounts: PaperAccount[]; error?: string } {
  const account = accounts.find((a) => a.id === proposal.accountId)
  if (!account) return { accounts, error: 'target account no longer exists' }

  if (proposal.action === 'close') {
    if (!proposal.positionId) return { accounts, error: 'position is already flat' }
    const res = closePositionEngine(
      account,
      proposal.positionId,
      quotes,
      proposal.source === 'signal' ? 'auto-signal' : 'auto-agent',
    )
    if (res.error) return { accounts, error: res.error }
    return { accounts: accounts.map((a) => (a.id === account.id ? res.account : a)) }
  }

  const res = placeOrderEngine(
    account,
    {
      symbol: proposal.symbol,
      side: proposal.side,
      type: 'market',
      sizeMode: 'notional',
      size: proposal.notional,
      tp: proposal.tp,
      sl: proposal.sl,
      origin: proposal.source,
      note: proposal.source === 'signal' ? 'auto-signal' : 'auto-agent',
    },
    quotes,
  )
  if (res.error) return { accounts, error: res.error }
  return { accounts: accounts.map((a) => (a.id === account.id ? res.account : a)) }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initial = useRef(loadPersisted()).current
  const [accounts, setAccounts] = useState<PaperAccount[]>(() =>
    initial ? initial.accounts.map(hydrate) : seedAccounts(),
  )
  const [activeId, setActiveId] = useState<string>(() => initial?.activeId ?? '')
  const [settings, setSettings] = useState<AppSettings>(() => ({ ...DEFAULT_SETTINGS, ...(initial?.settings ?? {}) }))
  const [quotes, setQuotes] = useState<Record<string, Quote>>({})
  const [history, setHistory] = useState<Record<string, Candle[]>>({})
  const [live, setLive] = useState(false)
  const [lastTick, setLastTick] = useState(Date.now())
  const [toasts, setToasts] = useState<Toast[]>([])
  const [signals, setSignals] = useState<SignalItem[]>(loadSignals)
  const [automation, setAutomation] = useState<AutoSettings>(loadAutoSettings)
  const [autoEvents, setAutoEvents] = useState<AutoEvent[]>(loadAutoEvents)
  const [pending, setPending] = useState<AutoProposal[]>(loadPending)
  const [autoBusy, setAutoBusy] = useState(false)
  const [lastAutoRun, setLastAutoRun] = useState(0)

  useEffect(() => {
    if (!initial) {
      const first = seededFirst()
      setActiveId(first)
    } else if (!initial.activeId) {
      setActiveId(accounts[0]?.id ?? '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function seededFirst() {
    return accounts[0]?.id ?? ''
  }

  useEffect(() => {
    if (!activeId && accounts.length) setActiveId(accounts[0].id)
    if (activeId && !accounts.some((a) => a.id === activeId)) setActiveId(accounts[0]?.id ?? '')
  }, [accounts, activeId])

  // Persist (debounced).
  useEffect(() => {
    const t = setTimeout(() => savePersisted({ accounts, activeId, settings }), 350)
    return () => clearTimeout(t)
  }, [accounts, activeId, settings])

  // Initial + periodic quote load.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const q = await fetchQuotes(settings.source)
      if (!cancelled) {
        setQuotes(q)
        setLastTick(Date.now())
        setLive(Object.values(q).some((x) => x.source === 'live'))
      }
    }
    load()
    const id = setInterval(load, Math.max(2000, settings.refreshMs))
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [settings.source, settings.refreshMs])

  // Live websocket stream.
  useEffect(() => {
    if (settings.source === 'sim') return
    const cleanup = subscribeQuotes(
      (patch) => {
        setQuotes((prev) => ({ ...prev, ...patch }))
        setLastTick(Date.now())
      },
      (ok) => setLive(ok),
    )
    return cleanup
  }, [settings.source])

  // Keep the synthetic tape moving when there is no live stream.
  useEffect(() => {
    const id = setInterval(() => {
      setQuotes((prev) => {
        const hasLive = Object.values(prev).some((q) => q.source === 'live')
        if (hasLive) return prev
        const next = { ...prev }
        for (const s of SYMBOLS) {
          const current = next[s.symbol]
          if (!current || current.source === 'sim') next[s.symbol] = simTick(s.symbol)
        }
        return next
      })
      setLastTick(Date.now())
    }, 1500)
    return () => clearInterval(id)
  }, [])

  // Chart history.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const entries = await Promise.all(
        SYMBOLS.map(async (s) => [s.symbol, await fetchKlines(s.symbol, '1h', 120, settings.source)] as const),
      )
      if (!cancelled) setHistory(Object.fromEntries(entries))
    }
    load()
    const id = setInterval(load, 5 * 60_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [settings.source])

  // Advance all paper accounts on each tick.
  useEffect(() => {
    if (!Object.keys(quotes).length) return
    const now = Date.now()
    setAccounts((prev) => prev.map((a) => advanceAccount(a, quotes, now)))
  }, [quotes])

  const toast = useCallback((kind: Toast['kind'], title: string, message?: string) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((prev) => [...prev, { id, kind, title, message }].slice(-4))
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Persist the signal board and the autopilot configuration.
  useEffect(() => {
    try {
      localStorage.setItem(SIGNALS_KEY, JSON.stringify(signals))
    } catch {
      /* storage blocked */
    }
  }, [signals])
  useEffect(() => saveAutoSettings(automation), [automation])
  useEffect(() => saveAutoEvents(autoEvents), [autoEvents])
  useEffect(() => savePending(pending), [pending])

  // Latest snapshot for the autopilot timer, so the interval is not re-armed on every tick.
  const autoState = useRef({ accounts, quotes, history, signals, automation, activeId })
  autoState.current = { accounts, quotes, history, signals, automation, activeId }
  const autoBusyRef = useRef(false)
  const pendingRef = useRef(pending)
  pendingRef.current = pending
  const logGate = useRef<Record<string, number>>({})

  /**
   * One autopilot cycle: turn eligible signals and agent reads into paper
   * proposals, then fill them (auto mode) or park them for approval.
   */
  const runAutomation = useCallback(
    (manual = false) => {
      const snap = autoState.current
      const cfg = snap.automation
      if (!Object.keys(snap.quotes).length) {
        if (manual) toast('info', 'Waiting for the first price tick')
        return
      }
      if (cfg.killSwitch) {
        if (manual) toast('info', 'Autopilot is paused', 'Arm it before running a cycle.')
        return
      }
      if (!cfg.signal.enabled && !cfg.agent.enabled) {
        if (manual) toast('info', 'Both autopilots are switched off')
        return
      }
      if (autoBusyRef.current) return
      autoBusyRef.current = true
      setAutoBusy(true)

      try {
        const now = Date.now()
        let accountsNext = snap.accounts
        const events: AutoEvent[] = []
        const queued: AutoProposal[] = []
        const handled = new Set(cfg.handledSignals)
        const lastEntry = { ...cfg.lastEntry }
        const pendingOpen = new Set(
          pendingRef.current.filter((p) => p.action === 'open').map((p) => `${p.accountId}:${p.symbol}`),
        )
        let opened = 0
        let closed = 0
        let blocked = 0

        const record = (
          source: AutoProposal['source'],
          status: AutoStatus,
          symbol: string,
          account: string,
          detail: string,
          side?: 'long' | 'short',
          notional?: number,
        ) => {
          const key = `${source}:${status}:${symbol}:${detail}`
          const last = logGate.current[key] ?? 0
          if (status === 'blocked' && now - last < 120_000) return
          logGate.current[key] = now
          events.push({
            id: `evt_${now}_${events.length}_${Math.random().toString(36).slice(2, 5)}`,
            at: now,
            source,
            status,
            symbol,
            side,
            account,
            detail,
            notional,
          })
        }

        // --- Signal autopilot ------------------------------------------------
        if (cfg.signal.enabled) {
          const account = signalAccount(cfg.signal, accountsNext, snap.activeId)
          if (account) {
            const universe = cfg.signal.includeDemo ? [...snap.signals, ...DEMO_SIGNALS] : snap.signals
            for (const signal of universe) {
              if (signal.category !== 'trading_signal' || signal.meta.status !== 'open') continue
              if (handled.has(signal.id)) continue
              if (pendingRef.current.some((p) => p.origin === signal.id)) continue

              const candidate = signalCandidate(signal, cfg.signal, account, snap.quotes, now)
              const pair = candidate.symbol ?? signal.meta.pair ?? '—'

              if (!candidate.proposal) {
                if (candidate.terminal) {
                  handled.add(signal.id)
                  record('signal', 'blocked', pair, account.name, candidate.reason ?? 'not eligible')
                }
                continue
              }

              const proposal = candidate.proposal
              if (cfg.mode === 'review') {
                queued.push(proposal)
                handled.add(signal.id)
                record('signal', 'queued', proposal.symbol, account.name, proposal.reason, proposal.side, proposal.notional)
                continue
              }

              const result = applyProposal(proposal, accountsNext, snap.quotes)
              if (result.error) {
                blocked += 1
                record('signal', 'blocked', proposal.symbol, account.name, result.error, proposal.side, proposal.notional)
                continue
              }
              accountsNext = result.accounts
              opened += 1
              handled.add(signal.id)
              record('signal', 'filled', proposal.symbol, account.name, proposal.reason, proposal.side, proposal.notional)
            }
          }
        }

        // --- Agent autopilot ------------------------------------------------
        if (cfg.agent.enabled) {
          const account = agentAccount(cfg.agent, accountsNext, snap.activeId)
          if (account) {
            const reads = agentReads(cfg.agent, account, snap.quotes, snap.history, lastEntry, now)
            for (const read of reads) {
              const proposal = read.proposal
              if (!proposal) continue
              if (proposal.action === 'open' && pendingOpen.has(`${proposal.accountId}:${proposal.symbol}`)) continue
              if (
                proposal.action === 'close' &&
                pendingRef.current.some((p) => p.action === 'close' && p.positionId === proposal.positionId)
              ) {
                continue
              }

              if (proposal.action === 'open' && cfg.mode === 'review') {
                queued.push(proposal)
                pendingOpen.add(`${proposal.accountId}:${proposal.symbol}`)
                record('agent', 'queued', proposal.symbol, account.name, proposal.reason, proposal.side, proposal.notional)
                continue
              }

              const result = applyProposal(proposal, accountsNext, snap.quotes)
              if (result.error) {
                blocked += 1
                record('agent', 'blocked', proposal.symbol, account.name, result.error, proposal.side, proposal.notional)
                continue
              }
              accountsNext = result.accounts
              if (proposal.action === 'open') {
                opened += 1
                lastEntry[proposal.symbol] = now
              } else {
                closed += 1
              }
              record(
                'agent',
                proposal.action === 'open' ? 'filled' : 'closed',
                proposal.symbol,
                account.name,
                proposal.reason,
                proposal.side,
                proposal.notional,
              )
            }
          }
        }

        if (accountsNext !== snap.accounts) setAccounts(accountsNext)
        if (queued.length) {
          setPending((prev) => {
            const seen = new Set(prev.map((p) => p.id))
            return [...queued.filter((p) => !seen.has(p.id)), ...prev].slice(0, 40)
          })
        }
        setAutomation((prev) => ({
          ...prev,
          handledSignals: Array.from(handled).slice(-400),
          lastEntry,
          cycles: prev.cycles + 1,
          opened: prev.opened + opened,
          closed: prev.closed + closed,
          blocked: prev.blocked + blocked,
        }))
        if (events.length) setAutoEvents((prev) => [...events, ...prev].slice(0, 200))
        setLastAutoRun(now)

        if (opened + closed > 0) {
          toast(
            'success',
            'Autopilot executed',
            `${opened} opened · ${closed} closed · ${cfg.mode === 'review' ? 'review mode' : 'paper only'}`,
          )
        } else if (manual) {
          toast(
            'info',
            'Cycle complete',
            queued.length ? `${queued.length} proposal(s) waiting for approval.` : 'No eligible setup right now.',
          )
        }
      } finally {
        autoBusyRef.current = false
        setAutoBusy(false)
      }
    },
    [toast],
  )

  // Run the cycle on a timer while the autopilot is armed.
  useEffect(() => {
    if (automation.killSwitch) return
    if (!automation.signal.enabled && !automation.agent.enabled) return
    const ms = Math.max(4, automation.intervalSec) * 1000
    const first = setTimeout(() => runAutomation(false), 1500)
    const id = setInterval(() => runAutomation(false), ms)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [automation.killSwitch, automation.signal.enabled, automation.agent.enabled, automation.intervalSec, runAutomation])

  const addSignal = useCallback((item: SignalItem) => {
    setSignals((prev) => [item, ...prev].slice(0, 200))
  }, [])

  const deleteSignal = useCallback((id: string) => {
    setSignals((prev) => prev.filter((s) => s.id !== id))
  }, [])

  const updateAutomation = useCallback((patch: Partial<AutoSettings>) => {
    setAutomation((prev) => ({ ...prev, ...patch }))
  }, [])

  const updateSignalRule = useCallback((patch: Partial<SignalAutoRule>) => {
    setAutomation((prev) => ({ ...prev, signal: { ...prev.signal, ...patch } }))
  }, [])

  const updateAgentRule = useCallback((patch: Partial<AgentAutoRule>) => {
    setAutomation((prev) => ({ ...prev, agent: { ...prev.agent, ...patch } }))
  }, [])

  const approveProposal = useCallback(
    (id: string) => {
      const proposal = pending.find((p) => p.id === id)
      if (!proposal) return
      const result = applyProposal(proposal, accounts, quotes)
      if (result.error) {
        toast('error', 'Proposal rejected', result.error)
        return
      }
      setAccounts(result.accounts)
      setPending((prev) => prev.filter((p) => p.id !== id))
      const account = accounts.find((a) => a.id === proposal.accountId)
      const event: AutoEvent = {
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        at: Date.now(),
        source: proposal.source,
        status: proposal.action === 'open' ? 'filled' : 'closed',
        symbol: proposal.symbol,
        side: proposal.side,
        account: account?.name ?? 'Paper account',
        detail: proposal.reason,
        notional: proposal.notional,
      }
      setAutoEvents((prev) => [event, ...prev].slice(0, 200))
      setAutomation((prev) => ({ ...prev, opened: prev.opened + 1 }))
      toast('success', proposal.action === 'open' ? 'Paper order approved' : 'Paper close approved', `${proposal.symbol} · ${proposal.reason}`)
    },
    [pending, accounts, quotes, toast],
  )

  const rejectProposal = useCallback(
    (id: string) => {
      const proposal = pending.find((p) => p.id === id)
      setPending((prev) => prev.filter((p) => p.id !== id))
      if (proposal) {
        const event: AutoEvent = {
          id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          at: Date.now(),
          source: proposal.source,
          status: 'rejected',
          symbol: proposal.symbol,
          side: proposal.side,
          account: accounts.find((a) => a.id === proposal.accountId)?.name ?? 'Paper account',
          detail: proposal.reason,
        }
        setAutoEvents((prev) => [event, ...prev].slice(0, 200))
      }
      toast('info', 'Proposal dismissed')
    },
    [pending, accounts, toast],
  )

  const clearAutoEvents = useCallback(() => {
    setAutoEvents([])
    try {
      localStorage.removeItem(AUTO_EVENT_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const resetAutomation = useCallback(() => {
    setAutomation(defaultAutoSettings())
    setAutoEvents([])
    setPending([])
    try {
      localStorage.removeItem(AUTO_KEY)
      localStorage.removeItem(AUTO_EVENT_KEY)
      localStorage.removeItem(AUTO_PENDING_KEY)
    } catch {
      /* ignore */
    }
    toast('info', 'Autopilot reset', 'Paused with default rules and a clean log.')
  }, [toast])

  const price = useCallback(
    (symbol: string) => quotes[symbol]?.price ?? 0,
    [quotes],
  )

  const getMetrics = useCallback((account: PaperAccount) => metricsOf(account, quotes), [quotes])

  const createAccount = useCallback((input: AccountInput) => {
    const account = newAccount(input)
    setAccounts((prev) => [...prev, account])
    setActiveId(account.id)
    return account
  }, [])

  const updateAccount = useCallback((id: string, patch: Partial<PaperAccount>) => {
    setAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a
        const next = { ...a, ...patch }
        if (patch.leverage !== undefined) {
          next.positions = a.positions.map((p) => ({ ...p, leverage: patch.leverage as number }))
        }
        return next
      }),
    )
  }, [])

  const deleteAccount = useCallback((id: string) => {
    setAccounts((prev) => prev.filter((a) => a.id !== id))
  }, [])

  const resetAccount = useCallback((id: string) => {
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              balance: a.startingBalance,
              positions: [],
              orders: [],
              fills: [],
              dayStartEquity: a.startingBalance,
              dayKey: '',
              equityCurve: [{ t: Date.now(), v: a.startingBalance }],
            }
          : a,
      ),
    )
  }, [])

  const placeOrder = useCallback(
    (accountId: string, input: OrderInput) => {
      const account = accounts.find((a) => a.id === accountId)
      if (!account) {
        toast('error', 'Account not found')
        return false
      }
      const res = placeOrderEngine(account, input, quotes)
      if (res.error) {
        toast('error', 'Order rejected', res.error)
        return false
      }
      setAccounts((prev) => prev.map((a) => (a.id === accountId ? res.account : a)))
      toast('success', 'Paper order accepted', `${input.side.toUpperCase()} ${input.symbol}`)
      return true
    },
    [accounts, quotes, toast],
  )

  const closePosition = useCallback(
    (accountId: string, positionId: string) => {
      const account = accounts.find((a) => a.id === accountId)
      if (!account) return
      const p = account.positions.find((x) => x.id === positionId)
      const res = closePositionEngine(account, positionId, quotes)
      if (res.error) {
        toast('error', 'Close failed', res.error)
        return
      }
      setAccounts((prev) => prev.map((a) => (a.id === accountId ? res.account : a)))
      toast(
        'info',
        'Position closed',
        p
          ? `${p.symbol} closed · balance $${res.account.balance.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
          : undefined,
      )
    },
    [accounts, quotes, toast],
  )

  const closeAll = useCallback(
    (accountId: string) => {
      const account = accounts.find((a) => a.id === accountId)
      if (!account) return
      const next = closeAllEngine(account, quotes)
      setAccounts((prev) => prev.map((a) => (a.id === accountId ? next : a)))
      toast('info', 'All positions closed', `${next.positions.length} left open.`)
    },
    [accounts, quotes, toast],
  )

  const cancelOrder = useCallback((accountId: string, orderId: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, orders: a.orders.filter((o) => o.id !== orderId) } : a)),
    )
  }, [])

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetAll = useCallback(() => {
    clearPersisted()
    const seeded = seedAccounts()
    setAccounts(seeded)
    setActiveId(seeded[0].id)
    setSettings(DEFAULT_SETTINGS)
    setAutomation(defaultAutoSettings())
    setAutoEvents([])
    setPending([])
    toast('info', 'Workspace reset', 'Three fresh paper accounts created and the autopilot paused.')
  }, [toast])

  const exportBackup = useCallback(() => {
    downloadJson(`omnidesk-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      version: 2,
      exportedAt: new Date().toISOString(),
      accounts,
      settings,
      automation,
      signals,
    })
    toast('success', 'Backup exported')
  }, [accounts, settings, automation, signals, toast])

  const importBackup = useCallback(
    (text: string) => {
      try {
        const parsed = JSON.parse(text) as {
          accounts?: PaperAccount[]
          settings?: AppSettings
          automation?: AutoSettings
          signals?: SignalItem[]
        }
        if (!Array.isArray(parsed.accounts)) throw new Error('no accounts')
        setAccounts(parsed.accounts.map(hydrate))
        setActiveId(parsed.accounts[0]?.id ?? '')
        if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings })
        if (parsed.automation) setAutomation({ ...defaultAutoSettings(), ...parsed.automation })
        if (Array.isArray(parsed.signals)) setSignals(parsed.signals)
        toast('success', 'Backup imported', `${parsed.accounts.length} accounts restored.`)
        return true
      } catch {
        toast('error', 'Import failed', 'That file is not a valid OmniDesk backup.')
        return false
      }
    },
    [toast],
  )

  // Notification helper for autopilot and other features
  const notify = useCallback((
    type: string,
    title: string,
    message: string,
    options: { priority?: string; channels?: ('inapp' | 'push' | 'email')[]; persistent?: boolean; actionUrl?: string; actionLabel?: string } = {}
  ) => {
    const notification: Omit<Notification, 'id' | 'timestamp' | 'read' | 'archived'> = {
      type: type as Notification['type'],
      priority: (options.priority as Notification['priority']) || 'normal',
      title,
      message,
      persistent: options.persistent || false,
      channels: options.channels || ['inapp'],
      actionUrl: options.actionUrl,
      actionLabel: options.actionLabel,
    }
    addNotification(notification)
  }, [addNotification])

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeId) ?? accounts[0] ?? null,
    [accounts, activeId],
  )

  const value: AppContextValue = {
    accounts,
    activeAccount,
    activeId: activeAccount?.id ?? activeId,
    settings,
    quotes,
    history,
    live,
    lastTick,
    toasts,
    setActiveId,
    createAccount,
    updateAccount,
    deleteAccount,
    resetAccount,
    placeOrder,
    closePosition,
    closeAll,
    cancelOrder,
    updateSettings,
    toast,
    dismissToast,
    resetAll,
    exportBackup,
    importBackup,
    getMetrics,
    price,
    signals,
    addSignal,
    deleteSignal,
    automation,
    autoEvents,
    pending,
    autoBusy,
    lastAutoRun,
    updateAutomation,
    updateSignalRule,
    updateAgentRule,
    runAutomation,
    approveProposal,
    rejectProposal,
    clearAutoEvents,
    resetAutomation,
    notify,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

// re-export for convenience in pages
export type { OrderType, Side }
