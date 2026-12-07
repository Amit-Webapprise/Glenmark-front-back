'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useParams } from 'next/navigation'
import GlenmarkLoader from '@/components/GlenmarkLoader'

export default function PublicConsentPage() {
  const { id } = useParams<{ id: string }>()
  const [info, setInfo] = useState<{
    name: string
    subtitle: string
    alreadyConsented: boolean
  } | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/public/consent/${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) {
          setInfo(d)
          if (d.alreadyConsented) setSubmitted(true)
        } else {
          setError(d.message || 'Consent record not found')
        }
      })
      .finally(() => setLoading(false))
  }, [id])

  const submitConsent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreed) return
    setError('')
    const res = await fetch(`/api/public/consent/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agreed: true }),
    })
    const data = await res.json()
    if (!res.ok || data.status !== 1) {
      const msg = data.message || 'Unable to submit consent'
      setError(msg)
      toast.error(msg)
      return
    }
    toast.success('Consent submitted successfully!')
    setSubmitted(true)
  }

  return (
    <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center p-3">
      <div className="card shadow-sm border-0" style={{ maxWidth: 520, width: '100%', borderTop: '4px solid #ed1c24' }}>
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
          </div>
          <h5 className="fw-semibold text-center mb-1">Doctor Digital Consent</h5>
          <p className="text-muted small text-center mb-4">
            {info ? `Dr. ${info.name} — ${info.subtitle}` : `Reference: ${id}`}
          </p>

          {loading ? (
            <GlenmarkLoader size="sm" label="Loading consent details..." className="py-4" />
          ) : error ? (
            <div className="alert alert-danger text-center small mb-0">{error}</div>
          ) : submitted ? (
            <div className="alert alert-success text-center mb-0">
              Thank you. Your digital consent has been recorded.
            </div>
          ) : (
            <form onSubmit={submitConsent}>
              <div className="p-3 bg-light rounded small mb-3 border">
                I hereby grant consent to Glenmark Pharmaceuticals Ltd. to publish and share the recorded educational medical video / session content across approved digital channels.
              </div>
              <div className="form-check mb-3">
                <input
                  id="consentCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  required
                />
                <label htmlFor="consentCheck" className="form-check-label small">
                  I agree and provide my consent
                </label>
              </div>
              <button type="submit" className="btn btn-primary w-100" disabled={!agreed}>
                Submit Consent
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
