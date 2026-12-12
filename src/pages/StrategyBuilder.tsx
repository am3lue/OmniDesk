import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
  ZoomOut,
  GitMerge,
  GitBranch as GitBranchIcon,
  Square as SquareIcon,
  Minus,
  Plus as PlusIcon,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  LayoutGrid,
} from 'lucide-react'
import PageHead from '../components/PageHead'
import Badge from '../components/Badge'
import Modal from '../components/Modal'
import { useApp } from '../state/AppContext'
import {
  BLOCK_LIBRARY,
  type StrategyBlock,
  type StrategyGraph,
  getBlocksByCategory,
  validateGraph,
  graphToTypescript,
  EXAMPLE_STRATEGIES,
} from '../lib/strategyBuilder'
import { fmtDateTime } from '../lib/format'
import { uid } from '../lib/format'

const STRATEGIES_KEY = 'omnidesk.strategies.v1'

// Flow Chart Types
type FlowNodeType = 'input' | 'condition' | 'indicator' | 'logic' | 'action' | 'risk' | 'branch'

interface FlowNode {
  id: string
  blockId: string
  type: FlowNodeType
  params: Record<string, any>
  // For branch nodes
  branchCondition?: string // blockId of condition this branches from
  branchPath?: 'true' | 'false'
  // Position in flow (auto-calculated)
  level: number
  index: number
}

interface FlowEdge {
  from: string
  to: string
  type: 'flow' | 'branch-true' | 'branch-false'
  /** Original graph ports, preserved when a strategy/example is loaded. */
  fromPort?: string
  toPort?: string
}

// Lay a graph out top-down: level = longest path from a root, and nodes in a
// level are ordered by the average position of their parents (barycentre) so
// edges stay short and crossings are rare.
function layoutGraph(nodes: FlowNode[], edges: FlowEdge[]) {
  if (!nodes.length) return
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const incoming = new Map<string, string[]>()
  const outgoing = new Map<string, string[]>()
  nodes.forEach((n) => {
    incoming.set(n.id, [])
    outgoing.set(n.id, [])
  })
  edges.forEach((e) => {
    if (!byId.has(e.from) || !byId.has(e.to)) return
    incoming.get(e.to)!.push(e.from)
    outgoing.get(e.from)!.push(e.to)
  })

  const level = new Map<string, number>()
  nodes.forEach((n) => level.set(n.id, 0))
  // Relax levels along edges. Bounded so a cycle cannot loop forever.
  for (let pass = 0; pass < nodes.length + 1; pass++) {
    let changed = false
    for (const e of edges) {
      if (!byId.has(e.from) || !byId.has(e.to)) continue
      const next = (level.get(e.from) ?? 0) + 1
      if (next > (level.get(e.to) ?? 0)) {
        level.set(e.to, next)
        changed = true
      }
    }
    if (!changed) break
  }

  const levels = [...new Set(nodes.map((n) => level.get(n.id)!))].sort((a, b) => a - b)
  const order = new Map<string, number>()
  levels.forEach((lv) => {
    const row = nodes
      .filter((n) => level.get(n.id) === lv)
      .map((n) => {
        const parents = incoming.get(n.id) ?? []
        const known = parents.map((p) => order.get(p)).filter((v): v is number => v !== undefined)
        const bary = known.length ? known.reduce((a, b) => a + b, 0) / known.length : Number.MAX_SAFE_INTEGER
        return { n, bary }
      })
      .sort((a, b) => a.bary - b.bary)
    row.forEach(({ n }, i) => {
      n.level = lv
      n.index = i
      order.set(n.id, i)
    })
  })
}

const NODE_TYPE_CONFIG: Record<FlowNodeType, { color: string; icon: string; label: string }> = {
  input: { color: '#6ea8fe', icon: 'Database', label: 'Data Input' },
  indicator: { color: '#8b98a5', icon: 'LineChart', label: 'Indicator' },
  condition: { color: '#3ddc97', icon: 'BadgePercent', label: 'Condition' },
  logic: { color: '#c8ff5e', icon: 'Square', label: 'Logic' },
  risk: { color: '#fb7185', icon: 'Shield', label: 'Risk' },
  action: { color: '#3ddc97', icon: 'LogIn', label: 'Action' },
  branch: { color: '#b69cff', icon: 'GitBranch', label: 'Branch' },
}

const BLOCK_TO_FLOW_TYPE: Record<string, FlowNodeType> = {
  candle_data: 'input',
  account_data: 'input',
  fvg_bullish: 'indicator',
  fvg_bearish: 'indicator',
  ifvg: 'indicator',
  choch: 'indicator',
  bos: 'indicator',
  ote_zone: 'indicator',
  premium_discount: 'indicator',
  liquidity: 'indicator',
  ema: 'indicator',
  rsi: 'indicator',
  atr: 'indicator',
  price_above: 'condition',
  price_below: 'condition',
  and: 'logic',
  or: 'logic',
  not: 'logic',
  risk_calc: 'risk',
  entry_long: 'action',
  entry_short: 'action',
  close_position: 'action',
}

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  TrendingUp,
  TrendingDown,
  GitBranch,
  RotateCcw,
  Zap,
  ArrowRight,
  BadgePercent,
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
  Wallet,
  GitMerge,
  GitBranchIcon,
  SquareIcon,
  Minus,
  PlusIcon,
  ChevronLeft,
  ChevronRight,
}

function getIconComponent(name: string) {
  return ICON_MAP[name] || Square
}

function getFlowTypeForBlock(blockId: string): FlowNodeType {
  return BLOCK_TO_FLOW_TYPE[blockId] || 'indicator'
}

export default function StrategyBuilder() {
  const { toast, activeAccount } = useApp()
  const [nodes, setNodes] = useState<FlowNode[]>(() => {
    try {
      const raw = localStorage.getItem(STRATEGIES_KEY)
      if (raw) return JSON.parse(raw)
    } catch { }
    return []
  })
  const [edges, setEdges] = useState<FlowEdge[]>(() => {
    try {
      const raw = localStorage.getItem('omnidesk.strategy.edges.v1')
      if (raw) return JSON.parse(raw)
    } catch { }
    return []
  })
  const [savedStrategies, setSavedStrategies] = useState<Array<{ id: string; name: string; graph: StrategyGraph; createdAt: number }>>(() => {
    try {
      const raw = localStorage.getItem('omnidesk.savedstrategies.v1')
      if (raw) return JSON.parse(raw)
    } catch { }
    return []
  })
  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 980))
  const [searchQuery, setSearchQuery] = useState('')
  const [codeModalOpen, setCodeModalOpen] = useState(false)
  const [generatedCode, setGeneratedCode] = useState('')
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({})
  const [savedModalOpen, setSavedModalOpen] = useState(false)
  const [saveStrategyModalOpen, setSaveStrategyModalOpen] = useState(false)
  const [saveStrategyName, setSaveStrategyName] = useState('My Strategy')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [draggedNode, setDraggedNode] = useState<FlowNode | null>(null)
  const [dragOverNodeId, setDragOverNodeId] = useState<string | null>(null)
  const [dragPosition, setDragPosition] = useState<'before' | 'after' | 'branch' | null>(null)
  const chartRef = useRef<HTMLDivElement>(null)
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number; w: number; h: number }>>({})
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    localStorage.setItem(STRATEGIES_KEY, JSON.stringify(nodes))
    localStorage.setItem('omnidesk.strategy.edges.v1', JSON.stringify(edges))
  }, [nodes, edges])

  const categories = useMemo(() => getBlocksByCategory(), [])
  const filteredBlocks = useMemo(() => {
    if (!searchQuery) return BLOCK_LIBRARY
    const q = searchQuery.toLowerCase()
    return BLOCK_LIBRARY.filter(b => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q) || b.description.toLowerCase().includes(q))
  }, [searchQuery])

  // Keep edges in sync with node removal; edges are created explicitly when a
  // block is added so loaded strategies keep their real connections.
  useEffect(() => {
    setEdges(prev => prev.filter(e => nodes.some(n => n.id === e.from) && nodes.some(n => n.id === e.to)))
  }, [nodes])

  const measureNodes = useCallback(() => {
    const chart = chartRef.current
    if (!chart || nodes.length === 0) {
      setNodePositions({})
      setCanvasSize({ w: 0, h: 0 })
      return
    }
    const base = chart.getBoundingClientRect()
    const next: Record<string, { x: number; y: number; w: number; h: number }> = {}
    chart.querySelectorAll<HTMLElement>('[data-node-id]').forEach((el) => {
      const id = el.dataset.nodeId
      if (!id) return
      const r = el.getBoundingClientRect()
      next[id] = {
        x: r.left - base.left + chart.scrollLeft,
        y: r.top - base.top + chart.scrollTop,
        w: r.width,
        h: r.height,
      }
    })
    setNodePositions(next)
    setCanvasSize({ w: chart.scrollWidth, h: chart.scrollHeight })
  }, [nodes.length])

  useLayoutEffect(() => {
    measureNodes()
    const chart = chartRef.current
    if (!chart) return
    const ro = new ResizeObserver(() => measureNodes())
    ro.observe(chart)
    chart.querySelectorAll('[data-node-id]').forEach((el) => ro.observe(el))
    window.addEventListener('resize', measureNodes)
    chart.addEventListener('scroll', measureNodes, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measureNodes)
      chart.removeEventListener('scroll', measureNodes)
    }
  }, [nodes, measureNodes, selectedNodeId, sidebarOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable
      if (typing) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        e.preventDefault()
        removeNode(selectedNodeId)
      }
      if (e.key === 'Escape') {
        setSelectedNodeId(null)
        setSidebarOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selectedNodeId])

  const addNode = (block: StrategyBlock, insertAfterId?: string, asBranch?: { conditionId: string; path: 'true' | 'false' }) => {
    const flowType = getFlowTypeForBlock(block.id)
    const newNode: FlowNode = {
      id: uid('node'),
      blockId: block.id,
      type: flowType,
      params: { ...block.params },
      level: 0,
      index: 0,
      branchCondition: asBranch?.conditionId,
      branchPath: asBranch?.path,
    }

    setNodes(prev => {
      const next = [...prev]
      
      if (asBranch) {
        // Find condition node and insert branch after it
        const conditionIdx = next.findIndex(n => n.id === asBranch.conditionId)
        if (conditionIdx >= 0) {
          const conditionNode = next[conditionIdx]
          newNode.level = conditionNode.level + 1
          newNode.index = 0
          // Shift subsequent nodes at this level
          next.forEach(n => {
            if (n.level === newNode.level && n.branchCondition === asBranch.conditionId && n.branchPath === asBranch.path) {
              n.index += 1
            }
          })
          next.splice(conditionIdx + 1, 0, newNode)
        }
      } else if (insertAfterId) {
        const insertIdx = next.findIndex(n => n.id === insertAfterId)
        if (insertIdx >= 0) {
          const refNode = next[insertIdx]
          newNode.level = refNode.level
          newNode.index = refNode.index + 1
          // Shift subsequent nodes at same level
          next.forEach(n => {
            if (n.level === newNode.level && n.index >= newNode.index && n.branchCondition === refNode.branchCondition && n.branchPath === refNode.branchPath) {
              n.index += 1
            }
          })
          next.splice(insertIdx + 1, 0, newNode)
        }
      } else {
        // Append at end
        const lastLevel = Math.max(0, ...next.map(n => n.level))
        const levelNodes = next.filter(n => n.level === lastLevel && !n.branchCondition)
        newNode.level = lastLevel
        newNode.index = levelNodes.length
        next.push(newNode)
      }
      
      return next
    })

    // Connect the new block to the flow so it is not an orphan.
    let sourceId: string | null = null
    if (asBranch) {
      sourceId = asBranch.conditionId
    } else if (insertAfterId) {
      sourceId = insertAfterId
    } else if (nodes.length) {
      const ordered = [...nodes].sort((a, b) => a.level - b.level || a.index - b.index)
      sourceId = ordered[ordered.length - 1].id
    }
    if (sourceId) {
      const edgeType: FlowEdge['type'] = asBranch
        ? asBranch.path === 'true' ? 'branch-true' : 'branch-false'
        : 'flow'
      const sourceNode = nodes.find(n => n.id === sourceId)
      const fromDef = sourceNode ? BLOCK_LIBRARY.find(b => b.id === sourceNode.blockId) : undefined
      const toDef = BLOCK_LIBRARY.find(b => b.id === newNode.blockId)

      let fromPort = fromDef?.outputs[0]?.id
      if (fromDef && edgeType !== 'flow') {
        const named = fromDef.outputs.find(o => {
          const n = `${o.name} ${o.id}`.toLowerCase()
          return edgeType === 'branch-true'
            ? n.includes('bullish') || n.includes('true') || n.includes('long')
            : n.includes('bearish') || n.includes('false') || n.includes('short')
        })
        fromPort = named?.id ?? fromDef.outputs[1]?.id ?? fromPort
      }

      let toPort = toDef?.inputs.find(i => i.id === 'trigger')?.id ?? toDef?.inputs[0]?.id

      // Make the default pair type-compatible so validation stays quiet.
      const input = toDef?.inputs.find(i => i.id === toPort)
      if (fromDef && input && input.type !== 'any') {
        const compatible = fromDef.outputs.find(o => o.type === input.type || o.type === 'any')
        if (compatible) fromPort = compatible.id
      }

      setEdges(prev => [
        ...prev.filter(e => e.to !== newNode.id && e.from !== newNode.id),
        { from: sourceId!, to: newNode.id, type: edgeType, fromPort, toPort },
      ])
    }

    setSelectedNodeId(newNode.id)
  }

  const removeNode = (id: string) => {
    setNodes(prev => {
      const node = prev.find(n => n.id === id)
      if (!node) return prev
      
      // If removing a condition, also remove its branches
      let next = prev.filter(n => n.id !== id)
      if (getFlowTypeForBlock(node.blockId) === 'condition') {
        next = next.filter(n => n.branchCondition !== id)
      }
      // If removing a branch node, clean up
      if (node.branchCondition) {
        // Just remove it, siblings will re-index on next render
      }
      return next
    })
    setSelectedNodeId(null)
  }

  const updateNodeParams = (id: string, params: Record<string, any>) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, params: { ...n.params, ...params } } : n))
  }

  const moveNode = (nodeId: string, targetId: string, position: 'before' | 'after' | 'branch') => {
    setNodes(prev => {
      const nodeIdx = prev.findIndex(n => n.id === nodeId)
      const targetIdx = prev.findIndex(n => n.id === targetId)
      if (nodeIdx === -1 || targetIdx === -1 || nodeIdx === targetIdx) return prev
      
      const node = prev[nodeIdx]
      const target = prev[targetIdx]
      const next = prev.filter(n => n.id !== nodeId)
      
      if (position === 'branch' && getFlowTypeForBlock(target.blockId) === 'condition') {
        // Convert to branch of condition
        node.branchCondition = target.id
        node.branchPath = targetIdx % 2 === 0 ? 'true' : 'false' // alternate
        node.level = target.level + 1
        node.index = next.filter(n => n.branchCondition === target.id && n.branchPath === node.branchPath).length
        const insertIdx = next.findIndex(n => n.id === targetId)
        next.splice(insertIdx + 1, 0, node)
      } else {
        // Move within same flow
        node.level = target.level
        node.branchCondition = target.branchCondition
        node.branchPath = target.branchPath
        const newIdx = position === 'before' ? targetIdx : targetIdx + 1
        node.index = newIdx
        next.splice(newIdx, 0, node)
        // Re-index
        next.forEach((n, i) => {
          if (n.level === node.level && n.branchCondition === node.branchCondition && n.branchPath === node.branchPath) {
            n.index = i
          }
        })
      }
      
      return next
    })
  }

  const buildGraph = (): StrategyGraph => {
    // Convert flow nodes back to strategy graph
    const graphBlocks: Record<string, { block: StrategyBlock; params: Record<string, any> }> = {}
    const graphConnections: Array<{ fromBlockId: string; fromPortId: string; toBlockId: string; toPortId: string }> = []
    
    nodes.forEach(node => {
      const def = BLOCK_LIBRARY.find(b => b.id === node.blockId)
      if (!def) return
      graphBlocks[node.id] = { block: def, params: node.params }
    })
    
    edges.forEach(edge => {
      const fromNode = nodes.find(n => n.id === edge.from)
      const toNode = nodes.find(n => n.id === edge.to)
      if (!fromNode || !toNode) return
      
      const fromDef = BLOCK_LIBRARY.find(b => b.id === fromNode.blockId)
      const toDef = BLOCK_LIBRARY.find(b => b.id === toNode.blockId)
      if (!fromDef || !toDef) return
      
      // Determine ports: preserve the original graph ports when the strategy
      // was loaded, otherwise pick a type-compatible pair.
      let fromPort = edge.fromPort ?? fromDef.outputs[0]?.id ?? 'out'
      let toPort = edge.toPort ?? toDef.inputs[0]?.id ?? 'in'
      
      // For conditions, use specific ports based on branch type
      if (edge.type === 'branch-true') {
        fromPort = fromDef.outputs.find(o => o.name.toLowerCase().includes('bullish') || o.name.toLowerCase().includes('true'))?.id || fromDef.outputs[0]?.id || 'out'
      } else if (edge.type === 'branch-false') {
        fromPort = fromDef.outputs.find(o => o.name.toLowerCase().includes('bearish') || o.name.toLowerCase().includes('false'))?.id || fromDef.outputs[1]?.id || 'out'
      }
      
      graphConnections.push({
        fromBlockId: edge.from,
        fromPortId: fromPort,
        toBlockId: edge.to,
        toPortId: toPort,
      })
    })
    
    return {
      blocks: graphBlocks,
      connections: graphConnections,
      metadata: {
        name: 'Flow Strategy',
        description: 'Built with flow-chart strategy builder',
        timeframe: '15m',
        symbols: ['BTCUSDT', 'ETHUSDT'],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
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
  }, [nodes, edges, toast])

  const generateCode = () => {
    const code = graphToTypescript(buildGraph())
    setGeneratedCode(code)
    setCodeModalOpen(true)
  }

  const saveStrategy = () => {
    setSaveStrategyName('My Strategy')
    setSaveStrategyModalOpen(true)
  }

  const confirmSaveStrategy = () => {
    const name = saveStrategyName.trim()
    if (!name) return
    const graph = buildGraph()
    graph.metadata.name = name
    const entry = { id: uid('strat'), name, graph, createdAt: Date.now() }
    setSavedStrategies(prev => {
      const next = [entry, ...prev.slice(0, 49)]
      localStorage.setItem('omnidesk.savedstrategies.v1', JSON.stringify(next))
      return next
    })
    setSaveStrategyModalOpen(false)
    toast('success', 'Strategy saved', name)
  }

  const loadStrategy = (strat: typeof savedStrategies[0]) => {
    // Convert graph back to flow nodes
    const loadedNodes: FlowNode[] = []
    const loadedEdges: FlowEdge[] = []
    
    Object.entries(strat.graph.blocks).forEach(([id, { block, params }]) => {
      loadedNodes.push({
        id,
        blockId: block.id,
        type: getFlowTypeForBlock(block.id),
        params,
        level: 0,
        index: 0,
      })
    })
    
    strat.graph.connections.forEach(conn => {
      const key = `${conn.fromBlockId}->${conn.toBlockId}`
      if (loadedEdges.some(e => `${e.from}->${e.to}` === key)) return
      loadedEdges.push({
        from: conn.fromBlockId,
        to: conn.toBlockId,
        type: 'flow',
        fromPort: conn.fromPortId,
        toPort: conn.toPortId,
      })
    })

    layoutGraph(loadedNodes, loadedEdges)
    setNodes(loadedNodes)
    setEdges(loadedEdges)
    toast('success', 'Strategy loaded', strat.name)
  }

  const loadExample = (name: keyof typeof EXAMPLE_STRATEGIES) => {
    const example = EXAMPLE_STRATEGIES[name]
    const loadedNodes: FlowNode[] = []
    const loadedEdges: FlowEdge[] = []
    
    Object.entries(example.blocks).forEach(([id, { block, params }]) => {
      loadedNodes.push({
        id,
        blockId: block.id,
        type: getFlowTypeForBlock(block.id),
        params,
        level: 0,
        index: 0,
      })
    })
    
    example.connections.forEach(conn => {
      const key = `${conn.fromBlockId}->${conn.toBlockId}`
      if (loadedEdges.some(e => `${e.from}->${e.to}` === key)) return
      loadedEdges.push({
        from: conn.fromBlockId,
        to: conn.toBlockId,
        type: 'flow',
        fromPort: conn.fromPortId,
        toPort: conn.toPortId,
      })
    })

    layoutGraph(loadedNodes, loadedEdges)
    setNodes(loadedNodes)
    setEdges(loadedEdges)
    toast('success', 'Example loaded', name)
  }

  const selectedNode = nodes.find(n => n.id === selectedNodeId)
  const selectedBlockDef = selectedNode ? BLOCK_LIBRARY.find(b => b.id === selectedNode.blockId) : null

  // Get insertion targets for drag & drop
  const getInsertTargets = () => {
    const targets: Array<{ id: string; label: string; type: 'node' | 'branch' }> = []
    nodes.forEach(node => {
      targets.push({ id: node.id, label: `${NODE_TYPE_CONFIG[node.type].label}: ${BLOCK_LIBRARY.find(b => b.id === node.blockId)?.name}`, type: 'node' })
      if (getFlowTypeForBlock(node.blockId) === 'condition') {
        targets.push({ id: `${node.id}-true`, label: `→ True branch`, type: 'branch' })
        targets.push({ id: `${node.id}-false`, label: `→ False branch`, type: 'branch' })
      }
    })
    return targets
  }

  return (
    <>
      <PageHead
        eyebrow="Strategy Lab"
        title="Build. Test. Deploy."
        description="Flow-chart strategy construction. Add steps in sequence, branch on conditions, and let the flow handle connections automatically."
        actions={
          <>
            <button className="btn ghost" onClick={validate}><ShieldCheck size={15} /> Validate</button>
            <button className="btn ghost" onClick={generateCode}><Code2 size={15} /> View Code</button>
            <button className="btn ghost" onClick={() => setSavedModalOpen(true)}><FolderOpen size={15} /> Saved</button>
            <button className="btn primary" onClick={saveStrategy}><Save size={15} /> Save Strategy</button>
          </>
        }
      />

      <div className="strategy-builder flow-builder">
        {sidebarOpen && (
          <button
            className="sidebar-scrim"
            aria-label="Close block library"
            tabIndex={-1}
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <aside className={`builder-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <div className="sidebar-header">
            <h3>Block Library</h3>
            <button className="icon-btn" onClick={() => setSidebarOpen(false)} aria-label="Close block library"><X size={16} /></button>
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
                          const flowType = getFlowTypeForBlock(block.id)
                          const flowConfig = NODE_TYPE_CONFIG[flowType]
                          return (
                            <div
                              key={block.id}
                              className="library-block"
                              draggable
                              role="button"
                              tabIndex={0}
                              title={`Add ${block.name} to the flow`}
                              aria-label={`Add ${block.name} to the flow`}
                              onClick={() => addNode(block)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  addNode(block)
                                }
                              }}
                              onDragStart={e => {
                                e.dataTransfer.setData('block-id', block.id)
                                e.dataTransfer.effectAllowed = 'copy'
                              }}
                            >
                              <span className="block-icon" style={{ background: flowConfig.color }}>
                                <IconComponent size={14} color="#080a0c" />
                              </span>
                              <div>
                                <strong>{block.name}</strong>
                                <small>{block.description}</small>
                                <span className="flow-badge" style={{ background: flowConfig.color }}>{flowConfig.label}</span>
                              </div>
                              <span className="library-add" aria-hidden="true"><Plus size={13} /></span>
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

        <div className="builder-main flow-canvas">
          <div className="canvas-toolbar">
            <div className="zoom-controls">
              <button
                className={`btn ghost small${sidebarOpen ? ' active' : ''}`}
                onClick={() => setSidebarOpen(v => !v)}
                aria-pressed={sidebarOpen}
                title="Toggle block library"
              >
                <PanelLeft size={14} /> Blocks
              </button>
              <span className="flow-title">Flow Chart</span>
              <span className="node-count">{nodes.length} steps</span>
            </div>
            <div className="canvas-actions">
              {nodes.length > 0 && (
                <button className="btn ghost small" onClick={() => {
                  setNodes([])
                  setEdges([])
                  setSelectedNodeId(null)
                  toast('info', 'Flow cleared', 'Start again or load the example strategy')
                }}>
                  <Trash2 size={13} /> Clear
                </button>
              )}
              <button className="btn ghost small" onClick={() => loadExample('fvg_trend_follow')}>
                <Zap size={14} /> Example
              </button>
            </div>
          </div>

          <div className="flow-chart" ref={chartRef} role="application" aria-label="Strategy flow chart">
            {nodes.length === 0 ? (
              <div className="flow-empty">
                <GitBranchIcon size={48} style={{ opacity: 0.3 }} />
                <h3>No steps yet</h3>
                <p>Click or drag a block from the library to add the first step.</p>
                <button className="btn primary" onClick={() => loadExample('fvg_trend_follow')}>
                  <Zap size={14} /> Load Example
                </button>
              </div>
            ) : (
              <div className="flow-nodes">
                {Array.from(new Set(nodes.map(n => n.level))).sort((a, b) => a - b).map(level => (
                  <div key={level} className="flow-level">
                    {nodes
                      .filter(n => n.level === level)
                      .sort((a, b) => {
                        if (!!a.branchCondition !== !!b.branchCondition) return a.branchCondition ? 1 : -1
                        return a.index - b.index
                      })
                      .map((node) => (
                        <FlowNodeComponent
                          key={node.id}
                          node={node}
                          blockDef={BLOCK_LIBRARY.find(b => b.id === node.blockId)!}
                          isSelected={selectedNodeId === node.id}
                          onSelect={() => setSelectedNodeId(node.id)}
                          onRemove={() => removeNode(node.id)}
                          onDragStart={() => setDraggedNode(node)}
                          onDragEnd={() => setDraggedNode(null)}
                          onDrop={(targetId, position) => moveNode(node.id, targetId, position)}
                          isDragging={draggedNode?.id === node.id}
                          dragOver={dragOverNodeId === node.id && dragPosition ? dragPosition : false}
                          dragPosition={dragPosition}
                          onDragOver={(pos) => { setDragOverNodeId(node.id); setDragPosition(pos) }}
                          onDragLeave={() => { setDragOverNodeId(null); setDragPosition(null) }}
                          showBranchDrop={getFlowTypeForBlock(node.blockId) === 'condition'}
                          isBranch={!!node.branchCondition}
                          branchPath={node.branchPath}
                        />
                      ))}
                  </div>
                ))}
                <FlowConnections edges={edges} positions={nodePositions} size={canvasSize} />
              </div>
            )}
          </div>

          {/* Drop target for the first block. With blocks already on the
              canvas, click-to-add from the library is the primary path. */}
          {nodes.length === 0 && (
            <div 
              className="flow-drop-zone"
              onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
              onDrop={e => {
                e.preventDefault()
                const blockId = e.dataTransfer.getData('block-id')
                const def = BLOCK_LIBRARY.find(b => b.id === blockId)
                if (def) addNode(def)
              }}
            >
              <PlusIcon size={24} />
              <span>Drop block here to add to flow</span>
            </div>
          )}
        </div>

        <aside className="builder-props" style={{ display: selectedNode ? 'flex' : 'none' }}>
          <div className="props-header">
            <h3>{selectedBlockDef?.name} Properties</h3>
            <div>
              <span className="flow-badge" style={{ background: NODE_TYPE_CONFIG[selectedNode?.type || 'indicator'].color }}>
                {NODE_TYPE_CONFIG[selectedNode?.type || 'indicator'].label}
              </span>
              <button className="icon-btn" onClick={() => setSelectedNodeId(null)}><X size={16} /></button>
            </div>
          </div>
          {selectedBlockDef && selectedNode && (
            <div className="props-content">
              {Object.keys(selectedNode.params).length > 0 && (
                <div className="props-section">
                  <h4>Parameters</h4>
                  {Object.entries(selectedNode.params).map(([key, value]) => (
                    <div key={key} className="prop-row">
                      <label>
                        <span>{key}</span>
                        {typeof value === 'boolean' ? (
                          <input type="checkbox" checked={value} onChange={e => updateNodeParams(selectedNode.id, { [key]: e.target.checked })} />
                        ) : typeof value === 'number' ? (
                          <input type="number" step="any" value={value} onChange={e => updateNodeParams(selectedNode.id, { [key]: Number(e.target.value) })} />
                        ) : (
                          <input type="text" value={value} onChange={e => updateNodeParams(selectedNode.id, { [key]: e.target.value })} />
                        )}
                      </label>
                    </div>
                  ))}
                </div>
              )}
              <div className="props-section">
                <h4>Flow Info</h4>
                <div className="prop-row">
                  <span>Level</span>
                  <strong>{selectedNode.level}</strong>
                </div>
                <div className="prop-row">
                  <span>Position</span>
                  <strong>{selectedNode.index + 1}</strong>
                </div>
                {selectedNode.branchCondition && (
                  <div className="prop-row">
                    <span>Branch</span>
                    <strong>{selectedNode.branchPath === 'true' ? '✓ True' : '✗ False'}</strong>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      <Modal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} title="Generated TypeScript" width={900}>
        <div className="code-modal">
          <div className="code-header">
            <button className="icon-btn" onClick={() => { navigator.clipboard.writeText(generatedCode); toast('success', 'Copied') }} title="Copy">
              <Copy size={14} />
            </button>
            <button className="icon-btn" onClick={() => {
              const blob = new Blob([generatedCode], { type: 'text/plain' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = 'strategy.ts'; a.click()
              URL.revokeObjectURL(url)
            }} title="Download">
              <Download size={14} />
            </button>
          </div>
          <pre className="code-block-full">{generatedCode}</pre>
        </div>
      </Modal>

      <Modal open={saveStrategyModalOpen} onClose={() => setSaveStrategyModalOpen(false)} title="Save Strategy" width={400}>
        <div className="save-strategy-modal">
          <div className="field">
            <label>Strategy Name</label>
            <input
              type="text"
              value={saveStrategyName}
              onChange={e => setSaveStrategyName(e.target.value)}
              placeholder="My Strategy"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && confirmSaveStrategy()}
            />
          </div>
          <div className="modal-foot">
            <button className="btn ghost" onClick={() => setSaveStrategyModalOpen(false)}>Cancel</button>
            <button className="btn primary" onClick={confirmSaveStrategy}>Save</button>
          </div>
        </div>
      </Modal>

      {savedStrategies.length > 0 && (
        <Modal open={savedModalOpen} onClose={() => setSavedModalOpen(false)} title="Saved Strategies" width={600}>
          <div className="saved-list">
            {savedStrategies.map(s => (
              <div key={s.id} className="saved-item">
                <div>
                  <strong>{s.name}</strong>
                  <small>{fmtDateTime(s.createdAt)} · {Object.keys(s.graph.blocks).length} steps</small>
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

// Flow Node Component
function FlowNodeComponent({ 
  node, 
  blockDef, 
  isSelected, 
  onSelect, 
  onRemove, 
  onDragStart, 
  onDragEnd, 
  onDrop,
  isDragging,
  dragOver,
  dragPosition,
  onDragOver,
  onDragLeave,
  showBranchDrop,
  isBranch,
  branchPath,
}: {
  node: FlowNode
  blockDef: StrategyBlock
  isSelected: boolean
  onSelect: () => void
  onRemove: () => void
  onDragStart: () => void
  onDragEnd: () => void
  onDrop: (targetId: string, position: 'before' | 'after' | 'branch') => void
  isDragging: boolean
  dragOver: 'before' | 'after' | 'branch' | false
  dragPosition: 'before' | 'after' | 'branch' | null
  onDragOver: (pos: 'before' | 'after' | 'branch') => void
  onDragLeave: () => void
  showBranchDrop?: boolean
  isBranch?: boolean
  branchPath?: 'true' | 'false'
}) {
  const flowConfig = NODE_TYPE_CONFIG[node.type]
  const IconComponent = getIconComponent(blockDef.icon)
  const isCondition = getFlowTypeForBlock(node.blockId) === 'condition'
  
  return (
    <div
      className={`flow-node ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''} ${dragOver ? `drag-over-${dragPosition}` : ''} ${isBranch ? 'branch' : ''} ${branchPath === 'true' ? 'branch-true' : branchPath === 'false' ? 'branch-false' : ''}`}
      data-node-id={node.id}
      onClick={onSelect}
      draggable
      onDragStart={e => { e.stopPropagation(); onDragStart(); }}
      onDragEnd={e => { e.stopPropagation(); onDragEnd(); }}
      onDragOver={e => { e.preventDefault(); e.stopPropagation(); const rect = e.currentTarget.getBoundingClientRect(); const mid = rect.top + rect.height / 2; if (e.clientY < mid - 10) onDragOver('before'); else if (e.clientY > mid + 10) onDragOver('after'); else if (showBranchDrop) onDragOver('branch'); else onDragOver('after'); }}
      onDragLeave={e => { e.stopPropagation(); onDragLeave(); }}
      onDrop={e => { e.preventDefault(); e.stopPropagation(); onDragLeave(); if (dragPosition) onDrop(node.id, dragPosition); }}
    >
      {dragOver && dragPosition && (
        <div className={`drop-indicator drop-${dragPosition}`}>
          {dragPosition === 'branch' ? <GitBranchIcon size={16} /> : dragPosition === 'before' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      )}
      
      <div className="node-header" style={{ background: flowConfig.color }}>
        <span className="node-type-badge">{flowConfig.label}</span>
        <strong>{blockDef.name}</strong>
        {isCondition && (
          <span className="branch-indicator">
            <GitBranchIcon size={12} />
            <span>Branches</span>
          </span>
        )}
        <button className="icon-btn small" onClick={e => { e.stopPropagation(); onRemove(); }}><Trash2 size={12} /></button>
      </div>
      
      <div className="node-content">
        <div className="node-icon" style={{ background: flowConfig.color }}>
          <IconComponent size={20} color="#080a0c" />
        </div>
        <div className="node-ports">
          {blockDef.inputs.map(port => (
            <div key={port.id} className={`port input ${port.type}`}>
              <span className="port-name">{port.name}</span>
              <span className="port-type">{port.type}</span>
            </div>
          ))}
          {blockDef.outputs.map(port => (
            <div key={port.id} className={`port output ${port.type}`}>
              <span className="port-name">{port.name}</span>
              <span className="port-type">{port.type}</span>
            </div>
          ))}
        </div>
      </div>
      
      {showBranchDrop && (
        <div className="branch-drop-hint">
          <span>Drop here for True branch</span>
          <GitBranchIcon size={12} />
          <span>Drop here for False branch</span>
        </div>
      )}
      
      {isBranch && branchPath && (
        <div className="branch-label" style={{ borderColor: branchPath === 'true' ? '#3ddc97' : '#fb7185' }}>
          {branchPath === 'true' ? '✓ TRUE' : '✗ FALSE'}
        </div>
      )}
    </div>
  )
}

// Flow Connections SVG. Positions are measured from the rendered DOM so the
// paths always attach to the real node edges, at any canvas width or zoom level.
function FlowConnections({
  edges,
  positions,
  size,
}: {
  edges: FlowEdge[]
  positions: Record<string, { x: number; y: number; w: number; h: number }>
  size: { w: number; h: number }
}) {
  return (
    <svg
      className="flow-connections"
      style={{
        pointerEvents: 'none',
        position: 'absolute',
        top: 0,
        left: 0,
        width: Math.max(1, size.w),
        height: Math.max(1, size.h),
        overflow: 'visible',
      }}
      aria-hidden
    >
      <defs>
        <marker id="flow-arrow" markerWidth={10} markerHeight={10} refX={8} refY={3} orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L10,3 L0,6 Z" fill="#c8ff5e" />
        </marker>
        <marker id="branch-true-arrow" markerWidth={10} markerHeight={10} refX={8} refY={3} orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L10,3 L0,6 Z" fill="#3ddc97" />
        </marker>
        <marker id="branch-false-arrow" markerWidth={10} markerHeight={10} refX={8} refY={3} orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L10,3 L0,6 Z" fill="#fb7185" />
        </marker>
      </defs>

      {edges.map(edge => {
        const from = positions[edge.from]
        const to = positions[edge.to]
        if (!from || !to) return null

        const isBranch = edge.type === 'branch-true' || edge.type === 'branch-false'
        const color = edge.type === 'branch-true' ? '#3ddc97' : edge.type === 'branch-false' ? '#fb7185' : '#c8ff5e'
        const marker = edge.type === 'branch-true' ? 'url(#branch-true-arrow)' : edge.type === 'branch-false' ? 'url(#branch-false-arrow)' : 'url(#flow-arrow)'
        const dash = isBranch ? '7 5' : '0'

        const below = to.y + to.h / 2 >= from.y + from.h / 2
        const sx = from.x + from.w / 2
        const tx = to.x + to.w / 2
        const sy = below ? from.y + from.h : from.y
        const tyy = below ? to.y : to.y + to.h
        const gap = Math.abs(tyy - sy)
        const midY = sy + (tyy - sy) / 2
        const dx = Math.abs(tx - sx)
        const radius = Math.max(4, Math.min(14, dx / 2, gap / 4))

        let path: string
        if (gap < 10 && dx > 12) {
          // Same row: connect side-to-side.
          const rightward = tx >= sx
          const ax = rightward ? from.x + from.w : from.x
          const bx = rightward ? to.x : to.x + to.w
          const y = (from.y + from.h / 2 + to.y + to.h / 2) / 2
          path = `M ${ax} ${y} L ${bx} ${y}`
        } else if (dx < 4) {
          // Straight vertical drop.
          path = `M ${sx} ${sy} L ${tx} ${tyy}`
        } else {
          // Orthogonal elbow: down, across, down. Reads as a wiring diagram.
          const vdir = below ? 1 : -1
          const r = Math.max(0, Math.min(radius, Math.abs(midY - sy), Math.abs(tyy - midY)))
          const hdir = tx >= sx ? 1 : -1
          path =
            `M ${sx} ${sy} ` +
            `L ${sx} ${midY - vdir * r} ` +
            `Q ${sx} ${midY} ${sx + hdir * r} ${midY} ` +
            `L ${tx - hdir * r} ${midY} ` +
            `Q ${tx} ${midY} ${tx} ${midY + vdir * r} ` +
            `L ${tx} ${tyy}`
        }

        return (
          <path
            key={`${edge.from}-${edge.to}-${edge.type}`}
            d={path}
            stroke={color}
            strokeWidth={isBranch ? 2 : 2.4}
            strokeDasharray={dash}
            fill="none"
            markerEnd={marker}
            style={{ filter: `drop-shadow(0 0 4px ${color}66)` }}
          />
        )
      })}
    </svg>
  )
}

export { getFlowTypeForBlock, NODE_TYPE_CONFIG }