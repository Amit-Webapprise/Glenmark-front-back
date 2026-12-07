'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import {
  getWebinarManagementAction,
  postWebinarManagementAction,
} from '@/services/webinar/webinar-client'
import type {
  ManualContentItem,
  RepositoryContentItem,
  WebinarManagementItem,
} from '@/types/webinar'

function getContentTypeIcon(fileUrl: string, typeName: string): string {
  const lower = `${fileUrl} ${typeName}`.toLowerCase()
  if (lower.includes('.pdf') || lower.includes('pdf')) return '/assets/images/pdfsvg.svg'
  if (lower.includes('.ppt') || lower.includes('ppt')) return '/assets/images/pptsvg.svg'
  if (lower.includes('.mp4') || lower.includes('video')) return '/assets/images/videosvg.svg'
  return '/assets/images/imagesvg.svg'
}

export function ManageContentModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const [activeTab, setActiveTab] = useState<'view' | 'upload'>('view')
  const [loading, setLoading] = useState(true)
  const [repoItems, setRepoItems] = useState<RepositoryContentItem[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [manualItems, setManualItems] = useState<ManualContentItem[]>([])
  const [savingSelection, setSavingSelection] = useState(false)

  const uploadFormRef = useRef<HTMLFormElement>(null)
  const [uploadTitle, setUploadTitle] = useState('')
  const [pycCode, setPycCode] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const { validateNow } = useModalJQueryValidator(
    uploadFormRef,
    {
      webinar_content_title: { required: true, notOnlySpaces: true },
      webinar_content_file: { required: true, extension: 'pdf|ppt|pptx|jpg|jpeg|png|mp4' },
    },
    {
      webinar_content_title: { required: 'Please enter content title.' },
      webinar_content_file: {
        required: 'Please select a file to upload.',
        extension: 'Allowed formats: PDF, PPT, PPTX, JPG, PNG, MP4.',
      },
    },
    `${webinar.id}-${activeTab}`
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [repoRes, manualRes] = await Promise.all([
        getWebinarManagementAction<{ items: RepositoryContentItem[] }>('content-list', {
          id: webinar.id,
        }),
        getWebinarManagementAction<{ items: ManualContentItem[] }>('manual-uploads', {
          id: webinar.id,
        }),
      ])
      const list = repoRes.items || []
      setRepoItems(list)
      setSelectedIds(list.filter((i) => i.checked).map((i) => i.id))
      setManualItems(manualRes.items || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load webinar content')
    } finally {
      setLoading(false)
    }
  }, [webinar.id])

  useEffect(() => {
    loadData()
  }, [loadData])

  const toggleItem = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleSaveSelection = async () => {
    setSavingSelection(true)
    try {
      const res = await postWebinarManagementAction('content-save', {
        id: webinar.id,
        contentIds: selectedIds,
      })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save content selection')
    } finally {
      setSavingSelection(false)
    }
  }

  const handleManualUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    if (!uploadFile) return

    setUploading(true)
    setProgress(0)

    const fd = new FormData()
    fd.append('id', String(webinar.id))
    fd.append('webinar_content_title', uploadTitle.trim())
    fd.append('pyc_code', pycCode.trim())
    fd.append('webinar_content_file', uploadFile)

    await new Promise<void>((resolve) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', '/api/webinars/management/manual-upload')
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          setProgress(Math.round((ev.loaded / ev.total) * 100))
        }
      }
      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText || '{}')
          if (xhr.status >= 200 && xhr.status < 300 && json.success !== false) {
            toast.success(json.message || 'Uploaded successfully')
            setUploadTitle('')
            setPycCode('')
            setUploadFile(null)
            setProgress(0)
            loadData()
            onSuccess()
          } else {
            toast.error(json.error || 'Upload failed')
          }
        } catch {
          toast.error('Upload failed')
        }
        setUploading(false)
        resolve()
      }
      xhr.onerror = () => {
        toast.error('Network error while uploading')
        setUploading(false)
        resolve()
      }
      xhr.send(fd)
    })
  }

  return (
    <ModalShell
      id="webinar_content_add"
      title={`Attach Webinar Content - #${webinar.webinar_id}`}
      subtitle={webinar.topicName}
      size="lg"
      onClose={onClose}
    >
      <div className="modal-body" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
        <div className="tab_rs_view_row">
          <button
            type="button"
            className={`rs_tab-link ${activeTab === 'view' ? 'active' : ''}`}
            onClick={() => setActiveTab('view')}
          >
            <i className="fa-solid fa-folder-open me-1" /> Content Repository ({repoItems.length})
          </button>
          <button
            type="button"
            className={`rs_tab-link ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            <i className="fa-solid fa-cloud-arrow-up me-1" /> Manual Upload ({manualItems.length})
          </button>
        </div>

        {loading ? (
          <GlenmarkLoader size="md" label="Loading content..." />
        ) : activeTab === 'view' ? (
          repoItems.length === 0 ? (
            <div className="text-center text-muted py-4">
              No published repository content found for this division/brand.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {repoItems.map((item) => {
                const isChecked = selectedIds.includes(item.id)
                return (
                  <div
                    key={item.id}
                    className={`doctor-list-card rs_new_p rs_new_p_view ${isChecked ? 'active' : ''}`}
                    onClick={() => toggleItem(item.id)}
                  >
                    <div className="dr__icon">
                      <img
                        src={getContentTypeIcon(item.fileUrl, item.contentTypeName)}
                        alt=""
                        style={{ width: 24, height: 24 }}
                      />
                    </div>
                    <div className="dr_name_row">
                      <div className="fw-semibold text-dark">{item.content_title}</div>
                      <div className="rs_brand_view d-flex flex-wrap gap-2 mt-1">
                        <span className="rs_badge rs_badge_brand">{item.brandName}</span>
                        <span className="rs_badge rs_badge_type">{item.contentTypeName}</span>
                        <span className="rs_badge rs_badge_date">PYC: {item.pyc_code}</span>
                        <span className="small text-muted">{item.publishedDate}</span>
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={(e) => e.stopPropagation()}
                        title="Preview / Download"
                      >
                        <i className="fa-solid fa-download" />
                      </a>
                      <div className="spe_doctor position-static">
                        <i className={isChecked ? 'fa-solid fa-check' : 'fa-solid fa-plus'} />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : (
          <div>
            <form ref={uploadFormRef} onSubmit={handleManualUpload} noValidate>
              <div className="row g-3 mb-3">
                <div className="col-md-7">
                  <label htmlFor="webinar_content_title" className="form-label">
                    Content Title <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    id="webinar_content_title"
                    name="webinar_content_title"
                    className="form-control"
                    placeholder="Enter content title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-5">
                  <label htmlFor="pyc_code" className="form-label">
                    PYC Code (Optional)
                  </label>
                  <input
                    type="text"
                    id="pyc_code"
                    name="pyc_code"
                    className="form-control"
                    placeholder="e.g. PYC-2026-001"
                    value={pycCode}
                    onChange={(e) => setPycCode(e.target.value)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">
                    Select File <span className="text-danger">*</span>
                  </label>
                  <div className="rs_upload_img upload-card position-relative">
                    <img src="/assets/images/ionc_upload.png" alt="" />
                    <p className="mt-2 mb-1 fw-semibold text-dark">
                      {uploadFile
                        ? uploadFile.name
                        : 'Click to choose PDF, PPT, Image, or Video'}
                    </p>
                    <small className="text-muted">Max 50 MB</small>
                    <input
                      type="file"
                      name="webinar_content_file"
                      accept=".pdf,.ppt,.pptx,.jpg,.jpeg,.png,.mp4"
                      style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  {uploading && (
                    <div className="progress mt-2">
                      <div
                        className="progress-bar progress-bar-striped progress-bar-animated"
                        style={{ width: `${progress}%` }}
                      >
                        {progress}%
                      </div>
                    </div>
                  )}
                </div>
                <div className="col-12 text-end">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={uploading}>
                    {uploading ? 'Uploading...' : 'Upload & Attach'}
                  </button>
                </div>
              </div>
            </form>

            {manualItems.length > 0 && (
              <div className="mt-3">
                <h6 className="fw-semibold mb-2">Manually Uploaded Content</h6>
                <div className="table-responsive">
                  <table className="table table-sm table-bordered">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>PYC Code</th>
                        <th>Uploaded At</th>
                        <th>File</th>
                      </tr>
                    </thead>
                    <tbody>
                      {manualItems.map((m) => (
                        <tr key={m.id}>
                          <td>{m.title}</td>
                          <td>{m.pyc_code}</td>
                          <td>{m.addedAt}</td>
                          <td>
                            <a
                              href={m.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-xs btn-outline-primary"
                            >
                              <i className="fa-solid fa-download me-1" /> View
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
          Close
        </button>
        {activeTab === 'view' && repoItems.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveSelection}
            disabled={savingSelection}
          >
            {savingSelection ? 'Saving...' : `Save Selection (${selectedIds.length})`}
          </button>
        )}
      </div>
    </ModalShell>
  )
}
