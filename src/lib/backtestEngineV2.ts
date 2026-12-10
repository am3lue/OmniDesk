import type { Candle, BacktestTrade, BacktestSummary } from '../types'
import { analyzeSymbol, type Setup, type MarketAnalysis } from './smc'
import { fetchKlines } from './priceFeed'
import { BLOCK_LIBRARY, type StrategyGraph, type BlockConnection, validateGraph } from './strategyBuilder'

export interface BacktestConfig {
  symbol: string
  timeframe: string
  startDate: number
  endDate: number
  initialEquity: number
  riskPerTrade: number
  feeBps: number
  slippageBps: number
  leverage: number
  maxPositionPct: number
  strategy: 'SMC_AUTO' | 'FVG_TREND' | 'OTE_PULLBACK' | 'CHOCH_REVERSAL' | 'PINE' | 'STRATEGY_BUILDER'
  pineScript?: string
  pineScriptName?: string
  strategyGraph?: StrategyGraph
}

export interface BacktestResult {
  config: BacktestConfig
  summary: BacktestSummary
  trades: BacktestTrade[]
  equityCurve: [number, number][]
  monthlyReturns: Record<string, number>
  drawdownCurve: [number, number][]
  analysis: MarketAnalysis[]
}

export interface WalkForwardWindow {
  trainStart: number
  trainEnd: number
  testStart: number
  testEnd: number
  result: BacktestResult
}

export interface Signal {
  action: 'buy' | 'sell' | 'close_long' | 'close_short' | 'none'
  price?: number
  stop?: number
  tp?: number
  reason: string
  strength: number
}

// Pine Script Parser and Executor
export class PineScriptExecutor {
  private script: string
  private variables: Map<string, any> = new Map()
  private functions: Map<string, Function> = new Map()
  private series: Map<string, number[]> = new Map()

  constructor(script: string) {
    this.script = script
    this.parse()
  }

  private parse() {
    const lines = this.script.split('\n')
    let inFunction = false
    let functionName = ''
    let functionParams: string[] = []
    let functionBody: string[] = []

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('//')) continue

      // Version declaration
      if (trimmed.startsWith('@version')) continue

      // Indicator/Strategy declaration
      if (trimmed.startsWith('indicator(') || trimmed.startsWith('strategy(')) {
        this.parseDeclaration(trimmed)
        continue
      }

      // Variable assignment
      const assignMatch = trimmed.match(/^(\w+)\s*=\s*(.+)$/)
      if (assignMatch && !inFunction) {
        const [, name, expr] = assignMatch
        this.variables.set(name, this.parseExpression(expr))
        continue
      }

      // Function definition
      const funcMatch = trimmed.match(/^(\w+)\(([^)]*)\)\s*=>/)
      if (funcMatch) {
        inFunction = true
        functionName = funcMatch[1]
        functionParams = funcMatch[2].split(',').map(p => p.trim()).filter(Boolean)
        functionBody = []
        continue
      }

      if (inFunction) {
        if (trimmed.startsWith('}') || trimmed === '') {
          inFunction = false
          this.functions.set(functionName, this.createFunction(functionParams, functionBody))
          continue
        }
        functionBody.push(trimmed)
        continue
      }

      // Plot/Alert/other statements
      // We'll handle these during execution
    }
  }

  private parseDeclaration(trimmed: string) {
    // Extract title, overlay, etc.
    const titleMatch = trimmed.match(/title\s*=\s*["']([^"']+)["']/)
    if (titleMatch) this.variables.set('__title', titleMatch[1])
  }

  private parseExpression(expr: string): any {
    // Simple expression parser for Pine-like syntax
    // This is a simplified version - in production you'd want a proper parser
    expr = expr.trim()
    
    // Handle ternary
    if (expr.includes('?')) {
      const [condition, rest] = expr.split('?')
      const [trueVal, falseVal] = rest.split(':')
      return { type: 'ternary', condition: this.parseExpression(condition), true: this.parseExpression(trueVal), false: this.parseExpression(falseVal) }
    }

    // Handle function calls
    const funcMatch = expr.match(/^(\w+)\(([^)]*)\)$/)
    if (funcMatch) {
      return { type: 'call', name: funcMatch[1], args: funcMatch[2].split(',').map(a => this.parseExpression(a.trim())) }
    }

    // Handle numbers
    if (/^-?\d+(\.\d+)?$/.test(expr)) return parseFloat(expr)
    
    // Handle strings
    if (expr.startsWith('"') || expr.startsWith("'")) return expr.slice(1, -1)

    // Handle variable references
    return { type: 'ref', name: expr }
  }

  private createFunction(params: string[], body: string[]): Function {
    // Create executable function from parsed body
    return (...args: any[]) => {
      const localVars = new Map<string, any>()
      params.forEach((p, i) => localVars.set(p, args[i]))
      
      for (const line of body) {
        // Execute each line
        // This is simplified - real implementation would be more complex
      }
      return localVars.get('result')
    }
  }

  // Built-in Pine functions
  private sma(source: number[], length: number): number[] {
    const result: number[] = []
    for (let i = 0; i < source.length; i++) {
      if (i < length - 1) { result.push(NaN); continue }
      const sum = source.slice(i - length + 1, i + 1).reduce((a, b) => a + b, 0)
      result.push(sum / length)
    }
    return result
  }

  private ema(source: number[], length: number): number[] {
    const result: number[] = []
    const k = 2 / (length + 1)
    let ema = source[0]
    for (let i = 0; i < source.length; i++) {
      if (i === 0) { result.push(source[0]); continue }
      ema = source[i] * k + ema * (1 - k)
      result.push(ema)
    }
    return result
  }

  private rsi(source: number[], length: number): number[] {
    const result: number[] = []
    for (let i = 0; i < source.length; i++) {
      if (i < length) { result.push(NaN); continue }
      let gains = 0, losses = 0
      for (let j = i - length + 1; j <= i; j++) {
        const diff = source[j] - source[j - 1]
        if (diff > 0) gains += diff
        else losses -= diff
      }
      const avgGain = gains / length
      const avgLoss = losses / length
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss
      result.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + rs))
    }
    return result
  }

  private atr(high: number[], low: number[], close: number[], length: number): number[] {
    const result: number[] = []
    for (let i = 0; i < high.length; i++) {
      if (i < length) { result.push(NaN); continue }
      let sum = 0
      for (let j = i - length + 1; j <= i; j++) {
        const tr = Math.max(high[j] - low[j], Math.abs(high[j] - close[j - 1]), Math.abs(low[j] - close[j - 1]))
        sum += tr
      }
      result.push(sum / length)
    }
    return result
  }

  execute(candles: Candle[]): Signal[] {
    const closes = candles.map(c => c.c)
    const highs = candles.map(c => c.h)
    const lows = candles.map(c => c.l)
    const opens = candles.map(c => c.o)
    const volumes = candles.map(c => c.v)

    // Pre-compute indicators
    const sma20 = this.sma(closes, 20)
    const sma50 = this.sma(closes, 50)
    const ema20 = this.ema(closes, 20)
    const ema50 = this.ema(closes, 50)
    const rsi14 = this.rsi(closes, 14)
    const atr14 = this.atr(highs, lows, closes, 14)

    const signals: Signal[] = []

    for (let i = 0; i < candles.length; i++) {
      // This is where the parsed script logic would execute
      // For now, we'll implement a basic signal based on common patterns
      
      // Example: EMA crossover
      if (i > 0 && !isNaN(ema20[i]) && !isNaN(ema50[i]) && !isNaN(ema20[i-1]) && !isNaN(ema50[i-1])) {
        const crossUp = ema20[i-1] <= ema50[i-1] && ema20[i] > ema50[i]
        const crossDown = ema20[i-1] >= ema50[i-1] && ema20[i] < ema50[i]
        
        if (crossUp) {
          signals.push({
            action: 'buy',
            price: closes[i],
            stop: closes[i] - atr14[i] * 2,
            tp: closes[i] + atr14[i] * 4,
            reason: 'EMA 20/50 cross up',
            strength: 0.7
          })
        } else if (crossDown) {
          signals.push({
            action: 'sell',
            price: closes[i],
            stop: closes[i] + atr14[i] * 2,
            tp: closes[i] - atr14[i] * 4,
            reason: 'EMA 20/50 cross down',
            strength: 0.7
          })
        }
      }

      // RSI oversold/overbought
      if (!isNaN(rsi14[i])) {
        if (rsi14[i] < 30 && (i === 0 || rsi14[i-1] >= 30)) {
          signals.push({
            action: 'buy',
            price: closes[i],
            stop: closes[i] - atr14[i] * 1.5,
            tp: closes[i] + atr14[i] * 3,
            reason: 'RSI oversold',
            strength: 0.6
          })
        } else if (rsi14[i] > 70 && (i === 0 || rsi14[i-1] <= 70)) {
          signals.push({
            action: 'sell',
            price: closes[i],
            stop: closes[i] + atr14[i] * 1.5,
            tp: closes[i] - atr14[i] * 3,
            reason: 'RSI overbought',
            strength: 0.6
          })
        }
      }
    }

    return signals
  }
}

// Strategy Graph Executor
export class StrategyGraphExecutor {
  private graph: StrategyGraph
  private blockOutputs: Map<string, Map<string, any[]>> = new Map()

  constructor(graph: StrategyGraph) {
    this.graph = graph
  }

  execute(candles: Candle[], equity: number): Signal[] {
    const signals: Signal[] = []
    const n = candles.length
    
    // Initialize block outputs
    for (const [blockId, { block }] of Object.entries(this.graph.blocks)) {
      this.blockOutputs.set(blockId, new Map())
      for (const output of block.outputs) {
        this.blockOutputs.get(blockId)!.set(output.id, new Array(n).fill(null))
      }
    }

    // Topological sort of blocks (simplified - assumes no cycles)
    const executionOrder = this.getExecutionOrder()

    for (let i = 0; i < n; i++) {
      // Execute each block in order
      for (const blockId of executionOrder) {
        const { block, params } = this.graph.blocks[blockId]
        const result = this.executeBlock(block, params, candles, i, equity)
        
        // Store outputs
        if (result) {
          for (const [portId, value] of Object.entries(result)) {
            const outputArray = this.blockOutputs.get(blockId)?.get(portId)
            if (outputArray) outputArray[i] = value
          }
        }
      }

      // Check for entry/exit signals from action blocks
      for (const [blockId, { block }] of Object.entries(this.graph.blocks)) {
        if (block.type === 'action') {
          const trigger = this.blockOutputs.get(blockId)?.get('trigger')?.[i]
          if (trigger) {
            const qty = this.blockOutputs.get(blockId)?.get('qty')?.[i] || 0
            const sl = this.blockOutputs.get(blockId)?.get('sl')?.[i]
            const tp = this.blockOutputs.get(blockId)?.get('tp')?.[i]
            
            signals.push({
              action: block.id === 'entry_long' ? 'buy' : block.id === 'entry_short' ? 'sell' : 'close_long',
              price: candles[i].c,
              stop: sl,
              tp,
              reason: `Strategy: ${block.name}`,
              strength: 0.8
            })
          }
        }
      }
    }

    return signals
  }

  private getExecutionOrder(): string[] {
    // Simple topological sort
    const visited = new Set<string>()
    const order: string[] = []
    
    const visit = (blockId: string) => {
      if (visited.has(blockId)) return
      visited.add(blockId)
      
      // Visit dependencies first
      const { block } = this.graph.blocks[blockId]
      for (const input of block.inputs) {
        const conn = this.graph.connections.find(c => c.toBlockId === blockId && c.toPortId === input.id)
        if (conn) visit(conn.fromBlockId)
      }
      
      order.push(blockId)
    }

    for (const blockId of Object.keys(this.graph.blocks)) {
      visit(blockId)
    }

    return order
  }

  private executeBlock(block: any, params: Record<string, any>, candles: Candle[], index: number, equity: number): Record<string, any> {
    // Get input values from connections
    const inputs: Record<string, any> = {}
    for (const input of block.inputs) {
      const conn = this.graph.connections.find(c => c.toBlockId === block.id && c.toPortId === input.id)
      if (conn) {
        const sourceOutput = this.blockOutputs.get(conn.fromBlockId)?.get(conn.fromPortId)
        inputs[input.id] = sourceOutput?.[index]
      } else if (params[input.id] !== undefined) {
        inputs[input.id] = params[input.id]
      }
    }

    const current = candles[index]
    const price = current.c

    switch (block.id) {
      case 'candle_data':
        return { candles: candles.slice(0, index + 1), close: price, high: current.h, low: current.l, volume: current.v }
      
      case 'account_data':
        return { equity, balance: equity, freeMargin: equity }
      
      case 'price_above':
        return { out: price > (inputs.level ?? params.level) }
      
      case 'price_below':
        return { out: price < (inputs.level ?? params.level) }
      
      case 'fvg_bullish':
        // Simplified - would need actual FVG detection
        return { active: false, mid: 0, top: 0, bottom: 0 }
      
      case 'fvg_bearish':
        return { active: false, mid: 0, top: 0, bottom: 0 }
      
      case 'choch':
        return { bullish: false, bearish: false, mss: false, level: 0 }
      
      case 'bos':
        return { bullish: false, bearish: false, level: 0 }
      
      case 'premium_discount':
        // Simplified
        return { zone: 'equilibrium', equilibrium: price }
      
      case 'and':
        return { out: (inputs.a ?? false) && (inputs.b ?? false) && (inputs.c ?? true) }
      
      case 'or':
        return { out: (inputs.a ?? false) || (inputs.b ?? false) || (inputs.c ?? false) }
      
      case 'not':
        return { out: !(inputs.in ?? false) }
      
      case 'risk_calc':
        const entry = inputs.entry ?? 0
        const stop = inputs.stop ?? 0
        const eq = inputs.equity ?? equity
        const risk = inputs.riskPct ?? params.riskPct ?? 1
        const riskAmt = eq * risk / 100
        const dist = Math.abs(entry - stop)
        const qty = dist > 0 ? riskAmt / dist : 0
        return { qty, notional: qty * entry, rr: params.target && entry ? Math.abs(params.target - entry) / dist : 0 }
      
      case 'entry_long':
        if (inputs.trigger) return { filled: true, action: 'buy' }
        return { filled: false }
      
      case 'entry_short':
        if (inputs.trigger) return { filled: true, action: 'sell' }
        return { filled: false }
      
      case 'close_position':
        if (inputs.trigger) return { closed: true }
        return { closed: false }
    }

    return {}
  }
}

// Main backtest function
function simulateFill(
  price: number,
  side: 'long' | 'short',
  slippageBps: number,
  feeBps: number,
  notional: number
): { fillPrice: number; fee: number } {
  const slip = (slippageBps / 10000) * (side === 'long' ? 1 : -1)
  const fillPrice = price * (1 + slip)
  const fee = (notional * feeBps) / 10000
  return { fillPrice, fee }
}

function calculatePositionSize(
  equity: number,
  riskPct: number,
  entry: number,
  stop: number,
  leverage: number,
  maxPositionPct: number
): number {
  const riskAmt = equity * (riskPct / 100)
  const dist = Math.abs(entry - stop)
  if (dist <= 0) return 0
  const qty = riskAmt / dist
  const notional = qty * entry
  const maxNotional = equity * (maxPositionPct / 100) * leverage
  return Math.min(qty, maxNotional / entry)
}

export async function runBacktest(config: BacktestConfig): Promise<BacktestResult> {
  const candles = await fetchKlines(config.symbol, config.timeframe, 2000, 'auto')
  const filtered = candles.filter(c => c.t >= config.startDate && c.t <= config.endDate)
  if (filtered.length < 100) throw new Error('Insufficient data for backtest')

  let equity = config.initialEquity
  let position: { side: 'long' | 'short'; entry: number; qty: number; stop: number; tp?: number; entryTime: number } | null = null
  const trades: BacktestTrade[] = []
  const equityCurve: [number, number][] = [[filtered[0].t, config.initialEquity]]
  const monthlyReturns: Record<string, number> = {}
  let monthStartEquity = config.initialEquity
  let currentMonth = new Date(filtered[0].t).getMonth()

  // Initialize strategy executor
  let pineExecutor: PineScriptExecutor | null = null
  let strategyExecutor: StrategyGraphExecutor | null = null

  if (config.strategy === 'PINE' && config.pineScript) {
    pineExecutor = new PineScriptExecutor(config.pineScript)
  } else if (config.strategy === 'STRATEGY_BUILDER' && config.strategyGraph) {
    const validation = validateGraph(config.strategyGraph)
    if (!validation.valid) throw new Error(`Invalid strategy: ${validation.errors.join(', ')}`)
    strategyExecutor = new StrategyGraphExecutor(config.strategyGraph)
  }

  // Generate all signals upfront
  let allSignals: Signal[] = []
  if (pineExecutor) {
    allSignals = pineExecutor.execute(filtered)
  } else if (strategyExecutor) {
    allSignals = strategyExecutor.execute(filtered, config.initialEquity)
  } else if (config.strategy !== 'PINE' && config.strategy !== 'STRATEGY_BUILDER') {
    // Use existing SMC analysis for built-in strategies
    for (let i = 50; i < filtered.length; i++) {
      const lookback = filtered.slice(Math.max(0, i - 500), i + 1)
      const analysis = analyzeSymbol(config.symbol, config.timeframe, lookback, filtered[i].c)
      for (const setup of analysis.setups) {
        if (setup.confidence >= 0.65 && setup.riskReward >= 1.5) {
          allSignals.push({
            action: setup.direction === 'long' ? 'buy' : 'sell',
            price: setup.entryPrice,
            stop: setup.stopLoss,
            tp: setup.targets[0],
            reason: `${setup.type}: ${setup.confluence.join(', ')}`,
            strength: setup.confidence
          })
        }
      }
    }
  }

  // Group signals by bar index
  const signalsByIndex = new Map<number, Signal[]>()
  // For simplicity, we'll match signals to nearest bar
  // In practice, you'd want more sophisticated matching

  for (let i = 50; i < filtered.length; i++) {
    const c = filtered[i]
    const date = new Date(c.t)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

    if (date.getMonth() !== currentMonth) {
      monthlyReturns[monthKey] = ((equity - monthStartEquity) / monthStartEquity) * 100
      monthStartEquity = equity
      currentMonth = date.getMonth()
    }

    // Handle position management
    if (position) {
      let exitPrice: number | null = null
      let exitReason: BacktestTrade['exitReason'] = 'signal'

      if (position.side === 'long') {
        if (c.l <= position.stop) exitPrice = position.stop
        else if (position.tp && c.h >= position.tp) exitPrice = position.tp
      } else {
        if (c.h >= position.stop) exitPrice = position.stop
        else if (position.tp && c.l <= position.tp) exitPrice = position.tp
      }

      // Check for opposing signals
      // ... (similar to existing logic)

      if (exitPrice) {
        const pnl = (exitPrice - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
        const fee = (exitPrice * position.qty * config.feeBps) / 10000
        const netPnl = pnl - fee

        equity += netPnl

        trades.push({
          side: position.side === 'long' ? 1 : -1,
          entryBar: 0,
          exitBar: i,
          entry: position.entry,
          exit: exitPrice,
          qty: position.qty,
          pnl: netPnl,
          r: position.stop ? Math.abs(netPnl) / Math.abs(position.entry - position.stop) * position.qty : 0,
          entryTime: position.entryTime,
          exitTime: c.t,
          exitReason
        })

        position = null
      }
    }

    // Check for new entry signals
    if (!position && allSignals.length > 0) {
      // Find signal for this bar (simplified matching)
      const signal = allSignals.find(s => 
        // Match signal price to current bar (within 0.1%)
        Math.abs(s.price! - c.c) / c.c < 0.001
      )
      
      if (signal && (signal.action === 'buy' || signal.action === 'sell')) {
        const side = signal.action === 'buy' ? 'long' : 'short'
        const entry = signal.price || c.c
        const stop = signal.stop || (side === 'long' ? entry * 0.98 : entry * 1.02)
        const tp = signal.tp || (side === 'long' ? entry * 1.04 : entry * 0.96)
        
        const qty = calculatePositionSize(equity, config.riskPerTrade, entry, stop, config.leverage, config.maxPositionPct)
        if (qty > 0) {
          const { fillPrice, fee } = simulateFill(entry, side, config.slippageBps, config.feeBps, qty * entry)
          equity -= fee
          position = { side, entry: fillPrice, qty, stop, tp, entryTime: c.t }
        }
      }
    }

    const unrealized = position
      ? (c.c - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
      : 0
    equityCurve.push([c.t, equity + unrealized])
  }

  if (position) {
    const lastCandle = filtered[filtered.length - 1]
    const pnl = (lastCandle.c - position.entry) * position.qty * (position.side === 'long' ? 1 : -1)
    const fee = (lastCandle.c * position.qty * config.feeBps) / 10000
    equity += pnl - fee
    trades.push({
      side: position.side === 'long' ? 1 : -1,
      entryBar: 0,
      exitBar: filtered.length - 1,
      entry: position.entry,
      exit: lastCandle.c,
      qty: position.qty,
      pnl: pnl - fee,
      r: Math.abs(pnl) / Math.abs(position.entry - position.stop) * position.qty,
      entryTime: position.entryTime,
      exitTime: lastCandle.t,
      exitReason: 'eod'
    })
  }

  const date = new Date(filtered[filtered.length - 1].t)
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  monthlyReturns[monthKey] = ((equity - monthStartEquity) / monthStartEquity) * 100

  const wins = trades.filter(t => t.pnl > 0).length
  const losses = trades.filter(t => t.pnl <= 0).length
  const grossProfit = trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0)
  const grossLoss = Math.abs(trades.filter(t => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0))

  let peak = config.initialEquity
  let maxDd = 0
  const drawdownCurve: [number, number][] = []
  for (const [t, eq] of equityCurve) {
    if (eq > peak) peak = eq
    const dd = ((peak - eq) / peak) * 100
    if (dd > maxDd) maxDd = dd
    drawdownCurve.push([t, dd])
  }

  const rValues = trades.map(t => t.r).filter(r => r > 0)
  const avgWin = wins > 0 ? trades.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0) / wins : 0
  const avgLoss = losses > 0 ? Math.abs(trades.filter(t => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0) / losses) : 0

  return {
    config,
    summary: {
      trades: trades.length,
      wins,
      losses,
      winRate: trades.length ? (wins / trades.length) * 100 : 0,
      pf: grossLoss > 0 ? grossProfit / grossLoss : 0,
      net: equity - config.initialEquity,
      retPct: ((equity - config.initialEquity) / config.initialEquity) * 100,
      expectancyR: rValues.length ? rValues.reduce((a, b) => a + b, 0) / rValues.length : 0,
      avgWin,
      avgLoss,
      maxDdPct: maxDd,
      bestR: rValues.length ? Math.max(...rValues) : 0,
      worstR: rValues.length ? Math.min(...rValues) : 0,
      longPnl: trades.filter(t => t.side === 1).reduce((s, t) => s + t.pnl, 0),
      shortPnl: trades.filter(t => t.side === -1).reduce((s, t) => s + t.pnl, 0),
      finalEquity: equity
    },
    trades,
    equityCurve,
    monthlyReturns,
    drawdownCurve,
    analysis: []
  }
}

export async function runWalkForward(
  config: BacktestConfig,
  windowMonths = 6,
  stepMonths = 3
): Promise<WalkForwardWindow[]> {
  const candles = await fetchKlines(config.symbol, config.timeframe, 2000, 'auto')
  const start = candles[0].t
  const end = candles[candles.length - 1].t
  const windowMs = windowMonths * 30 * 24 * 60 * 60 * 1000
  const stepMs = stepMonths * 30 * 24 * 60 * 60 * 1000

  const windows: WalkForwardWindow[] = []
  let trainStart = start
  let trainEnd = trainStart + windowMs

  while (trainEnd + stepMs < end) {
    const testStart = trainEnd
    const testEnd = Math.min(testStart + stepMs, end)

    const windowConfig = { ...config, startDate: trainStart, endDate: testEnd }
    const result = await runBacktest(windowConfig)

    windows.push({
      trainStart,
      trainEnd,
      testStart,
      testEnd,
      result
    })

    trainStart += stepMs
    trainEnd += stepMs
  }

  return windows
}

export function monteCarloSimulation(
  trades: BacktestTrade[],
  runs = 1000,
  initialEquity = 10000
): { equityCurves: number[][]; percentile5: number[]; percentile50: number[]; percentile95: number[]; ruinProbability: number } {
  const pnls = trades.map(t => t.pnl)
  const curves: number[][] = []
  let ruinCount = 0

  for (let r = 0; r < runs; r++) {
    let equity = initialEquity
    const curve = [equity]
    const shuffled = [...pnls].sort(() => Math.random() - 0.5)
    for (const pnl of shuffled) {
      equity += pnl
      curve.push(equity)
      if (equity <= initialEquity * 0.1) ruinCount++
    }
    curves.push(curve)
  }

  const maxLen = Math.max(...curves.map(c => c.length))
  const percentile5: number[] = []
  const percentile50: number[] = []
  const percentile95: number[] = []

  for (let i = 0; i < maxLen; i++) {
    const vals = curves.map(c => c[i] ?? c[c.length - 1]).sort((a, b) => a - b)
    percentile5.push(vals[Math.floor(vals.length * 0.05)])
    percentile50.push(vals[Math.floor(vals.length * 0.5)])
    percentile95.push(vals[Math.floor(vals.length * 0.95)])
  }

  return {
    equityCurves: curves,
    percentile5,
    percentile50,
    percentile95,
    ruinProbability: ruinCount / runs
  }
}