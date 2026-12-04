'use client'

import React, { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import Header from '@/components/Header'
import { useAuth } from '@/components/AuthContext'

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuth()

  const handleToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setMobileOpen((m) => !m)
    } else {
      setCollapsed((c) => !c)
    }
  }

  return (
    <div>
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />
      <div className={`main-wrapper ${collapsed ? 'collapsed' : ''}`}>
        <Header onToggle={handleToggle} />
        <main className="page-content">{children}</main>
        <footer className="footer">
          <div className="container">
            <div className="row">
              <div className="py-1 px-1 text-center col-12">
                <p className="mb-0" style={{ fontSize: 12 }}>
                  Copyright &copy; {new Date().getFullYear()} | All rights reserved by Glenmark
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {user?.role === 'Field' && (
        <div className="support-fab-wrapper">
          <a href="tel:6354324272" className="support-fab" title="Call for Support">
            <i className="fa-solid fa-headset fs-4"></i>
          </a>
        </div>
      )}
    </div>
  )
}
