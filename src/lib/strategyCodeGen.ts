// @ts-nocheck
import type { StrategyGraph } from './strategyBuilder'
import { BLOCK_LIBRARY } from './strategyBuilder'

export function graphToTypescript(graph: StrategyGraph): string {
  let code = `// Generated Strategy: ${graph.metadata.name}\n// ${graph.metadata.description}\n\n`
  code += `interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }\n\n`
  code += `function runStrategy(candles: Candle[], equity: number): { action: 'long' | 'short' | 'close' | 'none'; entry?: number; sl?: number; tp?: number; qty?: number } {\n`
  code += `  const current = candles[candles.length - 1]\n`
  code += `  const price = current.c\n\n`

  // Build dependency order (topological sort)
  const blockIds = Object.keys(graph.blocks)
  const visited = new Set<string>()
  const order: string[] = []

  function visit(blockId: string) {
    if (visited.has(blockId)) return
    visited.add(blockId)
    const { block } = graph.blocks[blockId]
    for (const input of block.inputs) {
      const conn = graph.connections.find((c) => c.toBlockId === blockId && c.toPortId === input.id)
      if (conn) visit(conn.fromBlockId)
    }
    order.push(blockId)
  }

  for (const blockId of blockIds) visit(blockId)

  // Generate variable declarations for each block's outputs
  for (const blockId of order) {
    const { block, params } = graph.blocks[blockId]
    const outputNames = block.outputs.map(o => o.id).join(', ')
    code += `  let ${blockId}_out = { ${outputNames} }\n`
  }

  code += `\n`

  // Generate execution logic for each block in dependency order
  for (const blockId of order) {
    const { block, params } = graph.blocks[blockId]

    // Build input value expressions
    const inputExprs: Record<string, string> = {}
    for (const input of block.inputs) {
      const conn = graph.connections.find((c) => c.toBlockId === blockId && c.toPortId === input.id)
      if (conn) {
        inputExprs[input.id] = `${conn.fromBlockId}_out.${conn.fromPortId}`
      } else if (params[input.id] !== undefined) {
        const val = params[input.id]
        inputExprs[input.id] = typeof val === 'string' ? `"${val}"` : String(val)
      } else {
        inputExprs[input.id] = 'undefined'
      }
    }

    // Generate block execution
    code += `  // ${block.name} (${block.id})\n`
    const outputs = block.outputs.map(o => o.id).join(', ')
    code += `  { ${outputs} } = (() => {\n`

    const paramLines = Object.entries(params).map(([k, v]) => `    const ${k} = ${typeof v === 'string' ? JSON.stringify(v) : v}`)
    if (paramLines.length) code += paramLines.join('\n') + '\n'

    const inputLines = Object.entries(inputExprs).map(([k, v]) => `    const ${k} = ${v}`)
    if (inputLines.length) code += inputLines.join('\n') + '\n'

    // Generate block logic
    switch (block.id) {
      case 'candle_data':
        code += `    return { candles, close: price, high: current.h, low: current.l, volume: current.v }\n`
        break
      case 'account_data':
        code += `    return { equity, balance: equity, freeMargin: equity }\n`
        break
      case 'price_above':
        code += `    return { out: price > (level ?? params.level) }\n`
        break
      case 'price_below':
        code += `    return { out: price < (level ?? params.level) }\n`
        break
      case 'fvg_bullish':
        code += `    // FVG detection requires historical candle analysis - placeholder\n    return { active: false, mid: 0, top: 0, bottom: 0 }\n`
        break
      case 'fvg_bearish':
        code += `    // FVG detection requires historical candle analysis - placeholder\n    return { active: false, mid: 0, top: 0, bottom: 0 }\n`
        break
      case 'ifvg':
        code += `    // IFVG detection requires historical candle analysis - placeholder\n    return { active: false, direction: 'none', mid: 0, originalType: 'none' }\n`
        break
      case 'choch':
        code += `    // CHoCH/MSS detection requires historical candle analysis - placeholder\n    return { bullish: false, bearish: false, mss: false, level: 0 }\n`
        break
      case 'bos':
        code += `    // BOS detection requires historical candle analysis - placeholder\n    return { bullish: false, bearish: false, level: 0 }\n`
        break
      case 'ote_zone':
        code += `    // OTE zone calculation requires swing detection - placeholder\n    return { inZone: false, direction: 'none', top: 0, mid: 0, bottom: 0, equilibrium: 0 }\n`
        break
      case 'premium_discount':
        code += `    // Premium/Discount requires range detection - placeholder\n    return { zone: 'equilibrium', equilibrium: 0 }\n`
        break
      case 'liquidity':
        code += `    // Liquidity levels require swing detection - placeholder\n    return { targetLong: 0, targetShort: 0, bsl: 0, ssl: 0 }\n`
        break
      case 'ema':
        code += `    // EMA calculation requires historical data - placeholder\n    return { value: 0, slope: 0 }\n`
        break
      case 'rsi':
        code += `    // RSI calculation requires historical data - placeholder\n    return { value: 50, overbought: false, oversold: false }\n`
        break
      case 'atr':
        code += `    // ATR calculation requires historical data - placeholder\n    return { value: 0, pct: 0 }\n`
        break
      case 'and':
        code += `    return { out: (a ?? false) && (b ?? false) && (c ?? true) }\n`
        break
      case 'or':
        code += `    return { out: (a ?? false) || (b ?? false) || (c ?? false) }\n`
        break
      case 'not':
        code += `    return { out: !(in ?? false) }\n`
        break
      case 'risk_calc':
        code += `    const entry = entry ?? 0\n`
        code += `    const stop = stop ?? 0\n`
        code += `    const eq = equity ?? equity\n`
        code += `    const risk = riskPct ?? params.riskPct ?? 1\n`
        code += `    const riskAmt = eq * risk / 100\n`
        code += `    const dist = Math.abs(entry - stop)\n`
        code += `    const qty = dist > 0 ? riskAmt / dist : 0\n`
        code += `    return { qty, notional: qty * entry, rr: params.target && entry ? Math.abs(params.target - entry) / dist : 0 }\n`
        break
      case 'entry_long':
        code += `    if (trigger) return { filled: true, action: 'long' as const, entry: qty ? price : 0, sl, tp }\n`
        code += `    else return { filled: false }\n`
        break
      case 'entry_short':
        code += `    if (trigger) return { filled: true, action: 'short' as const, entry: qty ? price : 0, sl, tp }\n`
        code += `    else return { filled: false }\n`
        break
      case 'close_position':
        code += `    return { closed: trigger ?? false }\n`
        break
      default:
        code += `    return { ${outputs} }\n`
    }

    code += `  })()\n\n`
  }

  // Determine final action from entry blocks
  const entryBlocks = blockIds.filter(id => graph.blocks[id].block.type === 'action' && 
    (graph.blocks[id].block.id === 'entry_long' || graph.blocks[id].block.id === 'entry_short'))
  
  if (entryBlocks.length > 0) {
    code += `  // Determine final action\n`
    for (const blockId of entryBlocks) {
      const block = graph.blocks[blockId].block
      if (block.id === 'entry_long') {
        code += `  if (${blockId}_out.filled) return { action: 'long', entry: ${blockId}_out.entry, sl: ${blockId}_out.sl, tp: ${blockId}_out.tp, qty: ${blockId}_out.qty }\n`
      } else if (block.id === 'entry_short') {
        code += `  if (${blockId}_out.filled) return { action: 'short', entry: ${blockId}_out.entry, sl: ${blockId}_out.sl, tp: ${blockId}_out.tp, qty: ${blockId}_out.qty }\n`
      }
    }
    code += `  if (${entryBlocks.map(b => `${b}_out.closed`).join(' || ')}) return { action: 'close' }\n`
  }

  code += `  return { action: 'none' }\n`
  code += `}\n`

  return code
}