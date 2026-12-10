import { createClient } from '@libsql/client'
import { hashPassword, verifyPassword, createSession, verifySession } from '../lib/auth'

const turso = createClient({
  url: process.env.TURSO_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN!,
})

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Origin', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:5173')
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT')
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version')

  if (req.method === 'OPTIONS') {
    res.status(200).end()
    return
  }

  // Verify session
  const session = await verifySession(req)
  if (!session) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const userId = session.userId

  try {
    switch (req.method) {
      case 'GET': {
        // Get user's trades
        const trades = await turso.execute({
          sql: `SELECT * FROM trades WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
          args: [userId],
        })
        res.status(200).json({ trades: trades.rows })
        break
      }

      case 'POST': {
        // Record a trade
        const { symbol, side, qty, price, fee, pnl, status, strategyId, apiKeyId } = req.body
        const tradeId = crypto.randomUUID()
        
        await turso.execute({
          sql: `INSERT INTO trades (id, user_id, symbol, side, qty, price, fee, pnl, status, strategy_id, api_key_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [tradeId, userId, symbol, side, qty, price, fee, pnl || 0, status, strategyId || null, apiKeyId || null, Date.now()],
        })
        
        res.status(201).json({ id: tradeId })
        break
      }

      default:
        res.status(405).json({ error: 'Method not allowed' })
    }
  } catch (error) {
    console.error('Trades error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
}