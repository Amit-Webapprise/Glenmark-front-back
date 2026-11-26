'use client'

import Link from 'next/link'
import { useAuth } from '@/components/AuthContext'

export default function Header({ onToggle }: { onToggle: () => void }) {
  const { user, divisions, switchDivision, logout } = useAuth()

  const initials = (user?.empName || 'GL')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('')

  return (
    <header className="top-header">
      <button type="button" className="toggle-btn" onClick={onToggle} title="Toggle Sidebar">
        <i className="bi bi-list"></i>
      </button>

      {divisions.length > 0 && (
        <div className="d-none d-sm-flex align-items-center gap-2">
          <span style={{ fontSize: 13, color: '#637390' }}>Division:</span>
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto', fontSize: 13, maxWidth: 260 }}
            value={user?.divisionId || 0}
            onChange={(e) => switchDivision(Number(e.target.value))}
          >
            {user?.role === 'Admin' && <option value={0}>All Divisions</option>}
            {divisions.map((div) => (
              <option key={div.id} value={div.id}>
                {div.division_name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="header-right">
        {user && (
          <span className="badge bg-light text-dark border d-none d-md-inline-block">
            {user.role}
          </span>
        )}
        <Link
          href="/qms/queries"
          className="btn btn-sm position-relative p-2"
          style={{ color: '#637390' }}
          title="QMS & Support"
        >
          <i className="bi bi-bell fs-5"></i>
        </Link>
        <div className="dropdown">
          <button
            type="button"
            className="user-avatar border-0 dropdown-toggle"
            data-bs-toggle="dropdown"
            aria-expanded="false"
            title={user?.empName || 'Account'}
          >
            {initials || 'GL'}
          </button>
          <ul className="dropdown-menu dropdown-menu-end shadow-sm">
            <li className="px-3 py-2 border-bottom">
              <div className="fw-semibold small">{user?.empName || 'Glenmark User'}</div>
              <div className="text-muted" style={{ fontSize: 11 }}>
                {user?.userName}
              </div>
            </li>
            <li>
              <Link className="dropdown-item small" href="/profile">
                <i className="bi bi-person me-2"></i>Profile &amp; Password
              </Link>
            </li>
            <li>
              <Link className="dropdown-item small" href="/reports">
                <i className="bi bi-download me-2"></i>Download Reports
              </Link>
            </li>
            <li>
              <hr className="dropdown-divider" />
            </li>
            <li>
              <button
                type="button"
                className="dropdown-item small text-danger"
                onClick={logout}
              >
                <i className="bi bi-box-arrow-right me-2"></i>Logout
              </button>
            </li>
          </ul>
        </div>
      </div>
    </header>
  )
}
