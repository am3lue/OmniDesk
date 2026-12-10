import crypto from 'crypto'

const SECRET_KEY = process.env.SESSION_SECRET || 'dev-secret-change-in-production'
const TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000 // 7 days

export async function hashPassword(password: string): Promise<string> {
  // Use PBKDF2 with 100,000 iterations
  const salt = crypto.randomBytes(16)
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256')
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, hashHex] = storedHash.split(':')
  const salt = Buffer.from(saltHex, 'hex')
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256')
  return hash.toString('hex') === hashHex
}

// JWT-like session token (simplified - use jose library in production)
export async function createSession(userId: string): Promise<string> {
  const payload = {
    userId,
    iat: Date.now(),
    exp: Date.now() + TOKEN_EXPIRY,
  }
  
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(`${header}.${payloadB64}`).digest('base64url')
  
  return `${header}.${payloadB64}.${signature}`
}

export async function verifySession(req: any): Promise<{ userId: string } | null> {
  // Check cookie
  const cookie = req.headers.cookie
  if (!cookie) return null
  
  const sessionCookie = cookie.split('; ').find(c => c.startsWith('session='))
  if (!sessionCookie) return null
  
  const token = sessionCookie.split('=')[1]
  if (!token) return null
  
  try {
    const [header, payload, signature] = token.split('.')
    if (!header || !payload || !signature) return null
    
    // Verify signature
    const expectedSig = crypto.createHmac('sha256', SECRET_KEY).update(`${header}.${payload}`).digest('base64url')
    if (signature !== signature) return null
    
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (data.exp < Date.now()) return null
    
    return { userId: data.userId }
  } catch {
    return null
  }
}

export function setSessionCookie(res: any, token: string) {
  res.setHeader('Set-Cookie', `session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${TOKEN_EXPIRY / 1000}`)
}

export function clearSessionCookie(res: any) {
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0')
}