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
        // Get user's API keys
        const keys = await turso.execute({
          sql: `SELECT id, exchange, name, permissions, is_active, created_at FROM api_keys WHERE user_id = ? AND is_active = 1`,
          args: [userId],
        })
        res.status(200).json({ keys: keys.rows })
        break
      }

      case 'POST': {
        // Add new API key (encrypted)
        const { exchange, name, apiKey, apiSecret, passphrase, permissions } = req.body
        const keyId = crypto.randomUUID()
        
        // In production: encrypt with user's key derived from password
        // For now, store as-is (implement encryption in lib/crypto.ts)
        await turso.execute({
          sql: `INSERT INTO api_keys (id, user_id, exchange, name, encrypted_key, encrypted_secret, passphrase, permissions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [keyId, userId, exchange, name, apiKey, apiSecret, passphrase || '', permissions || 'read,trade', Date.now()],
        })
        
        res.status(201).json({ id: keyId })
        break
      }

      case 'DELETE': {
        const { id } = req.query
        await turso.execute({
          sql: `UPDATE api_keys SET is_active = 0 WHERE id = ? AND user_id = ?`,
          args: [id, userId],
        })
        res.status(200).json({ success: true })
        break
      }

      default:
        res.status(405).json({ error: 'Method not allowed' })
    }
  } catch (error) {
    console.error('API Keys error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
}