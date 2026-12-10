import { useState } from 'react'
import { Mail, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../state/AuthContext'
import PageHead from '../components/PageHead'
import { useApp } from '../state/AppContext'

export default function AuthPage() {
  const { login, register } = useAuth()
  const { toast } = useApp()
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    
    try {
      if (isLogin) {
        await login(email, password)
      } else {
        await register(email, password)
      }
      toast('success', isLogin ? 'Welcome back!' : 'Account created!')
    } catch (err: any) {
      setError(err.message || (isLogin ? 'Login failed' : 'Registration failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h2>{isLogin ? 'Welcome back' : 'Create account'}</h2>
          <p>{isLogin ? 'Sign in to access your workspace' : 'Start your paper trading journey'}</p>
        </div>

        {error && <div className="auth-error">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-with-icon">
              <User size={18} className="input-icon" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="input-with-icon">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={isLogin ? 'Enter password' : 'Min 8 characters'}
                required
                minLength={8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                disabled={submitting}
              />
              <button
                type="button"
                className="icon-btn password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn primary auth-submit" 
            disabled={submitting}
          >
            {submitting ? <Loader2 size={18} className="spin" /> : null}
            {isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
            <button 
              type="button" 
              className="text-link" 
              onClick={() => { setIsLogin(!isLogin); setError('') }}
            >
              {isLogin ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}