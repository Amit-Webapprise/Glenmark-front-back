'use client'

import { useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState<number | null>(null)
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const router = useRouter()

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    const data = await res.json()
    if (!res.ok || data.status !== 1) {
      toast.error(data.message || 'Failed to generate OTP')
      return
    }
    setUserId(data.userId)
    toast.success(data.message || 'OTP sent!')
  }

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, otp, newPassword }),
    })
    const data = await res.json()
    if (!res.ok || data.status !== 1) {
      toast.error(data.message || 'OTP verification failed')
      return
    }
    toast.success('Password reset successfully!')
    router.push('/login')
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3">
      <div className="card shadow-sm border-0" style={{ maxWidth: 420, width: '100%' }}>
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
          </div>
          <h5 className="text-center fw-semibold mb-3">Reset Password</h5>

          {!userId ? (
            <form onSubmit={requestOtp}>
              <div className="mb-3">
                <label className="form-label small fw-medium">Email / Username</label>
                <input
                  type="text"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary w-100">
                Send OTP
              </button>
            </form>
          ) : (
            <form onSubmit={resetPassword}>
              <div className="mb-3">
                <label className="form-label small fw-medium">OTP Code</label>
                <input
                  type="text"
                  className="form-control"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-medium">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary w-100">
                Verify &amp; Reset Password
              </button>
            </form>
          )}

          <div className="text-center mt-3">
            <Link href="/login" className="small text-decoration-none">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
