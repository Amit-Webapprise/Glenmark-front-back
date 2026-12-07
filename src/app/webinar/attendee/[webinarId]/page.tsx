'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useParams } from 'next/navigation'
import Select2Field from '@/components/Select2Field'
import { loadJQueryValidate, type JQueryValidatePlugin, type JQueryValidatorInstance } from '@/lib/jquery-validate'

export default function AttendeeWebinarPage() {
  const { webinarId } = useParams<{ webinarId: string }>()
  const [info, setInfo] = useState<{
    webinar: Record<string, unknown>
    states: Array<{ id: number; state_name: string }>
  } | null>(null)
  const [form, setForm] = useState({ attendee_name: '', email: '', mobile_no: '', state_id: '1' })
  const [registered, setRegistered] = useState(false)
  const [error, setError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const validatorRef = useRef<JQueryValidatorInstance | null>(null)

  useEffect(() => {
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !formRef.current) return
      const $form = $(formRef.current) as JQuery<HTMLFormElement> & { validate: JQueryValidatePlugin }
      validatorRef.current = $form.validate({
        rules: {
          attendee_name: { required: true, noSpaces: true, noHtmlTags: true },
          email: { required: true, noSpaces: true, strictEmail: true },
          mobile_no: { required: true, noSpaces: true, indianMobile: true },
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
  }, [registered])

  useEffect(() => {
    fetch(`/api/public/webinar/${webinarId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) setInfo(d)
      })
  }, [webinarId])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (validatorRef.current && !validatorRef.current.form()) {
      return
    }
    setError('')
    try {
      const res = await fetch(`/api/public/webinar/${webinarId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const d = await res.json()
      if (!res.ok || d.status !== 1) {
        const msg = d.message || 'Registration failed'
        setError(msg)
        toast.error(msg)
        return
      }
      toast.success('Registration successful!')
      setRegistered(true)
    } catch {
      const msg = 'Registration failed'
      setError(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="min-vh-100 bg-light py-5 px-3">
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="card shadow-sm border-0">
          <div className="card-body p-4">
            <div className="text-center mb-3">
              <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
            </div>
            <h5 className="text-center fw-semibold mb-1">
              {String(info?.webinar?.topicName || 'CME Webinar Registration')}
            </h5>
            <p className="text-center text-muted small mb-4">
              Webinar ID: {String(info?.webinar?.webinar_id || webinarId)}
            </p>

            {registered ? (
              <div className="alert alert-success text-center">
                Registration successful!
                {info?.webinar?.live_video_link ? (
                  <div className="mt-2">
                    <a
                      href={String(info.webinar.live_video_link)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      Join Live Session
                    </a>
                  </div>
                ) : null}
              </div>
            ) : (
              <form ref={formRef} id="attendeeRegForm" noValidate onSubmit={submit}>
                {error && <div className="alert alert-danger py-2 small">{error}</div>}
                <div className="mb-3">
                  <label className="form-label small fw-medium">Doctor / Attendee Name *</label>
                  <input
                    name="attendee_name"
                    className="form-control form-control-sm"
                    value={form.attendee_name}
                    onChange={(e) => setForm({ ...form, attendee_name: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">Email *</label>
                  <input
                    type="email"
                    name="email"
                    className="form-control form-control-sm"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">Mobile Number *</label>
                  <input
                    name="mobile_no"
                    className="form-control form-control-sm"
                    value={form.mobile_no}
                    onChange={(e) => setForm({ ...form, mobile_no: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">State</label>
                  <Select2Field
                    compact
                    placeholder="Select State"
                    value={form.state_id}
                    onChange={(val) => setForm({ ...form, state_id: val })}
                    options={(info?.states || []).map((st) => ({
                      value: String(st.id),
                      label: st.state_name,
                    }))}
                  />
                </div>
                <button type="submit" className="btn btn-primary w-100">
                  Register &amp; Join
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
