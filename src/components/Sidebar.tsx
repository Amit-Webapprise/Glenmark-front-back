'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { filterMenuByRole, NavChild, NavItem } from '@/config/navigation'
import { useAuth } from '@/components/AuthContext'

function baseRoute(href?: string) {
  return href ? href.split('?')[0] : ''
}

function hasActiveDescendant(children: NavChild[] | undefined, pathname: string): boolean {
  if (!children) return false
  return children.some((c) => {
    const base = baseRoute(c.path)
    if (base && (pathname === base || (base !== '/' && pathname.startsWith(`${base}/`)))) {
      return true
    }
    return hasActiveDescendant(c.children, pathname)
  })
}

function SubMenuNode({
  child,
  pathname,
  onNavigate,
}: {
  child: NavChild
  pathname: string
  onNavigate: () => void
}) {
  const activeDesc = hasActiveDescendant(child.children, pathname)
  const [subOpen, setSubOpen] = useState(activeDesc)

  if (child.children && child.children.length > 0) {
    return (
      <li className="sidebar-item side_line_two">
        <button
          type="button"
          className={`sidebar-link ${activeDesc ? 'active' : ''}`}
          style={{ width: '100%' }}
          onClick={() => setSubOpen((o) => !o)}
        >
          <span className="show_active">
            <i className="fa-solid fa-circle"></i>
          </span>
          <span className="hide-menu">{child.label}</span>
          <i className={`fa-solid fa-angle-down ms-auto ${subOpen ? 'rotate-180' : ''}`}></i>
        </button>
        <ul className={`submenu submenu-nested ${subOpen ? 'open' : ''}`}>
          {child.children.map((leaf) => {
            const leafBase = baseRoute(leaf.path)
            const leafActive = Boolean(
              leafBase && (pathname === leafBase || pathname.startsWith(`${leafBase}/`))
            )
            return (
              <li key={leaf.path || leaf.label} className="sidebar-item side_line_three">
                <Link
                  href={leaf.path || '/'}
                  className={`sidebar-link ${leafActive ? 'active' : ''}`}
                  onClick={onNavigate}
                >
                  <span className="show_active">
                    <i className="fa-solid fa-circle"></i>
                  </span>
                  <span className="hide-menu">{leaf.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </li>
    )
  }

  const base = baseRoute(child.path)
  const active = Boolean(base && (pathname === base || pathname.startsWith(`${base}/`)))

  return (
    <li className="sidebar-item side_line_two">
      <Link href={child.path || '/'} className={`sidebar-link ${active ? 'active' : ''}`} onClick={onNavigate}>
        <span className="show_active">
          <i className="fa-solid fa-circle"></i>
        </span>
        <span className="hide-menu">{child.label}</span>
      </Link>
    </li>
  )
}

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
  const hasActiveChild = hasActiveDescendant(item.children, pathname)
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
          <span>
            <i className={item.icon}></i>
          </span>
          {!collapsed && <span className="hide-menu">{item.label}</span>}
          {!collapsed && (
            <i className={`fa-solid fa-angle-down arrow ms-auto ${open ? 'open' : ''}`}></i>
          )}
        </button>
        {!collapsed && (
          <ul className={`submenu side_one ${open ? 'open' : ''}`}>
            {item.children.map((child) => (
              <SubMenuNode
                key={child.path || child.label}
                child={child}
                pathname={pathname}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </li>
    )
  }

  const base = baseRoute(item.path)
  const isActive =
    base === '/' ? pathname === '/' : Boolean(base && pathname.startsWith(base))

  return (
    <li className="sidebar-item">
      <Link
        href={item.path || '/'}
        className={`sidebar-link ${isActive ? 'active' : ''}`}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
      >
        <span>
          <i className={item.icon}></i>
        </span>
        {!collapsed && <span className="hide-menu">{item.label}</span>}
      </Link>
    </li>
  )
}

export default function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onToggleCollapse,
}: {
  collapsed: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
  onToggleCollapse?: () => void
}) {
  const { user } = useAuth()
  const items = filterMenuByRole(user?.role || 'Division')

  return (
    <aside className={`left-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="brand-logo position-relative">
        <Link href="/" className="text-nowrap logo-img d-flex align-items-center justify-content-center">
          <img
            src="/logo.png"
            alt="Glenmark Live"
            width={collapsed ? 55 : 90}
            style={{ objectFit: 'contain' }}
          />
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            className="open_1200 d-none d-xl-inline-flex"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <i className={`fa-solid ${collapsed ? 'fa-angle-right' : 'fa-angle-left'}`}></i>
          </button>
        )}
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
