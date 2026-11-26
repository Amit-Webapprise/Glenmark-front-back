'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MailCampaignsPage() {
  const [name, setName] = useState('')
  const [reload, setReload] = useState(0)

  const createDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await fetch('/api/campaigns/email-campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign_name: name }),
    })
    setName('')
    setReload((n) => n + 1)
  }

  return (
    <div>
      <form onSubmit={createDraft} className="d-flex gap-2 mb-3" style={{ maxWidth: 440 }}>
        <input
          className="form-control form-control-sm"
          placeholder="New email campaign name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm">
          Create Draft
        </button>
      </form>
      <DataTablePage
        title="Email Campaigns"
        breadcrumb={['Mail', 'Email Campaigns']}
        apiUrl="/api/campaigns/email-campaigns"
        reloadTrigger={reload}
        statusTabs={[
          { label: 'All', value: 'all' },
          { label: 'Draft', value: 'draft' },
          { label: 'Pending', value: 'pending' },
          { label: 'In Progress', value: 'in_progress' },
          { label: 'Completed', value: 'completed' },
        ]}
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'campaign_name', label: 'Campaign Name', render: (r) => <strong>{String(r.campaign_name)}</strong> },
          { key: 'source_email', label: 'Sender' },
          { key: 'audience_count', label: 'Audience' },
          { key: 'actual_send_count', label: 'Sent' },
          { key: 'delivered_count', label: 'Delivered' },
          { key: 'open_count', label: 'Opens' },
          { key: 'click_count', label: 'Clicks' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={String(r.status)} /> },
        ]}
      />
    </div>
  )
}
