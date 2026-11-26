'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'

export default function PublicConsentPage() {
  const { id } = useParams<{ id: string }>()
  const [agreed, setAgreed] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  return (
    <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center p-3">
      <div className="card shadow-sm border-0" style={{ maxWidth: 520, width: '100%' }}>
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
          </div>
          <h5 className="fw-semibold text-center mb-2">Doctor Digital Consent</h5>
          <p className="text-muted small text-center mb-4">Reference: {id}</p>

          {submitted ? (
            <div className="alert alert-success text-center mb-0">
              Thank you. Your digital consent has been recorded.
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (agreed) setSubmitted(true)
              }}
            >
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
