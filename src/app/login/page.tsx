'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/AuthContext'

function LoginForm() {
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ username?: boolean; password?: boolean }>({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { refresh } = useAuth()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError('')
    const errs: { username?: boolean; password?: boolean } = {}
    if (!username.trim()) errs.username = true
    if (!password.trim()) errs.password = true
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok || data.status !== 1) {
        setApiError(data.message || 'Invalid credentials')
        return
      }
      await refresh()
      const nextUrl = searchParams.get('next') || '/'
      router.push(nextUrl)
      router.refresh()
    } catch {
      setApiError('Unable to reach authentication server.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={styles.bgLogin}>
      <div style={styles.middleLogin}>
        <div style={styles.loginRs}>
          <div style={styles.logoLogin}>
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 160 }} />
          </div>
          <h2 style={styles.heading}>Welcome back</h2>

          {apiError && (
            <div className="alert alert-danger py-2 small" role="alert">
              {apiError}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 16 }}>
              <label style={styles.label}>User Name</label>
              <div style={styles.userInput}>
                <i className="bi bi-person" style={styles.iconLeft}></i>
                <input
                  type="text"
                  placeholder="Enter User Name or Email"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setErrors((p) => ({ ...p, username: false }))
                  }}
                  style={{ ...styles.input, borderColor: errors.username ? 'red' : '#fac1c3' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={styles.label}>Password</label>
              <div style={styles.userInput}>
                <i className="bi bi-lock" style={styles.iconLeft}></i>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setErrors((p) => ({ ...p, password: false }))
                  }}
                  style={{ ...styles.input, borderColor: errors.password ? 'red' : '#fac1c3' }}
                />
                <span
                  onClick={() => setShowPassword((p) => !p)}
                  style={styles.iconRight}
                  title={showPassword ? 'Hide' : 'Show'}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </span>
              </div>
            </div>

            <div style={{ marginBottom: 4 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  style={{ width: 15, height: 15, accentColor: '#ed1c24', cursor: 'pointer' }}
                />
                Remember Me
              </label>
            </div>

            <button type="submit" disabled={submitting} style={styles.loginBtn}>
              {submitting ? 'Signing in...' : 'Login'}
            </button>

            <div className="d-flex justify-content-between align-items-center mt-2">
              <Link href="/vendor/login" className="small text-muted text-decoration-none">
                Vendor Portal
              </Link>
              <Link href="/forgot-password" style={styles.forgotLink}>
                <b>Forgot Password?</b>
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-5 text-center">Loading...</div>}>
      <LoginForm />
    </Suspense>
  )
}

const styles: Record<string, React.CSSProperties> = {
  bgLogin: {
    display: 'flex',
    minHeight: '100vh',
    alignItems: 'center',
    backgroundImage: 'url(/login_bg.png)',
    backgroundPosition: 'right center',
    backgroundSize: 'cover',
    backgroundRepeat: 'no-repeat',
  },
  middleLogin: {
    width: '50%',
    marginLeft: 'auto',
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loginRs: {
    background: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    maxWidth: 420,
    width: '100%',
    padding: 28,
    boxShadow: '0 8px 30px rgba(0,0,0,0.06)',
  },
  logoLogin: {
    textAlign: 'center',
    paddingBottom: 12,
    marginBottom: 12,
  },
  heading: {
    textAlign: 'center',
    marginBottom: 24,
    fontSize: 26,
    fontWeight: 600,
    color: '#1a1a1a',
  },
  label: {
    display: 'block',
    marginBottom: 6,
    fontWeight: 500,
    fontSize: 14,
    color: '#000',
  },
  userInput: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  input: {
    width: '100%',
    padding: '10px 44px',
    border: '1px solid #fac1c3',
    borderRadius: 8,
    fontSize: 14,
    outline: 'none',
    background: '#fff',
    color: '#1a1a1a',
  },
  iconLeft: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: '#c3c3c3',
    fontSize: 14,
    zIndex: 2,
    width: 24,
    textAlign: 'center',
  },
  iconRight: {
    position: 'absolute',
    right: 1,
    top: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    borderLeft: '1px solid #fac1c3',
    color: '#c3c3c3',
    cursor: 'pointer',
    fontSize: 14,
  },
  loginBtn: {
    display: 'block',
    width: '100%',
    padding: '12px 30px',
    marginTop: 20,
    marginBottom: 10,
    background: '#333',
    color: '#fff',
    border: 'none',
    borderRadius: 5,
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
  },
  forgotLink: {
    color: '#000',
    fontSize: 13,
    textDecoration: 'none',
  },
}
