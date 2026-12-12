export type BlockType =
  | 'condition'
  | 'action'
  | 'indicator'
  | 'logic'
  | 'risk'
  | 'input'

export interface BlockPort {
  id: string
  name: string
  type: 'boolean' | 'number' | 'price' | 'signal' | 'any'
  required: boolean
}

export interface StrategyBlock {
  id: string
  type: BlockType
  name: string
  category: string
  description: string
  inputs: BlockPort[]
  outputs: BlockPort[]
  params: Record<string, any>
  color: string
  icon: string
}

export interface BlockConnection {
  fromBlockId: string
  fromPortId: string
  toBlockId: string
  toPortId: string
}

export interface StrategyGraph {
  blocks: Record<string, { block: StrategyBlock; params: Record<string, any> }>
  connections: BlockConnection[]
  metadata: {
    name: string
    description: string
    timeframe: string
    symbols: string[]
    createdAt: number
    updatedAt: number
  }
}

export const BLOCK_LIBRARY: StrategyBlock[] = [
  {
    id: 'price_above',
    type: 'condition',
    name: 'Price Above',
    category: 'Price Action',
    description: 'True when price crosses above a level',
    inputs: [
      { id: 'price', name: 'Price', type: 'price', required: true },
      { id: 'level', name: 'Level', type: 'price', required: true }
    ],
    outputs: [{ id: 'out', name: 'Result', type: 'boolean', required: true }],
    params: { level: 0, operator: '>' },
    color: '#3ddc97',
    icon: 'TrendingUp'
  },
  {
    id: 'price_below',
    type: 'condition',
    name: 'Price Below',
    category: 'Price Action',
    description: 'True when price crosses below a level',
    inputs: [
      { id: 'price', name: 'Price', type: 'price', required: true },
      { id: 'level', name: 'Level', type: 'price', required: true }
    ],
    outputs: [{ id: 'out', name: 'Result', type: 'boolean', required: true }],
    params: { level: 0, operator: '<' },
    color: '#fb7185',
    icon: 'TrendingDown'
  },
  {
    id: 'fvg_bullish',
    type: 'indicator',
    name: 'Bullish FVG',
    category: 'SMC',
    description: 'Detects fresh bullish fair value gaps with displacement',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'active', name: 'Active', type: 'boolean', required: true },
      { id: 'mid', name: 'Mid Price', type: 'price', required: true },
      { id: 'top', name: 'Top', type: 'price', required: true },
      { id: 'bottom', name: 'Bottom', type: 'price', required: true }
    ],
    params: { minSizePct: 0.1, requireDisplacement: true, maxAge: 50 },
    color: '#3ddc97',
    icon: 'GitBranch'
  },
  {
    id: 'fvg_bearish',
    type: 'indicator',
    name: 'Bearish FVG',
    category: 'SMC',
    description: 'Detects fresh bearish fair value gaps with displacement',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'active', name: 'Active', type: 'boolean', required: true },
      { id: 'mid', name: 'Mid Price', type: 'price', required: true },
      { id: 'top', name: 'Top', type: 'price', required: true },
      { id: 'bottom', name: 'Bottom', type: 'price', required: true }
    ],
    params: { minSizePct: 0.1, requireDisplacement: true, maxAge: 50 },
    color: '#fb7185',
    icon: 'GitBranch'
  },
  {
    id: 'ifvg',
    type: 'indicator',
    name: 'Inverse FVG (IFVG)',
    category: 'SMC',
    description: 'Detects inverted fair value gaps (failed FVGs)',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'active', name: 'Active', type: 'boolean', required: true },
      { id: 'direction', name: 'Direction', type: 'signal', required: true },
      { id: 'mid', name: 'Mid Price', type: 'price', required: true },
      { id: 'originalType', name: 'Original Type', type: 'signal', required: true }
    ],
    params: { maxAge: 100 },
    color: '#b69cff',
    icon: 'RotateCcw'
  },
  {
    id: 'choch',
    type: 'indicator',
    name: 'CHoCH / MSS',
    category: 'SMC',
    description: 'Change of Character / Market Structure Shift detection',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'bullish', name: 'Bullish CHoCH', type: 'boolean', required: true },
      { id: 'bearish', name: 'Bearish CHoCH', type: 'boolean', required: true },
      { id: 'mss', name: 'MSS Confirmed', type: 'boolean', required: true },
      { id: 'level', name: 'Break Level', type: 'price', required: true }
    ],
    params: { requireDisplacement: true, lookback: 3 },
    color: '#6ea8fe',
    icon: 'Zap'
  },
  {
    id: 'bos',
    type: 'indicator',
    name: 'Break of Structure (BOS)',
    category: 'SMC',
    description: 'Trend continuation break of structure',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'bullish', name: 'Bullish BOS', type: 'boolean', required: true },
      { id: 'bearish', name: 'Bearish BOS', type: 'boolean', required: true },
      { id: 'level', name: 'Break Level', type: 'price', required: true }
    ],
    params: { lookback: 3 },
    color: '#6ea8fe',
    icon: 'ArrowRight'
  },
  {
    id: 'ote_zone',
    type: 'indicator',
    name: 'OTE Zone (62-79%)',
    category: 'SMC',
    description: 'Optimal Trade Entry Fibonacci zone',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'inZone', name: 'Price in OTE', type: 'boolean', required: true },
      { id: 'direction', name: 'Direction', type: 'signal', required: true },
      { id: 'top', name: 'OTE Top (62%)', type: 'price', required: true },
      { id: 'mid', name: 'OTE Mid (70.5%)', type: 'price', required: true },
      { id: 'bottom', name: 'OTE Bottom (79%)', type: 'price', required: true },
      { id: 'equilibrium', name: 'Equilibrium (50%)', type: 'price', required: true }
    ],
    params: {},
    color: '#fbbf24',
    icon: 'Percent'
  },
  {
    id: 'premium_discount',
    type: 'indicator',
    name: 'Premium / Discount',
    category: 'SMC',
    description: 'Identifies premium (sell) and discount (buy) zones',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true },
      { id: 'price', name: 'Current Price', type: 'price', required: true }
    ],
    outputs: [
      { id: 'zone', name: 'Zone', type: 'signal', required: true },
      { id: 'equilibrium', name: 'Equilibrium', type: 'price', required: true }
    ],
    params: {},
    color: '#fbbf24',
    icon: 'Scale'
  },
  {
    id: 'liquidity',
    type: 'indicator',
    name: 'Liquidity Levels',
    category: 'SMC',
    description: 'Detects equal highs/lows, swing highs/lows, BSL/SSL',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'targetLong', name: 'Long Target', type: 'price', required: true },
      { id: 'targetShort', name: 'Short Target', type: 'price', required: true },
      { id: 'bsl', name: 'Buy Side Liquidity', type: 'price', required: true },
      { id: 'ssl', name: 'Sell Side Liquidity', type: 'price', required: true }
    ],
    params: { equalThresholdPct: 0.2 },
    color: '#c8ff5e',
    icon: 'Target'
  },
  {
    id: 'ema',
    type: 'indicator',
    name: 'EMA',
    category: 'Technical',
    description: 'Exponential Moving Average',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'value', name: 'EMA Value', type: 'price', required: true },
      { id: 'slope', name: 'Slope', type: 'number', required: true }
    ],
    params: { period: 20 },
    color: '#8b98a5',
    icon: 'LineChart'
  },
  {
    id: 'rsi',
    type: 'indicator',
    name: 'RSI',
    category: 'Technical',
    description: 'Relative Strength Index',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'value', name: 'RSI Value', type: 'number', required: true },
      { id: 'overbought', name: 'Overbought (>70)', type: 'boolean', required: true },
      { id: 'oversold', name: 'Oversold (<30)', type: 'boolean', required: true }
    ],
    params: { period: 14, obLevel: 70, osLevel: 30 },
    color: '#8b98a5',
    icon: 'Activity'
  },
  {
    id: 'atr',
    type: 'indicator',
    name: 'ATR',
    category: 'Technical',
    description: 'Average True Range for volatility',
    inputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true }
    ],
    outputs: [
      { id: 'value', name: 'ATR Value', type: 'number', required: true },
      { id: 'pct', name: 'ATR %', type: 'number', required: true }
    ],
    params: { period: 14 },
    color: '#8b98a5',
    icon: 'Waveform'
  },
  {
    id: 'and',
    type: 'logic',
    name: 'AND',
    category: 'Logic',
    description: 'All inputs must be true',
    inputs: [
      { id: 'a', name: 'A', type: 'boolean', required: true },
      { id: 'b', name: 'B', type: 'boolean', required: true },
      { id: 'c', name: 'C', type: 'boolean', required: false }
    ],
    outputs: [{ id: 'out', name: 'Result', type: 'boolean', required: true }],
    params: {},
    color: '#c8ff5e',
    icon: 'Square'
  },
  {
    id: 'or',
    type: 'logic',
    name: 'OR',
    category: 'Logic',
    description: 'Any input can be true',
    inputs: [
      { id: 'a', name: 'A', type: 'boolean', required: true },
      { id: 'b', name: 'B', type: 'boolean', required: true },
      { id: 'c', name: 'C', type: 'boolean', required: false }
    ],
    outputs: [{ id: 'out', name: 'Result', type: 'boolean', required: true }],
    params: {},
    color: '#c8ff5e',
    icon: 'Square'
  },
  {
    id: 'not',
    type: 'logic',
    name: 'NOT',
    category: 'Logic',
    description: 'Inverts boolean input',
    inputs: [{ id: 'in', name: 'Input', type: 'boolean', required: true }],
    outputs: [{ id: 'out', name: 'Result', type: 'boolean', required: true }],
    params: {},
    color: '#c8ff5e',
    icon: 'X'
  },
  {
    id: 'risk_calc',
    type: 'risk',
    name: 'Risk Calculator',
    category: 'Risk',
    description: 'Calculates position size from risk % and stop distance',
    inputs: [
      { id: 'entry', name: 'Entry', type: 'price', required: true },
      { id: 'stop', name: 'Stop Loss', type: 'price', required: true },
      { id: 'equity', name: 'Account Equity', type: 'number', required: true },
      { id: 'riskPct', name: 'Risk %', type: 'number', required: true }
    ],
    outputs: [
      { id: 'qty', name: 'Quantity', type: 'number', required: true },
      { id: 'notional', name: 'Notional', type: 'number', required: true },
      { id: 'rr', name: 'Risk:Reward', type: 'number', required: true }
    ],
    params: { target: 0 },
    color: '#fb7185',
    icon: 'Shield'
  },
  {
    id: 'entry_long',
    type: 'action',
    name: 'Enter Long',
    category: 'Execution',
    description: 'Places a long market order',
    inputs: [
      { id: 'trigger', name: 'Trigger', type: 'boolean', required: true },
      { id: 'qty', name: 'Quantity', type: 'number', required: true },
      { id: 'sl', name: 'Stop Loss', type: 'price', required: false },
      { id: 'tp', name: 'Take Profit', type: 'price', required: false }
    ],
    outputs: [{ id: 'filled', name: 'Filled', type: 'boolean', required: true }],
    params: { type: 'market', tag: 'strategy_long' },
    color: '#3ddc97',
    icon: 'LogIn'
  },
  {
    id: 'entry_short',
    type: 'action',
    name: 'Enter Short',
    category: 'Execution',
    description: 'Places a short market order',
    inputs: [
      { id: 'trigger', name: 'Trigger', type: 'boolean', required: true },
      { id: 'qty', name: 'Quantity', type: 'number', required: true },
      { id: 'sl', name: 'Stop Loss', type: 'price', required: false },
      { id: 'tp', name: 'Take Profit', type: 'price', required: false }
    ],
    outputs: [{ id: 'filled', name: 'Filled', type: 'boolean', required: true }],
    params: { type: 'market', tag: 'strategy_short' },
    color: '#fb7185',
    icon: 'LogOut'
  },
  {
    id: 'close_position',
    type: 'action',
    name: 'Close Position',
    category: 'Execution',
    description: 'Closes any open position for the symbol',
    inputs: [{ id: 'trigger', name: 'Trigger', type: 'boolean', required: true }],
    outputs: [{ id: 'closed', name: 'Closed', type: 'boolean', required: true }],
    params: {},
    color: '#8b98a5',
    icon: 'X'
  },
  {
    id: 'candle_data',
    type: 'input',
    name: 'Candle Data',
    category: 'Data',
    description: 'Provides OHLCV candle data',
    inputs: [],
    outputs: [
      { id: 'candles', name: 'Candles', type: 'any', required: true },
      { id: 'close', name: 'Close', type: 'price', required: true },
      { id: 'high', name: 'High', type: 'price', required: true },
      { id: 'low', name: 'Low', type: 'price', required: true },
      { id: 'volume', name: 'Volume', type: 'number', required: true }
    ],
    params: { lookback: 200 },
    color: '#6ea8fe',
    icon: 'Database'
  },
  {
    id: 'account_data',
    type: 'input',
    name: 'Account Data',
    category: 'Data',
    description: 'Provides account equity and balance',
    inputs: [],
    outputs: [
      { id: 'equity', name: 'Equity', type: 'number', required: true },
      { id: 'balance', name: 'Balance', type: 'number', required: true },
      { id: 'freeMargin', name: 'Free Margin', type: 'number', required: true }
    ],
    params: {},
    color: '#6ea8fe',
    icon: 'Wallet'
  }
]

export function getBlocksByCategory(): Record<string, StrategyBlock[]> {
  return BLOCK_LIBRARY.reduce((acc, block) => {
    if (!acc[block.category]) acc[block.category] = []
    acc[block.category].push(block)
    return acc
  }, {} as Record<string, StrategyBlock[]>)
}

export function validateGraph(graph: StrategyGraph): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  const blockIds = Object.keys(graph.blocks)

  for (const conn of graph.connections) {
    if (!blockIds.includes(conn.fromBlockId)) {
      errors.push(`Connection from unknown block: ${conn.fromBlockId}`)
    }
    if (!blockIds.includes(conn.toBlockId)) {
      errors.push(`Connection to unknown block: ${conn.toBlockId}`)
    }
    const fromBlock = graph.blocks[conn.fromBlockId]?.block
    const toBlock = graph.blocks[conn.toBlockId]?.block
    if (fromBlock && toBlock) {
      const fromPort = fromBlock.outputs.find(p => p.id === conn.fromPortId)
      const toPort = toBlock.inputs.find(p => p.id === conn.toPortId)
      if (!fromPort) errors.push(`Output port ${conn.fromPortId} not found on ${conn.fromBlockId}`)
      if (!toPort) errors.push(`Input port ${conn.toPortId} not found on ${conn.toBlockId}`)
      if (fromPort && toPort && fromPort.type !== toPort.type && fromPort.type !== 'any' && toPort.type !== 'any') {
        // Numeric ports are interchangeable, and a signal can drive a boolean
        // logic input (truthy when the signal is active).
        const numeric = (t: string) => t === 'number' || t === 'price'
        const signalish = (t: string) => t === 'signal' || t === 'boolean'
        const compatible =
          (numeric(fromPort.type) && numeric(toPort.type)) ||
          (signalish(fromPort.type) && signalish(toPort.type))
        if (!compatible) {
          errors.push(`Type mismatch: ${fromPort.type} -> ${toPort.type}`)
        }
      }
    }
  }

  const actionBlocks = blockIds.filter(id => graph.blocks[id].block.type === 'action')
  for (const id of actionBlocks) {
    const block = graph.blocks[id].block
    const hasTrigger = graph.connections.some(c => c.toBlockId === id && c.toPortId === 'trigger')
    if (!hasTrigger && block.inputs.some(p => p.id === 'trigger' && p.required)) {
      errors.push(`Action block ${id} missing required trigger connection`)
    }
  }

  return { valid: errors.length === 0, errors }
}


export const EXAMPLE_STRATEGIES: Record<string, StrategyGraph> = {
  'fvg_trend_follow': {
    blocks: {
      'data1': { block: BLOCK_LIBRARY.find(b => b.id === 'candle_data')!, params: { lookback: 200 } },
      'acc1': { block: BLOCK_LIBRARY.find(b => b.id === 'account_data')!, params: {} },
      'fvg1': { block: BLOCK_LIBRARY.find(b => b.id === 'fvg_bullish')!, params: { minSizePct: 0.1, requireDisplacement: true, maxAge: 50 } },
      'fvg2': { block: BLOCK_LIBRARY.find(b => b.id === 'fvg_bearish')!, params: { minSizePct: 0.1, requireDisplacement: true, maxAge: 50 } },
      'pd1': { block: BLOCK_LIBRARY.find(b => b.id === 'premium_discount')!, params: {} },
      'and1': { block: BLOCK_LIBRARY.find(b => b.id === 'and')!, params: {} },
      'and2': { block: BLOCK_LIBRARY.find(b => b.id === 'and')!, params: {} },
      'risk1': { block: BLOCK_LIBRARY.find(b => b.id === 'risk_calc')!, params: { riskPct: 0.5, target: 0 } },
      'entry1': { block: BLOCK_LIBRARY.find(b => b.id === 'entry_long')!, params: { type: 'market', tag: 'fvg_long' } },
      'entry2': { block: BLOCK_LIBRARY.find(b => b.id === 'entry_short')!, params: { type: 'market', tag: 'fvg_short' } }
    },
    connections: [
      { fromBlockId: 'data1', fromPortId: 'candles', toBlockId: 'fvg1', toPortId: 'candles' },
      { fromBlockId: 'data1', fromPortId: 'candles', toBlockId: 'fvg2', toPortId: 'candles' },
      { fromBlockId: 'data1', fromPortId: 'close', toBlockId: 'pd1', toPortId: 'price' },
      { fromBlockId: 'data1', fromPortId: 'candles', toBlockId: 'pd1', toPortId: 'candles' },
      { fromBlockId: 'fvg1', fromPortId: 'active', toBlockId: 'and1', toPortId: 'a' },
      { fromBlockId: 'pd1', fromPortId: 'zone', toBlockId: 'and1', toPortId: 'b' },
      { fromBlockId: 'and1', fromPortId: 'out', toBlockId: 'entry1', toPortId: 'trigger' },
      { fromBlockId: 'fvg1', fromPortId: 'mid', toBlockId: 'entry1', toPortId: 'sl' },
      { fromBlockId: 'fvg2', fromPortId: 'active', toBlockId: 'and2', toPortId: 'a' },
      { fromBlockId: 'pd1', fromPortId: 'zone', toBlockId: 'and2', toPortId: 'b' },
      { fromBlockId: 'and2', fromPortId: 'out', toBlockId: 'entry2', toPortId: 'trigger' },
      { fromBlockId: 'fvg2', fromPortId: 'mid', toBlockId: 'entry2', toPortId: 'sl' },
      { fromBlockId: 'acc1', fromPortId: 'equity', toBlockId: 'risk1', toPortId: 'equity' },
      { fromBlockId: 'fvg1', fromPortId: 'mid', toBlockId: 'risk1', toPortId: 'entry' },
      { fromBlockId: 'fvg1', fromPortId: 'bottom', toBlockId: 'risk1', toPortId: 'stop' },
      { fromBlockId: 'risk1', fromPortId: 'qty', toBlockId: 'entry1', toPortId: 'qty' },
      { fromBlockId: 'fvg2', fromPortId: 'mid', toBlockId: 'risk1', toPortId: 'entry' },
      { fromBlockId: 'fvg2', fromPortId: 'top', toBlockId: 'risk1', toPortId: 'stop' },
      { fromBlockId: 'risk1', fromPortId: 'qty', toBlockId: 'entry2', toPortId: 'qty' }
    ],
    metadata: {
      name: 'FVG Trend Follow',
      description: 'Buy bullish FVG in discount, sell bearish FVG in premium. Risk 0.5% per trade.',
      timeframe: '15m',
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
  }
}
export { graphToTypescript } from "./strategyCodeGen"
