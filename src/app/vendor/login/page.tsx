'use client'

import { useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthContext'

export default function VendorLoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { refresh } = useAuth()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, portal: 'vendor' }),
      })
      const data = await res.json()
      if (!res.ok || data.status !== 1) {
        toast.error(data.message || 'Invalid vendor credentials')
        return
      }
      await refresh()
      toast.success('Login successful!')
      router.push('/content-repo')
    } catch {
      toast.error('Unable to reach server')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3">
      <div className="card shadow-sm border-0" style={{ maxWidth: 420, width: '100%' }}>
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
          </div>
          <h5 className="text-center fw-semibold mb-1">Content Repository Vendor Login</h5>
          <p className="text-center text-muted small mb-4">Sign in with your vendor credentials</p>
          <form onSubmit={submit}>
            <div className="mb-3">
              <label className="form-label small fw-medium">Username / Email</label>
              <input
                type="text"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-medium">Password</label>
              <input
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="text-center mt-3">
            <Link href="/login" className="small text-decoration-none">
              Main Portal Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
