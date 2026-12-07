'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { StatusBadge } from '@/components/DataTablePage'
import Select2Field from '@/components/Select2Field'
import { loadJQueryValidate, type JQueryValidatePlugin, type JQueryValidatorInstance } from '@/lib/jquery-validate'

export default function QmsChatPage() {
  const [types, setTypes] = useState<Array<{ id: number; type_name: string }>>([])
  const [categories, setCategories] = useState<Array<{ id: number; qms_type_id: number; category_name: string }>>([])
  const [myQueries, setMyQueries] = useState<Array<Record<string, unknown>>>([])
  const [typeId, setTypeId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const validatorRef = useRef<JQueryValidatorInstance | null>(null)
  const submittedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !formRef.current) return
      const $form = $(formRef.current) as JQuery<HTMLFormElement> & { validate: JQueryValidatePlugin }
      validatorRef.current = $form.validate({
        ignore: [],
        rules: {
          qms_category_id: { required: true },
          qms_other_title: { required: true, noSpaces: true, noHtmlTags: true },
          qms_other_description: { noHtmlTags: true },
        },
        errorPlacement: (error: JQuery<HTMLElement>, element: JQuery<HTMLElement>) => {
          if (element.closest('.multiselect-error').length) {
            error.insertAfter(element.closest('.multiselect-error'))
            return
          }
          error.insertAfter(element)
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

  const load = () => {
    fetch('/api/qms/chat')
      .then((r) => r.json())
      .then((d) => {
        setTypes(d.types || [])
        setCategories(d.categories || [])
        setMyQueries(d.myQueries || [])
      })
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (!submittedRef.current) return
    const timer = setTimeout(() => {
      if (validatorRef.current && formRef.current) {
        validatorRef.current.form()
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [typeId, categoryId, title, description])

  const submitQuery = async (e: React.FormEvent) => {
    e.preventDefault()
    submittedRef.current = true
    if (validatorRef.current && !validatorRef.current.form()) {
      return
    }
    if (!validatorRef.current && !categoryId) {
      toast.error('Please select a category.')
      return
    }
    try {
      const res = await fetch('/api/qms/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qms_type_id: typeId || undefined,
          qms_category_id: categoryId,
          qms_other_title: title,
          qms_other_description: description,
        }),
      })
      const d = await res.json()
      if (res.ok && d.status === 1) {
        submittedRef.current = false
        setTitle('')
        setDescription('')
        validatorRef.current?.resetForm()
        toast.success(`Ticket ${d.item.query_ticket_id} submitted successfully.`)
        load()
      } else {
        toast.error(d.message || 'Failed to submit query')
      }
    } catch {
      toast.error('Failed to submit query')
    }
  }

  const filteredCats = typeId
    ? categories.filter((c) => String(c.qms_type_id) === typeId)
    : categories

  return (
    <div>
      <div className="page-header">
        <h4>QMS Support Chatboard</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">QMS &amp; Support</li>
            <li className="breadcrumb-item active">Chatboard</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3">
        <div className="col-md-5">
          <div className="stat-card">
            <h6 className="fw-semibold mb-3">Raise a Support Query</h6>
            <form ref={formRef} id="qmsQueryForm" noValidate onSubmit={submitQuery}>
              <div className="mb-2">
                <label className="form-label small">QMS Type</label>
                <Select2Field
                  compact
                  placeholder="All Types"
                  value={typeId}
                  onChange={(val) => {
                    setTypeId(val)
                    setCategoryId('')
                  }}
                  options={types.map((t) => ({ value: String(t.id), label: t.type_name }))}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small">Category *</label>
                <div className="multiselect-error">
                  <Select2Field
                    name="qms_category_id"
                    compact
                    placeholder="Select Category"
                    value={categoryId}
                    onChange={setCategoryId}
                    options={filteredCats.map((c) => ({ value: String(c.id), label: c.category_name }))}
                  />
                </div>
              </div>
              <div className="mb-2">
                <label className="form-label small">Title *</label>
                <input name="qms_other_title" className="form-control form-control-sm" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="mb-3">
                <label className="form-label small">Description</label>
                <textarea name="qms_other_description" className="form-control form-control-sm" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">Submit Query</button>
            </form>
          </div>
        </div>

        <div className="col-md-7">
          <div className="table-card">
            <div className="table-header">
              <h6 className="mb-0 fw-semibold">My Recent Tickets</h6>
            </div>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Title</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myQueries.map((q) => (
                    <tr key={String(q.id)}>
                      <td><strong>{String(q.query_ticket_id)}</strong></td>
                      <td>{String(q.qms_other_title)}</td>
                      <td><StatusBadge value={q.qms_request_status === 4 ? 'Closed' : 'Pending'} /></td>
                    </tr>
                  ))}
                  {myQueries.length === 0 && (
                    <tr><td colSpan={3} className="text-center text-muted py-4">No tickets raised yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
