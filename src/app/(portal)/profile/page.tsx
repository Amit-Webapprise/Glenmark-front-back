'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '@/components/AuthContext'
import { loadJQueryValidate, type JQueryValidatePlugin, type JQueryValidatorInstance } from '@/lib/jquery-validate'

export default function ProfilePage() {
  const { user, divisions } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const validatorRef = useRef<JQueryValidatorInstance | null>(null)

  useEffect(() => {
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !formRef.current) return
      const $form = $(formRef.current) as JQuery<HTMLFormElement> & { validate: JQueryValidatePlugin }
      validatorRef.current = $form.validate({
        rules: {
          currentPassword: { required: true, notOnlySpaces: true },
          newPassword: { required: true, notOnlySpaces: true, minlength: 6 },
        },
      })
    })
    return () => {
      cancelled = true
      try {
        validatorRef.current?.destroy()
      } catch {
        // ignore
      }
    }
  }, [])

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (validatorRef.current && !validatorRef.current.form()) {
      return
    }
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (!res.ok || data.status !== 1) {
        toast.error(data.message || 'Failed to update password')
        return
      }
      toast.success(data.message || 'Password updated successfully!')
      setCurrentPassword('')
      setNewPassword('')
      validatorRef.current?.resetForm()
    } catch {
      toast.error('Failed to update password')
    }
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
            <form ref={formRef} id="changePasswordForm" noValidate onSubmit={updatePassword}>
              <div className="mb-3">
                <label className="form-label small">Current Password</label>
                <input
                  type="password"
                  name="currentPassword"
                  className="form-control form-control-sm"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small">New Password</label>
                <input
                  type="password"
                  name="newPassword"
                  className="form-control form-control-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
