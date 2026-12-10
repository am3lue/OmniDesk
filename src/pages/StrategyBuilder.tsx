import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BadgePercent,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  FileCode2,
  FolderOpen,
  GitBranch,
  LineChart,
  LogIn,
  LogOut,
  Plus,
  Play,
  Pause,
  Percent,
  RotateCcw,
  Save,
  Scale,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Square,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
  Zap,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import { useApp } from '../state/AppContext'
import {
  BLOCK_LIBRARY,
  type StrategyBlock,
  type StrategyGraph,
  type BlockConnection,
  getBlocksByCategory,
  validateGraph,
  graphToTypescript,
  EXAMPLE_STRATEGIES
} from '../lib/strategyBuilder'
import { fmtDateTime } from '../lib/format'
import { uid } from '../lib/format'

const STRATEGIES_KEY = 'omnidesk.strategies.v1'

interface BlockInstance {
  id: string
  blockId: string
  x: number
  y: number
  params: Record<string, any>
}

interface ConnectionInstance {
  id: string
  fromBlockId: string
  fromPortId: string
  toBlockId: string
  toPortId: string
}

const migrateConnections = (conns: any[]): ConnectionInstance[] => {
  return conns.map(c => ({
    id: c.id || uid('conn'),
    fromBlockId: c.fromBlockId,
    fromPortId: c.fromPortId,
    toBlockId: c.toBlockId,
    toPortId: c.toPortId
  }))
}

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  TrendingUp,
  TrendingDown,
  GitBranch,
  RotateCcw,
  Zap,
  ArrowRight,
  BadgePercent: BadgePercent,
  Scale,
  Target,
  LineChart,
  Activity,
  Pause,
  Percent,
  Square,
  X,
  Shield,
  ShieldCheck,
  LogIn,
  LogOut,
  Database,
  Wallet
}

function getIconComponent(name: string) {
  return ICON_MAP[name] || Square
}

export default function StrategyBuilder() {
  const { toast, activeAccount } = useApp()
  const [blocks, setBlocks] = useState<BlockInstance[]>(() => {
    try {
      const raw = localStorage.getItem(STRATEGIES_KEY)
      if (raw) return JSON.parse(raw)
    } catch { }
    return []
  })
  const [connections, setConnections] = useState<ConnectionInstance[]>(() => {
    try {
      const raw = localStorage.getItem('omnidesk.strategy.connections.v1')
      if (raw) return migrateConnections(JSON.parse(raw))
    } catch { }
    return []
  })
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  const [connecting, setConnecting] = useState<{ fromBlockId: string; fromPortId: string; fromX: number; fromY: number; toX: number; toY: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 400, y: 200 })
  const [savedStrategies, setSavedStrategies] = useState<Array<{ id: string; name: string; graph: StrategyGraph; createdAt: number }>>(() => {
    try {
      const raw = localStorage.getItem('omnidesk.savedstrategies.v1')
      if (raw) return JSON.parse(raw)
    } catch { }
    return []
  })
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [codeModalOpen, setCodeModalOpen] = useState(false)
  const [generatedCode, setGeneratedCode] = useState('')
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({})
  const [savedModalOpen, setSavedModalOpen] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    localStorage.setItem(STRATEGIES_KEY, JSON.stringify(blocks))
    localStorage.setItem('omnidesk.strategy.connections.v1', JSON.stringify(connections))
  }, [blocks, connections])

  const categories = useMemo(() => getBlocksByCategory(), [])
  const filteredBlocks = useMemo(() => {
    if (!searchQuery) return BLOCK_LIBRARY
    const q = searchQuery.toLowerCase()
    return BLOCK_LIBRARY.filter(b => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q) || b.description.toLowerCase().includes(q))
  }, [searchQuery])

  const addBlock = (block: StrategyBlock, x: number, y: number) => {
    const instance: BlockInstance = {
      id: uid('blk'),
      blockId: block.id,
      x,
      y,
      params: { ...block.params }
    }
    setBlocks(prev => [...prev, instance])
    setSelectedBlockId(instance.id)
  }

  const removeBlock = (id: string) => {
    setBlocks(prev => prev.filter(b => b.id !== id))
    setConnections(prev => prev.filter(c => c.fromBlockId !== id && c.toBlockId !== id))
    if (selectedBlockId === id) setSelectedBlockId(null)
  }

  const updateBlockParams = (id: string, params: Record<string, any>) => {
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, params: { ...b.params, ...params } } : b))
  }

  const startConnection = (fromBlockId: string, fromPortId: string, e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    setConnecting({
      fromBlockId,
      fromPortId,
      fromX: e.clientX - rect.left,
      fromY: e.clientY - rect.top,
      toX: e.clientX - rect.left,
      toY: e.clientY - rect.top
    })
  }

  const endConnection = (toBlockId: string, toPortId: string) => {
    if (!connecting) return
    if (connecting.fromBlockId === toBlockId) {
      setConnecting(null)
      return
    }
    const fromBlock = blocks.find(b => b.id === connecting.fromBlockId)?.blockId
    const toBlock = blocks.find(b => b.id === toBlockId)?.blockId
    const fromBlockDef = BLOCK_LIBRARY.find(b => b.id === fromBlock)
    const toBlockDef = BLOCK_LIBRARY.find(b => b.id === toBlock)
    const fromPort = fromBlockDef?.outputs.find(p => p.id === connecting.fromPortId)
    const toPort = toBlockDef?.inputs.find(p => p.id === toPortId)
    if (!fromPort || !toPort) {
      setConnecting(null)
      return
    }
    if (fromPort.type !== toPort.type && fromPort.type !== 'any' && toPort.type !== 'any') {
      toast('error', 'Type mismatch', `Cannot connect ${fromPort.type} to ${toPort.type}`)
      setConnecting(null)
      return
    }
    const exists = connections.some(c =>
      c.fromBlockId === connecting.fromBlockId &&
      c.fromPortId === connecting.fromPortId &&
      c.toBlockId === toBlockId &&
      c.toPortId === toPortId
    )
    if (exists) {
      setConnecting(null)
      return
    }
    setConnections(prev => [...prev, {
      id: uid('conn'),
      fromBlockId: connecting.fromBlockId,
      fromPortId: connecting.fromPortId,
      toBlockId,
      toPortId
    }])
    setConnecting(null)
  }

  const removeConnection = (id: string) => {
    setConnections(prev => prev.filter(c => c.id !== id))
  }

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (connecting) setConnecting(null)
    setSelectedBlockId(null)
  }

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (connecting) {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (rect) {
        setConnecting(prev => prev ? { ...prev, toX: e.clientX - rect.left, toY: e.clientY - rect.top } : null)
      }
    }
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      setZoom(prev => Math.max(0.5, Math.min(2, prev - e.deltaY * 0.001)))
    } else {
      setPan(prev => ({ x: prev.x - e.deltaX, y: prev.y - e.deltaY }))
    }
  }

  const validate = useCallback(() => {
    const graph = buildGraph()
    const { valid, errors } = validateGraph(graph)
    if (valid) {
      toast('success', 'Strategy valid', 'All connections and types check out')
    } else {
      toast('error', 'Validation failed', errors.join('; '))
    }
  }, [blocks, connections, toast])

  const buildGraph = (): StrategyGraph => {
    return {
      blocks: blocks.reduce((acc, b) => {
        const def = BLOCK_LIBRARY.find(bd => bd.id === b.blockId)!
        acc[b.id] = { block: def, params: b.params }
        return acc
      }, {} as Record<string, { block: StrategyBlock; params: Record<string, any> }>),
      connections,
      metadata: {
        name: 'Untitled Strategy',
        description: 'Built with visual strategy builder',
        timeframe: '15m',
        symbols: ['BTCUSDT', 'ETHUSDT'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    }
  }

  const generateCode = () => {
    const code = graphToTypescript(buildGraph())
    setGeneratedCode(code)
    setCodeModalOpen(true)
  }

  const saveStrategy = () => {
    const name = prompt('Strategy name:', 'My Strategy')
    if (!name) return
    const graph = buildGraph()
    graph.metadata.name = name
    const entry = { id: uid('strat'), name, graph, createdAt: Date.now() }
    setSavedStrategies(prev => [entry, ...prev.slice(0, 49)])
    localStorage.setItem('omnidesk.savedstrategies.v1', JSON.stringify([entry, ...savedStrategies.slice(0, 49)]))
    toast('success', 'Strategy saved', name)
  }

  const loadStrategy = (strat: typeof savedStrategies[0]) => {
    if (!confirm(`Load "${strat.name}"? Current work will be lost.`)) return
    setBlocks(Object.entries(strat.graph.blocks).map(([id, { block, params }]) => ({
      id,
      blockId: block.id,
      x: 100 + Math.random() * 400,
      y: 100 + Math.random() * 300,
      params
    })))
    setConnections(strat.graph.connections.map(c => ({
      id: uid('conn'),
      fromBlockId: c.fromBlockId,
      fromPortId: c.fromPortId,
      toBlockId: c.toBlockId,
      toPortId: c.toPortId
    })))
    toast('success', 'Strategy loaded', strat.name)
  }

  const loadExample = (name: keyof typeof EXAMPLE_STRATEGIES) => {
    if (!confirm(`Load example "${name}"? Current work will be lost.`)) return
    const example = EXAMPLE_STRATEGIES[name]
    const newBlocks: BlockInstance[] = []
    const idMap: Record<string, string> = {}
    Object.entries(example.blocks).forEach(([oldId, { block, params }]) => {
      const newId = uid('blk')
      idMap[oldId] = newId
      newBlocks.push({ id: newId, blockId: block.id, x: 200 + Math.random() * 500, y: 150 + Math.random() * 400, params })
    })
    setBlocks(newBlocks)
    setConnections(example.connections.map(c => ({
      id: uid('conn'),
      fromBlockId: idMap[c.fromBlockId],
      fromPortId: c.fromPortId,
      toBlockId: idMap[c.toBlockId],
      toPortId: c.toPortId
    })))
    toast('success', 'Example loaded', name)
  }

  const selectedBlock = blocks.find(b => b.id === selectedBlockId)
  const selectedBlockDef = selectedBlock ? BLOCK_LIBRARY.find(b => b.id === selectedBlock.blockId) : null

  const getPortPosition = (blockId: string, portId: string, isOutput: boolean) => {
    const block = blocks.find(b => b.id === blockId)
    if (!block) return { x: 0, y: 0 }
    const def = BLOCK_LIBRARY.find(b => b.id === block.blockId)
    if (!def) return { x: 0, y: 0 }
    const ports = isOutput ? def.outputs : def.inputs
    const idx = ports.findIndex(p => p.id === portId)
    const total = ports.length
    const blockHeight = 40 + total * 28
    const startY = block.y + 40 + (blockHeight - total * 28) / 2
    const portY = startY + idx * 28 + 14
    const portX = isOutput ? block.x + 220 : block.x
    return { x: portX * zoom + pan.x, y: portY * zoom + pan.y }
  }

  return (
    <>
      <PageHead
        eyebrow="Strategy Lab"
        title="Build. Test. Deploy."
        description="Visual block-based strategy construction. Drag SMC concepts (FVG, IFVG, CHoCH, OTE), technical indicators, logic gates, and risk management onto the canvas. Connect them to define your exact entry, sizing, and exit rules."
        actions={
          <>
            <button className="btn ghost" onClick={validate}><ShieldCheck size={15} /> Validate</button>
            <button className="btn ghost" onClick={generateCode}><Code2 size={15} /> View Code</button>
            <button className="btn ghost" onClick={() => setSavedModalOpen(true)}><FolderOpen size={15} /> Saved</button>
            <button className="btn primary" onClick={saveStrategy}><Save size={15} /> Save Strategy</button>
          </>
        }
      />

      <div className="strategy-builder">
        <aside className="builder-sidebar" style={{ display: sidebarOpen ? 'flex' : 'none' }}>
          <div className="sidebar-header">
            <h3>Block Library</h3>
            <button className="icon-btn" onClick={() => setSidebarOpen(false)}><X size={16} /></button>
          </div>
          <div className="search-box">
            <Search size={14} />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search blocks..." />
          </div>
          <div className="categories-list">
            {Object.entries(categories).map(([category, catBlocks]: [string, StrategyBlock[]]) => {
              const isOpen = openCategories[category] ?? true
              return (
                <div key={category} className="category-section">
                  <button className="category-header" onClick={() => setOpenCategories(prev => ({ ...prev, [category]: !(prev[category] ?? true) }))}>
                    <span>{category} ({catBlocks.length})</span>
                    <ChevronDown size={12} className={isOpen ? 'rotated' : ''} />
                  </button>
                  {isOpen && (
                    <div className="category-content">
                      {catBlocks
                        .filter((b: StrategyBlock) => filteredBlocks.includes(b))
                        .map(block => {
                          const IconComponent = getIconComponent(block.icon)
                          return (
                            <div
                              key={block.id}
                              className="library-block"
                              draggable
                              onDragStart={e => {
                                e.dataTransfer.setData('block-id', block.id)
                                e.dataTransfer.effectAllowed = 'copy'
                              }}
                            >
                              <span className="block-icon" style={{ background: block.color }}>
                                <IconComponent size={14} color="#080a0c" />
                              </span>
                              <div>
                                <strong>{block.name}</strong>
                                <small>{block.description}</small>
                              </div>
                            </div>
                          )
                        })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="sidebar-footer">
            <button className="btn ghost wide" onClick={() => loadExample('fvg_trend_follow')}>
              <Zap size={14} /> Load FVG Trend Follow Example
            </button>
          </div>
        </aside>

        <div className="builder-main" onClick={handleCanvasClick} onWheel={handleWheel}>
          <div className="canvas-toolbar">
            <div className="zoom-controls">
              <button className="icon-btn" onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}><ZoomOut size={16} /></button>
              <span>{Math.round(zoom * 100)}%</span>
              <button className="icon-btn" onClick={() => setZoom(Math.min(2, zoom + 0.1))}><ZoomIn size={16} /></button>
              <button className="icon-btn" onClick={() => { setZoom(1); setPan({ x: 400, y: 200 }) }}><RotateCcw size={16} /></button>
            </div>
            <div className="canvas-stats">
              <span>{blocks.length} blocks</span>
              <span>{connections.length} connections</span>
              {selectedBlock && <span>Selected: {selectedBlockDef?.name}</span>}
            </div>
          </div>

          <div
            ref={canvasRef}
            className="canvas"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0' }}
            onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
            onDrop={e => {
              e.preventDefault()
              const blockId = e.dataTransfer.getData('block-id')
              const def = BLOCK_LIBRARY.find(b => b.id === blockId)
              if (def) {
                const rect = canvasRef.current?.getBoundingClientRect()
                if (rect) {
                  const x = (e.clientX - rect.left - pan.x) / zoom
                  const y = (e.clientY - rect.top - pan.y) / zoom
                  addBlock(def, x, y)
                }
              }
            }}
            onMouseMove={handleCanvasMouseMove}
          >
            {/* Connection lines */}
            <svg className="connections-layer" style={{ pointerEvents: 'none' }}>
              {connections.map(conn => {
                const fromPos = getPortPosition(conn.fromBlockId, conn.fromPortId, true)
                const toPos = getPortPosition(conn.toBlockId, conn.toPortId, false)
                const midX = (fromPos.x + toPos.x) / 2
                return (
                  <path
                    key={conn.id}
                    d={`M ${fromPos.x} ${fromPos.y} C ${midX} ${fromPos.y}, ${midX} ${toPos.y}, ${toPos.x} ${toPos.y}`}
                    stroke="#c8ff5e"
                    strokeWidth={2}
                    fill="none"
                    markerEnd="url(#arrowhead)"
                  />
                )
              })}
              {connecting && (
                <path
                  d={`M ${connecting.fromX} ${connecting.fromY} C ${(connecting.fromX + connecting.toX) / 2} ${connecting.fromY}, ${(connecting.fromX + connecting.toX) / 2} ${connecting.toY}, ${connecting.toX} ${connecting.toY}`}
                  stroke="#c8ff5e"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fill="none"
                  markerEnd="url(#arrowhead)"
                />
              )}
              <defs>
                <marker id="arrowhead" markerWidth={10} markerHeight={7} refX={9} refY={3.5} orient="auto">
                  <path d="M0,0 L10,3.5 L0,7 Z" fill="#c8ff5e" />
                </marker>
              </defs>
            </svg>

            {/* Blocks */}
            {blocks.map(block => {
              const def = BLOCK_LIBRARY.find(b => b.id === block.blockId)!
              const isSelected = selectedBlockId === block.id
              return (
                <div
                  key={block.id}
                  className={`canvas-block ${isSelected ? 'selected' : ''}`}
                  style={{ left: block.x, top: block.y }}
                  onClick={e => { e.stopPropagation(); setSelectedBlockId(block.id) }}
                >
                  <div className="block-header" style={{ background: def.color }}>
                    <span className="block-category">{def.category}</span>
                    <strong>{def.name}</strong>
                    <button className="icon-btn small" onClick={e => { e.stopPropagation(); removeBlock(block.id) }}><Trash2 size={12} /></button>
                  </div>
                  <div className="block-ports">
                    {def.inputs.map(port => (
                      <div key={port.id} className={`port input ${port.type}`}>
                        <span className="port-connector" onClick={e => { e.stopPropagation(); startConnection(block.id, port.id, e as any) }} />
                        <span className="port-name">{port.name}</span>
                        <span className="port-type">{port.type}</span>
                      </div>
                    ))}
                    {def.outputs.map(port => (
                      <div key={port.id} className={`port output ${port.type}`}>
                        <span className="port-name">{port.name}</span>
                        <span className="port-type">{port.type}</span>
                        <span className="port-connector" onClick={e => { e.stopPropagation(); startConnection(block.id, port.id, e as any) }} />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}

            {/* Connection preview from selected output */}
            {connecting && (
              <div className="connection-preview" style={{ pointerEvents: 'none' }} />
            )}
          </div>
        </div>

        <aside className="builder-props" style={{ display: selectedBlock ? 'flex' : 'none' }}>
          <div className="props-header">
            <h3>{selectedBlockDef?.name} Properties</h3>
            <button className="icon-btn" onClick={() => setSelectedBlockId(null)}><X size={16} /></button>
          </div>
          {selectedBlockDef && selectedBlock && (
            <div className="props-content">
              <div className="props-section">
                <h4>Inputs</h4>
                {selectedBlockDef.inputs.map(port => {
                  const conn = connections.find((c: ConnectionInstance) => c.toBlockId === selectedBlock.id && c.toPortId === port.id)
                  return (
                    <div key={port.id} className="prop-row">
                      <span className="prop-label">{port.name} <small>({port.type})</small></span>
                      <span className="prop-value">
                        {conn
                          ? `← Connected from ${blocks.find(b => b.id === conn.fromBlockId)?.blockId}`
                          : 'Waiting for connection...'}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className="props-section">
                <h4>Outputs</h4>
                {selectedBlockDef.outputs.map(port => (
                  <div key={port.id} className="prop-row">
                    <span className="prop-label">{port.name} <small>({port.type})</small></span>
                    <span className="prop-value">
                      {connections.filter((c: ConnectionInstance) => c.fromBlockId === selectedBlock.id && c.fromPortId === port.id).length > 0
                        ? `→ ${connections.filter((c: ConnectionInstance) => c.fromBlockId === selectedBlock.id && c.fromPortId === port.id).length} connection(s)`
                        : 'Unconnected'}
                    </span>
                  </div>
                ))}
              </div>
              {Object.keys(selectedBlock.params).length > 0 && (
                <div className="props-section">
                  <h4>Parameters</h4>
                  {Object.entries(selectedBlock.params).map(([key, value]) => (
                    <div key={key} className="prop-row">
                      <label>
                        <span>{key}</span>
                        {typeof value === 'boolean' ? (
                          <input type="checkbox" checked={value} onChange={e => updateBlockParams(selectedBlock.id, { [key]: e.target.checked })} />
                        ) : typeof value === 'number' ? (
                          <input type="number" step="any" value={value} onChange={e => updateBlockParams(selectedBlock.id, { [key]: Number(e.target.value) })} />
                        ) : (
                          <input type="text" value={value} onChange={e => updateBlockParams(selectedBlock.id, { [key]: e.target.value })} />
                        )}
                      </label>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <Modal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} title="Generated TypeScript" width={900}>
        <div className="code-modal">
          <div className="code-header">
            <Copy size={14} onClick={() => { navigator.clipboard.writeText(generatedCode); toast('success', 'Copied') }} />
            <Download size={14} onClick={() => {
              const blob = new Blob([generatedCode], { type: 'text/plain' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = 'strategy.ts'; a.click()
              URL.revokeObjectURL(url)
            }} />
          </div>
          <pre className="code-block-full">{generatedCode}</pre>
        </div>
      </Modal>

      {savedStrategies.length > 0 && (
        <Modal open={savedModalOpen} onClose={() => setSavedModalOpen(false)} title="Saved Strategies" width={600}>
          <div className="saved-list">
            {savedStrategies.map(s => (
              <div key={s.id} className="saved-item">
                <div>
                  <strong>{s.name}</strong>
                  <small>{fmtDateTime(s.createdAt)} · {Object.keys(s.graph.blocks).length} blocks</small>
                </div>
                <button className="btn ghost small" onClick={() => { loadStrategy(s); setSavedModalOpen(false) }}>Load</button>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}