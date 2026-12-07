'use client'

import {
  WEBINAR_MANAGEMENT_TABS,
  formatBadgeCount,
} from '@/constants/webinar-management'
import type { WebinarTabCounts, WebinarTabKey } from '@/types/webinar'

interface WebinarTabsBarProps {
  activeTab: WebinarTabKey
  counts: WebinarTabCounts
  isSupport: boolean
  isAdmin: boolean
  onSelectTab: (tab: WebinarTabKey) => void
}

export function WebinarTabsBar({
  activeTab,
  counts,
  isSupport,
  isAdmin,
  onSelectTab,
}: WebinarTabsBarProps) {
  return (
    <div className="row">
      <div className="col-12 my-auto">
        <div className="rs_tabing rs_new_tab_design">
          <ul className="tabs">
            {WEBINAR_MANAGEMENT_TABS.filter((tab) =>
              tab.isVisible({ isSupport, isAdmin })
            ).map((tab) => {
              const isCurrent = activeTab === tab.key
              return (
                <li key={tab.key} className={`tab-link ${isCurrent ? 'current' : ''}`}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur()
                      onSelectTab(tab.key)
                    }}
                  >
                    <i
                      className={tab.iconClass}
                      style={tab.iconColor ? { color: tab.iconColor } : undefined}
                    />
                    <span>{tab.label}</span>
                    <span className="badge">{formatBadgeCount(counts[tab.key])}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
