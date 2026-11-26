'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function FbTopicsPage() {
  const [topicName, setTopicName] = useState('')
  const [reload, setReload] = useState(0)

  const addTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topicName.trim()) return
    await fetch('/api/metalive/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic_name: topicName }),
    })
    setTopicName('')
    setReload((n) => n + 1)
  }

  return (
    <div>
      <form onSubmit={addTopic} className="d-flex gap-2 mb-3" style={{ maxWidth: 440 }}>
        <input
          className="form-control form-control-sm"
          placeholder="New FB Live topic name..."
          value={topicName}
          onChange={(e) => setTopicName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm">
          Add Topic
        </button>
      </form>
      <DataTablePage
        title="FB Live Topics"
        breadcrumb={['Meta Live', 'Topics']}
        apiUrl="/api/metalive/topics"
        reloadTrigger={reload}
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'topic_name', label: 'Topic Name' },
          { key: 'division_id', label: 'Division #' },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
          },
        ]}
      />
    </div>
  )
}
