'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'
import { useAuth } from '@/components/AuthContext'
import GlenmarkLoader from '@/components/GlenmarkLoader'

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
      toast.error('Please enter username and password.')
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
        const msg = data.message || 'Invalid credentials'
        setApiError(msg)
        toast.error(msg)
        return
      }
      await refresh()
      toast.success('Login successful!')
      const nextUrl = searchParams.get('next') || '/'
      router.replace(nextUrl)
    } catch {
      const msg = 'Unable to reach authentication server.'
      setApiError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={styles.bgLogin}>
      <div style={styles.middleLogin}>
        <img src="/assets/images/a01.png" alt="" style={{ ...styles.floatIcon, top: '14%', left: '10%' }} />
        <img src="/assets/images/a02.png" alt="" style={{ ...styles.floatIcon, top: '16%', right: '10%' }} />
        <img src="/assets/images/a03.png" alt="" style={{ ...styles.floatIcon, bottom: '16%', left: '12%' }} />
        <img src="/assets/images/a04.png" alt="" style={{ ...styles.floatIcon, bottom: '14%', right: '12%' }} />

        <div style={styles.loginRs}>
          <div style={styles.logoLogin}>
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 150 }} />
          </div>
          <h2 style={styles.heading}>WELCOME TO GLENMARK LIVE</h2>

          {apiError && (
            <div className="alert alert-danger py-2 small" role="alert">
              {apiError}
            </div>
          )}

          <form onSubmit={handleLogin} autoComplete="off">
            <div style={{ marginBottom: 16 }}>
              <label style={styles.label}>User Email</label>
              <div style={styles.userInput}>
                <i className="bi bi-person" style={styles.iconLeft}></i>
                <input
                  type="text"
                  placeholder="Enter User Name"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setErrors((p) => ({ ...p, username: false }))
                  }}
                  style={{ ...styles.input, borderColor: errors.username ? '#ed1c24' : '#FAC1C3' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 10 }}>
              <label style={styles.label}>Password</label>
              <div style={styles.userInput}>
                <i className="bi bi-lock" style={styles.iconLeft}></i>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setErrors((p) => ({ ...p, password: false }))
                  }}
                  style={{ ...styles.input, borderColor: errors.password ? '#ed1c24' : '#FAC1C3' }}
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

            <button
              type="submit"
              disabled={submitting}
              style={{
                ...styles.loginBtn,
                background: submitting ? '#ed1c24' : '#333333',
              }}
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>

            <div className="d-flex justify-content-between align-items-center mt-2">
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
    <Suspense
      fallback={
        <div className="min-vh-100 d-flex align-items-center justify-content-center">
          <GlenmarkLoader size="lg" />
        </div>
      }
    >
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
    padding: 24,
    position: 'relative',
  },
  floatIcon: {
    position: 'absolute',
    width: 52,
    opacity: 0.65,
    pointerEvents: 'none',
  },
  loginRs: {
    background: 'transparent',
    boxShadow: 'none',
    border: '0px solid #ffd7d9',
    borderRadius: 16,
    maxWidth: 350,
    width: '100%',
    position: 'relative',
    zIndex: 2,
  },
  logoLogin: {
    textAlign: 'center',
    paddingBottom: 8,
    marginBottom: 8,
  },
  heading: {
    textAlign: 'center',
    marginBottom: 24,
    fontSize: 22,
    fontWeight: 700,
    color: '#1a1a1a',
    letterSpacing: '0.5px',
  },
  label: {
    display: 'block',
    marginBottom: 6,
    fontWeight: 500,
    fontSize: 13.5,
    color: '#000000',
  },
  userInput: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  input: {
    width: '100%',
    height: 42,
    padding: '0 44px',
    border: '1px solid #FAC1C3',
    borderRadius: 8,
    fontSize: 14,
    outline: 'none',
    background: '#ffffff',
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
    borderLeft: '1px solid #FAC1C3',
    color: '#c3c3c3',
    cursor: 'pointer',
    fontSize: 14,
  },
  loginBtn: {
    display: 'block',
    width: '100%',
    padding: '11px 30px',
    marginTop: 18,
    marginBottom: 10,
    background: '#333333',
    color: '#ffffff',
    border: 'none',
    borderRadius: 6,
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
  },
  forgotLink: {
    color: '#000000',
    fontSize: 13,
    textDecoration: 'none',
  },
}
