'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'
import Select2Field from '@/components/Select2Field'
import { loadJQueryValidate, type JQueryValidatePlugin, type JQueryValidatorInstance } from '@/lib/jquery-validate'

export default function WebinarTopicsPage() {
  const [showAdd, setShowAdd] = useState(false)
  const [topicName, setTopicName] = useState('')
  const [brandId, setBrandId] = useState('')
  const [brands, setBrands] = useState<Array<{ id: number; brand_name: string }>>([])
  const [reload, setReload] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const validatorRef = useRef<JQueryValidatorInstance | null>(null)
  const submittedRef = useRef(false)

  useEffect(() => {
    if (!showAdd) {
      submittedRef.current = false
      try {
        validatorRef.current?.destroy()
      } catch {
        // ignore
      }
      validatorRef.current = null
      return
    }
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !formRef.current) return
      const $form = $(formRef.current) as JQuery<HTMLFormElement> & { validate: JQueryValidatePlugin }
      validatorRef.current = $form.validate({
        ignore: [],
        rules: {
          topicName: { required: true, noSpaces: true, noHtmlTags: true },
          brandId: { required: true },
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
    }
  }, [showAdd])

  useEffect(() => {
    fetch('/api/ecme/meta')
      .then((r) => r.json())
      .then((d) => {
        if (d.brands) {
          setBrands(d.brands)
          if (d.brands[0]) setBrandId(String(d.brands[0].id))
        }
      })
  }, [])

  useEffect(() => {
    if (!showAdd || !submittedRef.current) return
    const timer = setTimeout(() => {
      if (validatorRef.current && formRef.current) {
        validatorRef.current.form()
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [showAdd, topicName, brandId])

  const saveTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    submittedRef.current = true
    if (validatorRef.current && !validatorRef.current.form()) {
      return
    }
    try {
      const res = await fetch('/api/ecme/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webinar_topic_name: topicName, brand_id: brandId }),
      })
      const d = await res.json().catch(() => ({}))
      if (res.ok && d.status !== 0) {
        submittedRef.current = false
        setTopicName('')
        setShowAdd(false)
        setReload((n) => n + 1)
        toast.success(d.message || 'Topic added successfully!')
      } else {
        toast.error(d.message || 'Failed to add topic')
      }
    } catch {
      toast.error('Failed to add topic')
    }
  }

  return (
    <div>
      {showAdd && (
        <div className="card mb-3 border-primary">
          <div className="card-body">
            <h6 className="fw-semibold mb-3">Add Webinar Topic</h6>
            <form ref={formRef} id="addTopicForm" noValidate onSubmit={saveTopic} className="row g-2 align-items-end">
              <div className="col-md-5">
                <label className="form-label small">Topic Name</label>
                <input
                  name="topicName"
                  className="form-control form-control-sm"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small">Brand</label>
                <div className="multiselect-error">
                  <Select2Field
                    name="brandId"
                    placeholder="Select Brand"
                    compact
                    value={brandId}
                    onChange={setBrandId}
                    options={brands.map((b) => ({
                      value: String(b.id),
                      label: b.brand_name,
                    }))}
                  />
                </div>
              </div>
              <div className="col-md-3 d-flex gap-2">
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowAdd(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DataTablePage
        title="Webinar Topics"
        breadcrumb={['eCME', 'Webinar Topics']}
        apiUrl="/api/ecme/topics"
        reloadTrigger={reload}
        headerActions={
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(true)}>
            <i className="bi bi-plus-lg me-1"></i>Add Topic
          </button>
        }
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'webinar_topic_name', label: 'Topic Name' },
          { key: 'brand_id', label: 'Brand ID' },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
          },
        ]}
      />
    </div>
  )
}
