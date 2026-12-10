import { useRef, useState } from 'react'
import {
  AlertTriangle,
  Database,
  Download,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import { useApp } from '../state/AppContext'
import type { DataSource } from '../types'

const SOURCES = [
  ['Signal board', 'trading/', 'Node 22 · SQLite · Baileys · Telegram · Tesseract'],
  ['MySure engine', 'Trading/ (Julia)', 'Strategy.jl · Backtest.jl · Bot.jl · Binance REST'],
  ['Pine library', 'scripts/trading/', '8 × Pine v6 indicators and strategies'],
  ['OmniPilot', 'BNB-OmniPilot/', 'Python · FastAPI · 9 agents · SIMULATION mode'],
  ['OpenScalp', 'OpenScalp/', 'C# .NET 8 · QUIK sockets · SignalR'],
]

export default function Settings() {
  const {
    settings,
    updateSettings,
    exportBackup,
    importBackup,
    resetAll,
    toast,
    accounts,
  } = useApp()
  const [resetOpen, setResetOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const onImport = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    importBackup(text)
    if (fileRef.current) fileRef.current.value = ''
  }

  const storageKb = (() => {
    try {
      return (new Blob([localStorage.getItem('omnidesk.v1') ?? '']).size / 1024).toFixed(1)
    } catch {
      return '—'
    }
  })()

  return (
    <>
      <PageHead
        eyebrow="Settings"
        title="Workspace, data and guardrails."
        description="Everything is local-first. Paper accounts, fills and pasted signals live in this browser. No exchange key is read by OmniDesk."
      />

      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Market data</span><h3>Feed preferences</h3></div>
            <RefreshCw size={17} className="panel-icon" />
          </div>

          <label className="field">
            <span>Data source</span>
            <div className="select-wrap">
              <select
                value={settings.source}
                onChange={(e) => updateSettings({ source: e.target.value as DataSource })}
              >
                <option value="auto">Auto — live public API, fall back to simulation</option>
                <option value="live">Live — Binance public API only</option>
                <option value="sim">Simulated — deterministic local tape</option>
              </select>
            </div>
          </label>

          <label className="field">
            <span>REST refresh interval (ms)</span>
            <input
              type="range"
              min={2000}
              max={30000}
              step={1000}
              value={settings.refreshMs}
              onChange={(e) => updateSettings({ refreshMs: Number(e.target.value) })}
            />
            <small className="field-hint">{settings.refreshMs.toLocaleString()} ms · WebSocket updates are throttled separately</small>
          </label>

          <div className="toggle-list">
            <label className="toggle-row">
              <div><strong>Confirm before paper orders</strong><span>Show a summary dialog before a fill.</span></div>
              <input
                type="checkbox"
                className="switch"
                checked={settings.confirmTrades}
                onChange={(e) => updateSettings({ confirmTrades: e.target.checked })}
              />
            </label>
            <label className="toggle-row">
              <div><strong>Show simulated data badges</strong><span>Label streams as live or simulated.</span></div>
              <input
                type="checkbox"
                className="switch"
                checked={settings.showSimulated}
                onChange={(e) => updateSettings({ showSimulated: e.target.checked })}
              />
            </label>
            <label className="toggle-row">
              <div><strong>Compact tables</strong><span>Denser rows on the desk and backtest ledger.</span></div>
              <input
                type="checkbox"
                className="switch"
                checked={settings.compact}
                onChange={(e) => updateSettings({ compact: e.target.checked })}
              />
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Defaults</span><h3>New accounts</h3></div>
            <Database size={17} className="panel-icon" />
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Starting balance (USDT)</span>
              <input
                value={settings.defaultBalance}
                onChange={(e) => updateSettings({ defaultBalance: Number(e.target.value) || 0 })}
                inputMode="decimal"
              />
            </label>
            <label className="field">
              <span>Default leverage</span>
              <input
                value={settings.defaultLeverage}
                onChange={(e) => updateSettings({ defaultLeverage: Math.max(1, Number(e.target.value) || 1) })}
                inputMode="numeric"
              />
            </label>
            <label className="field">
              <span>Default taker fee (bps)</span>
              <input
                value={settings.defaultFeeBps}
                onChange={(e) => updateSettings({ defaultFeeBps: Number(e.target.value) || 0 })}
                inputMode="decimal"
              />
            </label>
            <div className="form-note">
              <Info size={14} />
              <span>{accounts.length} accounts already exist. These defaults only affect new accounts.</span>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Data</span><h3>Backup & storage</h3></div>
            <HardDrive size={17} className="panel-icon" />
          </div>
          <div className="storage-row">
            <div><span>Local storage</span><strong>{storageKb} KB</strong></div>
            <div><span>Accounts</span><strong>{accounts.length}</strong></div>
            <div><span>Fills</span><strong>{accounts.reduce((n, a) => n + a.fills.length, 0)}</strong></div>
          </div>
          <div className="button-row">
            <button className="btn ghost" onClick={exportBackup}><Download size={14} /> Export backup</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}><Upload size={14} /> Import backup</button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => onImport(e.target.files?.[0])}
            />
          </div>
          <div className="button-row">
            <button
              className="btn ghost danger"
              onClick={() => {
                localStorage.removeItem('omnidesk.signals.v1')
                toast('info', 'Local signals cleared', 'The demo board is still available.')
              }}
            >
              <Trash2 size={14} /> Clear pasted signals
            </button>
            <button className="btn ghost danger" onClick={() => setResetOpen(true)}>
              <Trash2 size={14} /> Reset workspace
            </button>
          </div>
          <p className="panel-copy small">
            A backup contains every account, position, fill and preference. It does not contain any
            exchange key or the original project files.
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><span className="eyebrow">Security</span><h3>Source project keys</h3></div>
            <ShieldCheck size={17} className="panel-icon" />
          </div>
          <div className="callout warn">
            <AlertTriangle size={17} />
            <p>
              <code>BNB-OmniPilot/.env</code> currently contains real-looking mainnet Binance
              credentials even though the mode is SIMULATION. OmniDesk never reads that file, but
              rotate those keys if they are not needed and keep withdrawal permissions disabled.
            </p>
          </div>
          <div className="kv-list">
            <div><span>Exchange keys used by OmniDesk</span><strong>none</strong></div>
            <div><span>Telegram/WhatsApp sessions copied</span><strong>none</strong></div>
            <div><span>Order routing</span><strong>local simulator</strong></div>
            <div><span>Network requests</span><strong>public Binance market data</strong></div>
            <div><span>LLM provider (OmniPilot)</span><strong>Nemotron 3 Ultra (nvidia/nemotron-3-ultra)</strong></div>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div><span className="eyebrow">Provenance</span><h3>Where each surface came from</h3></div>
          <Badge tone="neutral">{SOURCES.length} sources</Badge>
        </div>
        <div className="table-wrap">
          <table className="data-table source-table">
            <thead><tr><th>Surface</th><th>Folder</th><th>Original stack</th></tr></thead>
            <tbody>
              {SOURCES.map(([name, folder, stack]) => (
                <tr key={name}>
                  <td><strong>{name}</strong></td>
                  <td><code>{folder}</code></td>
                  <td className="muted">{stack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel-foot">
          <span>OmniDesk is a read-only unification layer with a paper execution engine.</span>
          <span className="muted">v1.0 · built locally</span>
        </div>
      </section>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset the workspace?"
        subtitle="All paper accounts, fills and preferences in this browser will be replaced by three fresh demo accounts."
        width={460}
        footer={
          <>
            <button className="btn ghost" onClick={() => setResetOpen(false)}>Cancel</button>
            <button
              className="btn danger-btn"
              onClick={() => {
                resetAll()
                setResetOpen(false)
              }}
            >
              <Trash2 size={14} /> Reset everything
            </button>
          </>
        }
      >
        <p className="modal-copy">
          This does not touch the original project folders or any exchange account. Only the
          browser's OmniDesk state is cleared.
        </p>
      </Modal>
    </>
  )
}
