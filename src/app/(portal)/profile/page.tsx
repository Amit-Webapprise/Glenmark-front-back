'use client'

import { useState } from 'react'
import { useAuth } from '@/components/AuthContext'

export default function ProfilePage() {
  const { user, divisions } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    const data = await res.json()
    if (!res.ok || data.status !== 1) {
      setErr(data.message || 'Failed to update password')
      return
    }
    setMsg(data.message)
    setCurrentPassword('')
    setNewPassword('')
  }

  return (
    <div>
      <div className="page-header">
        <h4>Profile &amp; Security</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">Account</li>
            <li className="breadcrumb-item active">Profile</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3">
        <div className="col-md-6">
          <div className="stat-card h-100">
            <h6 className="fw-semibold mb-3">Account Information</h6>
            <dl className="row mb-0 small">
              <dt className="col-sm-4 text-muted">Name</dt>
              <dd className="col-sm-8">{user?.empName || '-'}</dd>
              <dt className="col-sm-4 text-muted">Username</dt>
              <dd className="col-sm-8">{user?.userName || '-'}</dd>
              <dt className="col-sm-4 text-muted">Email</dt>
              <dd className="col-sm-8">{user?.email || '-'}</dd>
              <dt className="col-sm-4 text-muted">Role</dt>
              <dd className="col-sm-8"><span className="badge bg-primary">{user?.role}</span></dd>
              <dt className="col-sm-4 text-muted">Team Tag</dt>
              <dd className="col-sm-8">{user?.teamTag}</dd>
              <dt className="col-sm-4 text-muted">Divisions</dt>
              <dd className="col-sm-8">{divisions.map((d) => d.division_name).join(', ') || 'All / Global'}</dd>
            </dl>
          </div>
        </div>

        <div className="col-md-6">
          <div className="stat-card h-100">
            <h6 className="fw-semibold mb-3">Change Password</h6>
            {msg && <div className="alert alert-success py-2 small">{msg}</div>}
            {err && <div className="alert alert-danger py-2 small">{err}</div>}
            <form onSubmit={updatePassword}>
              <div className="mb-3">
                <label className="form-label small">Current Password</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small">New Password</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Update Password
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
