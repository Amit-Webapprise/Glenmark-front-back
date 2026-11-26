'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function DoctorListPage() {
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ doctor_name: '', sbu_code: '', speciality: '', mobile_no: '', city: '' })
  const [reload, setReload] = useState(0)

  const addDoctor = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/doctors/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setForm({ doctor_name: '', sbu_code: '', speciality: '', mobile_no: '', city: '' })
      setShowAdd(false)
      setReload((n) => n + 1)
    }
  }

  return (
    <div>
      {showAdd && (
        <div className="card mb-3 border-primary">
          <div className="card-body">
            <h6 className="fw-semibold mb-3">Add Doctor</h6>
            <form onSubmit={addDoctor} className="row g-2">
              <div className="col-md-3">
                <input className="form-control form-control-sm" placeholder="Doctor Name *" value={form.doctor_name} onChange={(e) => setForm({ ...form, doctor_name: e.target.value })} required />
              </div>
              <div className="col-md-2">
                <input className="form-control form-control-sm" placeholder="SBU Code *" value={form.sbu_code} onChange={(e) => setForm({ ...form, sbu_code: e.target.value })} required />
              </div>
              <div className="col-md-2">
                <input className="form-control form-control-sm" placeholder="Speciality" value={form.speciality} onChange={(e) => setForm({ ...form, speciality: e.target.value })} />
              </div>
              <div className="col-md-2">
                <input className="form-control form-control-sm" placeholder="Mobile" value={form.mobile_no} onChange={(e) => setForm({ ...form, mobile_no: e.target.value })} />
              </div>
              <div className="col-md-3 d-flex gap-2">
                <button type="submit" className="btn btn-primary btn-sm">Save</button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DataTablePage
        title="Doctor Master Directory"
        breadcrumb={['Manage Doctor', 'Doctor List']}
        apiUrl="/api/doctors/list"
        reloadTrigger={reload}
        searchPlaceholder="Search doctor name, UID, mobile..."
        headerActions={
          <>
            <a href="/api/reports?download=doctors" className="btn btn-sm btn-outline-secondary">
              <i className="bi bi-download me-1"></i>Export
            </a>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(true)}>
              <i className="bi bi-plus-lg me-1"></i>Add Doctor
            </button>
          </>
        }
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'uid', label: 'UID' },
          { key: 'doctor_name', label: 'Doctor Name', render: (r) => <strong>{String(r.doctor_name)}</strong> },
          { key: 'sbu_code', label: 'SBU Code' },
          { key: 'speciality', label: 'Speciality' },
          { key: 'city', label: 'City' },
          { key: 'mobile_no', label: 'Mobile' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
        ]}
      />
    </div>
  )
}
