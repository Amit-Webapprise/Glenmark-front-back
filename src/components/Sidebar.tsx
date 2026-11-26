'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { filterMenuByRole, NavItem } from '@/lib/navigation'
import { useAuth } from '@/components/AuthContext'

function SidebarItem({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate: () => void
}) {
  const pathname = usePathname()
  const hasActiveChild = Boolean(
    item.children?.some((c) => pathname === c.path || pathname.startsWith(`${c.path}/`))
  )
  const [open, setOpen] = useState(hasActiveChild)

  if (item.children && item.children.length > 0) {
    return (
      <li className="sidebar-item">
        <button
          type="button"
          className={`sidebar-link ${hasActiveChild ? 'active' : ''}`}
          onClick={() => setOpen((o) => !o)}
          title={collapsed ? item.label : undefined}
        >
          <i className={`bi ${item.icon}`}></i>
          {!collapsed && <span className="hide-menu">{item.label}</span>}
          {!collapsed && (
            <i className={`bi bi-chevron-right arrow ms-auto ${open ? 'open' : ''}`}></i>
          )}
        </button>
        {!collapsed && (
          <ul className={`submenu ${open ? 'open' : ''}`}>
            {item.children.map((child) => {
              const active = pathname === child.path || pathname.startsWith(`${child.path}/`)
              return (
                <li key={child.path}>
                  <Link
                    href={child.path}
                    className={active ? 'active' : ''}
                    onClick={onNavigate}
                  >
                    <i className="bi bi-dot"></i>
                    {child.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </li>
    )
  }

  const isActive = item.path === '/' ? pathname === '/' : pathname.startsWith(item.path || '')
  return (
    <li className="sidebar-item">
      <Link
        href={item.path || '/'}
        className={`sidebar-link ${isActive ? 'active' : ''}`}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
      >
        <i className={`bi ${item.icon}`}></i>
        {!collapsed && <span className="hide-menu">{item.label}</span>}
      </Link>
    </li>
  )
}

export default function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
}) {
  const { user } = useAuth()
  const items = filterMenuByRole(user?.role || 'Division')

  return (
    <aside className={`left-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="brand-logo">
        <Link href="/" className="text-decoration-none d-flex align-items-center gap-2">
          <div
            style={{
              width: 36,
              height: 36,
              background: '#1e40af',
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>G</span>
          </div>
          {!collapsed && (
            <span className="brand-logo-text" style={{ fontWeight: 700, color: '#1a202c', fontSize: 15 }}>
              Glenmark Live
            </span>
          )}
        </Link>
      </div>
      <nav className="sidebar-nav">
        <ul id="sidebarnav">
          {items.map((item) => (
            <SidebarItem
              key={item.label}
              item={item}
              collapsed={collapsed}
              onNavigate={onCloseMobile}
            />
          ))}
        </ul>
      </nav>
    </aside>
  )
}
