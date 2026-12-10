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
        // Get user's strategies
        const strategies = await turso.execute({
          sql: `SELECT * FROM strategies WHERE user_id = ? ORDER BY updated_at DESC`,
          args: [userId],
        })
        res.status(200).json({ strategies: strategies.rows })
        break
      }

      case 'POST': {
        // Save a strategy
        const { name, description, graph, timeframe, symbols } = req.body
        const strategyId = crypto.randomUUID()
        
        await turso.execute({
          sql: `INSERT INTO strategies (id, user_id, name, description, graph, timeframe, symbols, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [strategyId, userId, name, description || '', JSON.stringify(graph), timeframe || '15m', JSON.stringify(symbols || []), Date.now(), Date.now()],
        })
        
        res.status(201).json({ id: strategyId })
        break
      }

      case 'PUT': {
        const { id, name, description, graph, timeframe, symbols } = req.body
        await turso.execute({
          sql: `UPDATE strategies SET name = ?, description = ?, graph = ?, timeframe = ?, symbols = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
          args: [name, description || '', JSON.stringify(graph), timeframe || '15m', JSON.stringify(symbols || []), Date.now(), id, userId],
        })
        res.status(200).json({ success: true })
        break
      }

      case 'DELETE': {
        const { id } = req.query
        await turso.execute({
          sql: `DELETE FROM strategies WHERE id = ? AND user_id = ?`,
          args: [id, userId],
        })
        res.status(200).json({ success: true })
        break
      }

      default:
        res.status(405).json({ error: 'Method not allowed' })
    }
  } catch (error) {
    console.error('Strategies error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
}