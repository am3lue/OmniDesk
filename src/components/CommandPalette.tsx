import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Brain,
  Code2,
  Command,
  FileCode2,
  FlaskConical,
  LayoutDashboard,
  Radio,
  Search,
  Settings2,
  Wallet,
  X,
  Zap,
  CornerDownLeft,
} from 'lucide-react'
import type { Route } from './Shell'

const ITEMS: Array<{ id: Route; label: string; hint: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: 'overview', label: 'Overview', hint: 'Command overview', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'desk', label: 'Paper desk', hint: 'Accounts and simulated execution', icon: Wallet, group: 'Trade' },
  { id: 'signals', label: 'Signal board', hint: 'WhatsApp and Telegram ingestion', icon: Radio, group: 'Trade' },
  { id: 'market', label: 'Market depth', hint: 'Order book, tape and price action', icon: BarChart3, group: 'Trade' },
  { id: 'scanner', label: 'Market scanner', hint: 'Real-time SMC setup analysis', icon: Search, group: 'Research' },
  { id: 'strategies', label: 'Strategy library', hint: 'Pine source, copy and download', icon: FileCode2, group: 'Research' },
  { id: 'strategy-builder', label: 'Strategy builder', hint: 'Visual block-based design', icon: Code2, group: 'Research' },
  { id: 'backtest', label: 'Backtests', hint: 'MySure engine results', icon: FlaskConical, group: 'Research' },
  { id: 'backtest-lab', label: 'Backtest lab', hint: 'Walk-forward and Monte Carlo', icon: Brain, group: 'Research' },
  { id: 'automation', label: 'Autopilot', hint: 'Signals and agents execute paper orders', icon: Zap, group: 'Automation' },
  { id: 'agents', label: 'AI agents', hint: 'OmniPilot console and pipeline', icon: Bot, group: 'Automation' },
  { id: 'notifications', label: 'Notifications', hint: 'Signals, alerts and system events', icon: Bell, group: 'System' },
  { id: 'settings', label: 'Settings', hint: 'Data source and workspace', icon: Settings2, group: 'System' },
]

export default function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean
  onClose: () => void
  onNavigate: (route: Route) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return ITEMS
    return ITEMS.filter((item) =>
      `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(q),
    )
  }, [query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(t)
  }, [open])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActive((i) => Math.min(results.length - 1, i + 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((i) => Math.max(0, i - 1))
      } else if (e.key === 'Enter' && results[active]) {
        e.preventDefault()
        onNavigate(results[active].id)
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, results, active, onNavigate, onClose])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  return (
    <div className="palette-backdrop" onMouseDown={onClose} role="presentation">
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="palette-input">
          <Command size={16} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or search the workspace…"
            aria-label="Search commands"
          />
          <button className="icon-btn tiny" onClick={onClose} aria-label="Close command palette">
            <X size={14} />
          </button>
        </div>
        <div className="palette-list" ref={listRef}>
          {results.length === 0 && <div className="palette-empty">No matching page.</div>}
          {results.map((item, i) => {
            const Icon = item.icon
            const showGroup = i === 0 || results[i - 1].group !== item.group
            return (
              <div key={item.id}>
                {showGroup && <div className="palette-group">{item.group}</div>}
                <button
                  data-index={i}
                  className={`palette-item${i === active ? ' active' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => {
                    onNavigate(item.id)
                    onClose()
                  }}
                >
                  <span className="palette-icon">
                    <Icon size={16} />
                  </span>
                  <span className="palette-copy">
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                  {i === active && <CornerDownLeft size={13} className="palette-enter" />}
                </button>
              </div>
            )
          })}
        </div>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}
