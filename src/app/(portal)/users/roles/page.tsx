'use client'

import { useEffect, useState } from 'react'

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState<Array<Record<string, unknown>>>([])
  const [permissions, setPermissions] = useState<Array<Record<string, unknown>>>([])

  useEffect(() => {
    fetch('/api/users/roles')
      .then((r) => r.json())
      .then((d) => {
        setRoles(d.roles || [])
        setPermissions(d.permissions || [])
      })
  }, [])

  return (
    <div>
      <div className="page-header">
        <h4>Roles &amp; Permissions</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">User Management</li>
            <li className="breadcrumb-item active">Roles &amp; Permissions</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3">
        <div className="col-md-5">
          <div className="table-card">
            <div className="table-header">
              <h6 className="mb-0 fw-semibold">Roles ({roles.length})</h6>
            </div>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Guard</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={String(r.id)}>
                      <td>#{String(r.id)}</td>
                      <td><strong>{String(r.name)}</strong></td>
                      <td>{String(r.guard_name)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-md-7">
          <div className="table-card">
            <div className="table-header">
              <h6 className="mb-0 fw-semibold">Permissions ({permissions.length})</h6>
            </div>
            <div className="table-responsive" style={{ maxHeight: 500 }}>
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Permission Key</th>
                    <th>Guard</th>
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((p) => (
                    <tr key={String(p.id)}>
                      <td>{String(p.label)}</td>
                      <td><code>{String(p.name)}</code></td>
                      <td>{String(p.guard_name)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
