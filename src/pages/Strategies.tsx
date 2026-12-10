import { useEffect, useMemo, useState } from 'react'
import { Check, Clipboard, Code2, Download, FileCode2, Search, Terminal } from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import { useApp } from '../state/AppContext'
import type { StrategyInfo } from '../types'
import strategiesData from '../data/strategies.json'

const strategies = strategiesData as unknown as StrategyInfo[]

// Loaded on demand so the ~150 kB of Pine source stays out of the first bundle.
const pineLoaders = import.meta.glob('../data/pine/*.txt', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export default function Strategies() {
  const { toast } = useApp()
  const [selected, setSelected] = useState(strategies[1]?.slug ?? strategies[0]?.slug)
  const [kind, setKind] = useState<'all' | 'indicator' | 'strategy'>('all')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const [code, setCode] = useState('')
  const [codeLoading, setCodeLoading] = useState(true)

  const filtered = useMemo(() => {
    let list = strategies
    if (kind === 'indicator') list = list.filter((s) => s.kind === 'Indicator')
    if (kind === 'strategy') list = list.filter((s) => s.kind === 'Strategy')
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q)),
      )
    }
    return list
  }, [kind, query])

  const active = strategies.find((s) => s.slug === selected) ?? filtered[0] ?? strategies[0]
  const lines = code.split('\n')
  const totalLines = strategies.reduce((n, s) => n + s.lines, 0)

  useEffect(() => {
    if (!active?.file) {
      setCode('')
      setCodeLoading(false)
      return
    }
    const key = Object.keys(pineLoaders).find((k) => k.endsWith(`/${active.file}`))
    if (!key) {
      setCode('')
      setCodeLoading(false)
      return
    }
    let cancelled = false
    setCodeLoading(true)
    pineLoaders[key]().then((text) => {
      if (cancelled) return
      setCode(text)
      setCodeLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [active?.file])

  const copy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
      toast('success', 'Pine source copied')
    } catch {
      toast('error', 'Clipboard unavailable')
    }
  }

  return (
    <>
      <PageHead
        eyebrow="Strategy library"
        title="The Pine source, in one place."
        description="All eight scripts from scripts/trading. BlueAlgo and PhenLabs are third-party reference indicators; MySure SMC is the strategy that was ported to the Julia engine."
        actions={
          <button
            className="btn ghost"
            onClick={() => active && code && download(active.file, code)}
            disabled={!active || !code || codeLoading}
          >
            <Download size={15} /> Download .pine
          </button>
        }
      />

      <section className="mini-stat-grid">
        <div className="mini-stat"><span>Scripts</span><strong>{strategies.length}</strong><small>Pine v6</small></div>
        <div className="mini-stat"><span>Indicators</span><strong>{strategies.filter((s) => s.kind === 'Indicator').length}</strong><small>overlays & signals</small></div>
        <div className="mini-stat"><span>Strategies</span><strong>{strategies.filter((s) => s.kind === 'Strategy').length}</strong><small>strategy tester ready</small></div>
        <div className="mini-stat"><span>Total lines</span><strong>{totalLines.toLocaleString()}</strong><small>copied from the source folder</small></div>
      </section>

      <div className="toolbar">
        <div className="segmented">
          <button className={kind === 'all' ? 'active' : ''} onClick={() => setKind('all')}>All</button>
          <button className={kind === 'indicator' ? 'active' : ''} onClick={() => setKind('indicator')}>Indicators</button>
          <button className={kind === 'strategy' ? 'active' : ''} onClick={() => setKind('strategy')}>Strategies</button>
        </div>
        <label className="search-box">
          <Search size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, tag or concept" />
        </label>
      </div>

      <section className="strategy-layout">
        <div className="strategy-list">
          {filtered.map((s) => (
            <button
              key={s.slug}
              className={`strategy-card${active?.slug === s.slug ? ' active' : ''}`}
              onClick={() => setSelected(s.slug)}
            >
              <div className="strategy-card-top">
                <span className={`strategy-icon ${s.kind.toLowerCase()}`}>
                  {s.kind === 'Strategy' ? <Terminal size={16} /> : <Code2 size={16} />}
                </span>
                <div>
                  <strong>{s.name}</strong>
                  <small>{s.origin}</small>
                </div>
                <Badge tone={s.kind === 'Strategy' ? 'accent' : 'neutral'}>{s.kind}</Badge>
              </div>
              <p>{s.summary}</p>
              <div className="tag-row">
                {s.tags.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
              <div className="strategy-card-foot">
                <span>{s.lines} lines</span>
                <span>{s.file}</span>
              </div>
            </button>
          ))}
          {!filtered.length && <div className="empty-state panel"><p>No scripts match.</p></div>}
        </div>

        <div className="code-panel panel">
          <div className="code-head">
            <div>
              <span className="eyebrow">{active?.kind} · Pine v6</span>
              <h3>{active?.name}</h3>
            </div>
            <div className="code-actions">
              <button className="btn ghost small" onClick={copy} disabled={!code || codeLoading}>
                {copied ? <Check size={13} /> : <Clipboard size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          <p className="code-summary">{active?.summary}</p>
          <div className="code-meta">
            <span><FileCode2 size={12} /> {active?.file}</span>
            <span>{active?.lines ?? lines.length} lines</span>
            <span>{active?.origin}</span>
          </div>
          <div className="code-scroll">
            {codeLoading ? (
              <div className="code-loading">Loading Pine source…</div>
            ) : (
              <pre className="code-block">
                {lines.map((line, i) => (
                  <span key={i} className={`code-line${line.trim().startsWith('//') ? ' comment' : ''}`}>
                    <i>{i + 1}</i>
                    <b>{line || ' '}</b>
                  </span>
                ))}
              </pre>
            )}
          </div>
          <div className="panel-foot">
            <span>Read-only source from <code>scripts/trading/</code></span>
            <span className="muted">No code is executed in the browser</span>
          </div>
        </div>
      </section>
    </>
  )
}
