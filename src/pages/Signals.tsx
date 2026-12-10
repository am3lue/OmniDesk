import { useMemo, useState } from 'react'
import {
  Check,
  Clipboard,
  Filter,
  MessageCircle,
  Plus,
  Search,
  Send,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge, { sideTone, statusTone } from '../components/Badge'
import Modal from '../components/Modal'
import SymbolIcon from '../components/SymbolIcon'
import Sparkline from '../components/Sparkline'
import { useApp } from '../state/AppContext'
import type { SignalItem } from '../types'
import signalData from '../data/signals.json'
import { parseSignal, signalFromText, signalStats } from '../lib/signalParser'
import { signalCandidate } from '../lib/automation'
import { fmtDateTime, seeded, timeAgo } from '../lib/format'

const DEMO = signalData.items as unknown as SignalItem[]

type FilterKey = 'all' | 'trading' | 'open' | 'partial' | 'resolved' | 'other'

const FILTERS: { id: FilterKey; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'trading', label: 'Trading' },
  { id: 'open', label: 'Open' },
  { id: 'partial', label: 'Partial' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'other', label: 'Other' },
]

function chartSeries(id: string) {
  const rand = seeded(id.split('').reduce((a, c) => a + c.charCodeAt(0), 7))
  let p = 100
  return Array.from({ length: 26 }, () => {
    p += (rand() - 0.44) * 4
    return p
  })
}

export default function Signals() {
  const {
    toast,
    signals: local,
    addSignal,
    deleteSignal,
    quotes,
    activeAccount,
    automation,
    pending,
  } = useApp()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [query, setQuery] = useState('')
  const [source, setSource] = useState<'all' | 'telegram' | 'whatsapp' | 'manual'>('all')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const all = useMemo(() => [...local, ...DEMO], [local])
  const stats = useMemo(() => signalStats(all.filter((s) => s.category === 'trading_signal')), [all])

  const autoState = useMemo(() => {
    const map = new Map<string, 'ready' | 'queued' | 'taken' | 'waiting'>()
    if (!activeAccount) return map
    for (const s of all) {
      if (s.category !== 'trading_signal' || s.meta.status !== 'open') continue
      if (automation.handledSignals.includes(s.id)) {
        map.set(s.id, 'taken')
        continue
      }
      if (pending.some((p) => p.origin === s.id)) {
        map.set(s.id, 'queued')
        continue
      }
      const candidate = signalCandidate(s, automation.signal, activeAccount, quotes)
      map.set(s.id, candidate.proposal ? 'ready' : 'waiting')
    }
    return map
  }, [all, activeAccount, automation.handledSignals, automation.signal, pending, quotes])

  const filtered = useMemo(() => {
    let list = all
    if (filter === 'trading') list = list.filter((s) => s.category === 'trading_signal')
    if (filter === 'open') list = list.filter((s) => s.category === 'trading_signal' && s.meta.status === 'open')
    if (filter === 'partial') list = list.filter((s) => s.category === 'trading_signal' && s.meta.status === 'partial')
    if (filter === 'resolved')
      list = list.filter((s) => s.category === 'trading_signal' && ['closed', 'stopped'].includes(s.meta.status ?? ''))
    if (filter === 'other') list = list.filter((s) => s.category !== 'trading_signal')
    if (source !== 'all') list = list.filter((s) => s.source === source)
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter(
        (s) =>
          s.text.toLowerCase().includes(q) ||
          (s.meta.pair ?? '').toLowerCase().includes(q) ||
          s.chat.toLowerCase().includes(q),
      )
    }
    return list
  }, [all, filter, query, source])

  const parsedDraft = useMemo(() => (draft.trim() ? parseSignal(draft) : null), [draft])

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      setTimeout(() => setCopied(null), 1500)
      toast('success', 'Copied to clipboard')
    } catch {
      toast('error', 'Clipboard unavailable')
    }
  }

  const save = () => {
    if (!draft.trim()) return
    const item = signalFromText(draft)
    addSignal(item)
    setDraft('')
    setPasteOpen(false)
    toast('success', 'Signal added', `${item.meta.pair ?? 'Unparsed'} stored on the local board.`)
  }

  return (
    <>
      <PageHead
        eyebrow="Signal board"
        title="Everything the rooms are saying."
        description="A local copy of the WhatsApp/Telegram board. Signals are parsed into pair, entry, targets and stop, then classified. Paste a new message to run the same regex parser, or let the autopilot trade the eligible ones."
        actions={
          <>
            <button className="btn ghost" onClick={() => setSource(source === 'all' ? 'telegram' : 'all')}>
              <Filter size={15} /> {source === 'all' ? 'All sources' : source}
            </button>
            <button className="btn ghost" onClick={() => { window.location.hash = '#/automation' }}>
              <Zap size={15} /> Autopilot
            </button>
            <button className="btn primary" onClick={() => setPasteOpen(true)}>
              <Plus size={15} /> Paste signal
            </button>
          </>
        }
      />

      <section className="mini-stat-grid">
        <div className="mini-stat"><span>Signals</span><strong>{stats.total}</strong><small>parsed on the board</small></div>
        <div className="mini-stat"><span>Open</span><strong>{stats.open}</strong><small>{stats.partial} partial</small></div>
        <div className="mini-stat"><span>Hit rate</span><strong>{stats.hitRate.toFixed(0)}%</strong><small>{stats.hits} hits · {stats.stopped} stops</small></div>
        <div className="mini-stat"><span>Local additions</span><strong>{local.length}</strong><small>stored in this browser</small></div>
      </section>

      <div className="toolbar">
        <div className="segmented">
          {FILTERS.map((f) => (
            <button key={f.id} className={filter === f.id ? 'active' : ''} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="toolbar-right">
          <div className="select-wrap">
            <select value={source} onChange={(e) => setSource(e.target.value as typeof source)}>
              <option value="all">All sources</option>
              <option value="telegram">Telegram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <label className="search-box">
            <Search size={14} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pair, group or text" />
            {query && (
              <button className="icon-btn" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={12} />
              </button>
            )}
          </label>
        </div>
      </div>

      <section className="signal-grid">
        {filtered.map((s) => {
          const isTrade = s.category === 'trading_signal'
          const dir = s.meta.direction === 'short' ? 'short' : 'long'
          return (
            <article key={s.id} className="signal-card">
              <header className="signal-card-head">
                <div className="signal-source">
                  <span className={`source-icon ${s.source}`}>
                    {s.source === 'whatsapp' ? <MessageCircle size={14} /> : <Send size={14} />}
                  </span>
                  <div>
                    <strong>{s.chat}</strong>
                    <small>{s.sender} · {fmtDateTime(s.createdAt)}</small>
                  </div>
                </div>
                <div className="signal-card-actions">
                  <button className="icon-btn" onClick={() => copy(s.text, s.id)} aria-label="Copy signal">
                    {copied === s.id ? <Check size={14} /> : <Clipboard size={14} />}
                  </button>
                  {s.local && (
                    <button
                      className="icon-btn danger"
                      onClick={() => deleteSignal(s.id)}
                      aria-label="Delete local signal"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </header>

              <div className="signal-card-title">
                <div className="signal-pair">
                  <SymbolIcon symbol={(s.meta.pair ?? 'BTCUSDT').replace('/', '')} size={34} />
                  <div>
                    <strong>{s.meta.pair ?? 'Unclassified'}</strong>
                    <small>{isTrade ? `${s.meta.status ?? 'open'} setup` : s.category.replaceAll('_', ' ')}</small>
                  </div>
                </div>
                <div className="signal-badges">
                  {isTrade ? (
                    <>
                      <Badge tone={sideTone(dir)}>{s.meta.direction?.toUpperCase() ?? 'NEUTRAL'}</Badge>
                      <Badge tone={statusTone(s.meta.status ?? 'open')}>{s.meta.status ?? 'open'}</Badge>
                    </>
                  ) : (
                    <Badge tone={s.category === 'tech_news' ? 'blue' : s.category === 'action_required' ? 'amber' : 'violet'}>
                      {s.category.replaceAll('_', ' ')}
                    </Badge>
                  )}
                </div>
              </div>

              <p className={`signal-text${s.text.length > 220 ? ' long' : ''}`}>{s.text}</p>

              {isTrade && (
                <>
                  <div className="level-grid">
                    <div><span>Entry</span><strong>{s.meta.entry ?? '—'}</strong></div>
                    <div><span>Targets</span><strong>{s.meta.tp.length ? s.meta.tp.join(' · ') : '—'}</strong></div>
                    <div><span>Stop</span><strong className="down">{s.meta.sl ?? '—'}</strong></div>
                  </div>
                  <div className="confidence">
                    <span>Parser confidence</span>
                    <div className="confidence-track">
                      <i style={{ width: `${Math.round(s.meta.confidence * 100)}%` }} />
                    </div>
                    <strong>{Math.round(s.meta.confidence * 100)}%</strong>
                  </div>
                </>
              )}

              {s.media === 'chart' && (
                <div className="signal-chart">
                  <div className="signal-chart-head">
                    <span>Attached chart · OCR placeholder</span>
                    <TrendingUp size={13} />
                  </div>
                  <Sparkline data={chartSeries(s.id)} width={420} height={54} color="#6ea8fe" />
                </div>
              )}

              <footer className="signal-card-foot">
                <span className={`source-tag ${s.source}`}>
                  {s.source === 'whatsapp' ? 'WhatsApp' : s.source === 'telegram' ? 'Telegram' : s.source === 'manual' ? 'Manual' : 'Webhook'}
                </span>
                {isTrade && autoState.get(s.id) === 'ready' && (
                  <span className="auto-flag"><Zap size={10} /> autopilot ready</span>
                )}
                {isTrade && autoState.get(s.id) === 'queued' && (
                  <span className="auto-flag queued">awaiting approval</span>
                )}
                {isTrade && autoState.get(s.id) === 'taken' && (
                  <span className="auto-flag taken">actioned</span>
                )}
                <span className="muted">{timeAgo(s.createdAt)}</span>
              </footer>
            </article>
          )
        })}
      </section>

      {!filtered.length && (
        <div className="empty-state panel">
          <Search size={24} />
          <p>No signals match this filter.</p>
          <button className="btn ghost" onClick={() => { setFilter('all'); setQuery(''); setSource('all') }}>
            Reset filters
          </button>
        </div>
      )}

      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Paste a signal"
        subtitle="The local regex parser extracts pair, direction, entry, targets and stop."
        width={640}
        footer={
          <>
            <button className="btn ghost" onClick={() => setPasteOpen(false)}>Cancel</button>
            <button className="btn primary" disabled={!draft.trim()} onClick={save}>
              Add to board
            </button>
          </>
        }
      >
        <label className="field">
          <span>Raw WhatsApp / Telegram message</span>
          <textarea
            rows={7}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={'BTCUSDT LONG\nEntry: 92,450\nTP1: 93,600\nSL: 91,400'}
          />
        </label>

        {parsedDraft && (
          <div className="parse-preview">
            <div className="parse-preview-head">
              <span>Parsed preview</span>
              <Badge tone={parsedDraft.paired ? 'green' : 'amber'}>
                {parsedDraft.paired ? 'Structured signal' : 'Loose text'}
              </Badge>
            </div>
            <div className="parse-grid">
              <div><span>Pair</span><strong>{parsedDraft.meta.pair ?? '—'}</strong></div>
              <div><span>Side</span><strong>{parsedDraft.meta.direction ?? '—'}</strong></div>
              <div><span>Entry</span><strong>{parsedDraft.meta.entry ?? '—'}</strong></div>
              <div><span>Stop</span><strong>{parsedDraft.meta.sl ?? '—'}</strong></div>
              <div className="wide"><span>Targets</span><strong>{parsedDraft.meta.tp.join(' · ') || '—'}</strong></div>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
