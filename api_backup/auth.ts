import { createClient } from '@libsql/client'
import { hashPassword, verifyPassword, createSession, verifySession, setSessionCookie, clearSessionCookie } from '../lib/auth'

const turso = createClient({
  url: process.env.TURSO_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN!,
})

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Origin', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:5173')
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.status(200).end()
    return
  }

  if (req.method === 'GET') {
    // Get current user
    const session = await verifySession(req)
    if (!session) {
      res.status(401).json({ user: null })
      return
    }
    
    const user = await turso.execute({
      sql: `SELECT id, email, created_at FROM users WHERE id = ?`,
      args: [session.userId],
    })
    
    if (user.rows.length === 0) {
      res.status(401).json({ user: null })
      return
    }
    
    res.status(200).json({ user: user.rows[0] })
    return
  }

  if (req.method === 'POST') {
    const { action } = req.body
    
    if (action === 'register') {
      const { email, password } = req.body
      if (!email || !password || password.length < 8) {
        res.status(400).json({ error: 'Email and password (min 8 chars) required' })
        return
      }
      
      // Check if user exists
      const existing = await turso.execute({
        sql: `SELECT id FROM users WHERE email = ?`,
        args: [email.toLowerCase()],
      })
      
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'Email already registered' })
        return
      }
      
      const hashed = await hashPassword(password)
      const userId = crypto.randomUUID()
      
      await turso.execute({
        sql: `INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)`,
        args: [userId, email.toLowerCase(), hashed, Date.now()],
      })
      
      const token = await createSession(userId)
      setSessionCookie(res, token)
      
      res.status(201).json({ user: { id: userId, email } })
      return
    }
    
    if (action === 'login') {
      const { email, password } = req.body
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password required' })
        return
      }
      
      const user = await turso.execute({
        sql: `SELECT id, email, password_hash FROM users WHERE email = ?`,
        args: [email.toLowerCase()],
      })
      
      if (user.rows.length === 0 || !await verifyPassword(password, user.rows[0].password_hash)) {
        res.status(401).json({ error: 'Invalid credentials' })
        return
      }
      
      const token = await createSession(user.rows[0].id)
      setSessionCookie(res, token)
      
      res.status(200).json({ user: { id: user.rows[0].id, email: user.rows[0].email } })
      return
    }
    
    if (action === 'logout') {
      clearSessionCookie(res)
      res.status(200).json({ success: true })
      return
    }
    
    res.status(400).json({ error: 'Invalid action' })
    return
  }

  res.status(405).json({ error: 'Method not allowed' })
}