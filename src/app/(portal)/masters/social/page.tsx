'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function SocialMastersPage() {
  const [tab, setTab] = useState<'pages' | 'youtube' | 'hashtags'>('pages')

  return (
    <div>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'pages' ? 'active' : ''}`} onClick={() => setTab('pages')}>
            FB / IG Pages
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'youtube' ? 'active' : ''}`} onClick={() => setTab('youtube')}>
            YouTube Channels
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'hashtags' ? 'active' : ''}`} onClick={() => setTab('hashtags')}>
            Hashtags
          </button>
        </li>
      </ul>

      {tab === 'pages' && (
        <DataTablePage
          title="Page Master"
          breadcrumb={['Masters & Admin', 'Social Pages']}
          apiUrl="/api/masters/page-master"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'page_name', label: 'Page Name' },
            { key: 'facebook_page_id', label: 'FB Page ID' },
            { key: 'instagram_business_id', label: 'IG Business ID' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'youtube' && (
        <DataTablePage
          title="YouTube Channel Master"
          breadcrumb={['Masters & Admin', 'YouTube Channels']}
          apiUrl="/api/masters/youtube-channels"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'channel_name', label: 'Channel Name' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'hashtags' && (
        <DataTablePage
          title="Hashtag Master"
          breadcrumb={['Masters & Admin', 'Hashtags']}
          apiUrl="/api/masters/hashtags"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'hashtag', label: 'Hashtag' },
            { key: 'other_team_name', label: 'Team' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}
    </div>
  )
}
