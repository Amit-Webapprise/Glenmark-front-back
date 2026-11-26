'use client'

import React, { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import Header from '@/components/Header'

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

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
      />
      <div className={`main-wrapper ${collapsed ? 'collapsed' : ''}`}>
        <Header onToggle={handleToggle} />
        <div className="page-content">{children}</div>
      </div>
    </div>
  )
}
