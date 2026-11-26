'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function SurveysAndPollsPage() {
  const [tab, setTab] = useState<'surveys' | 'polls'>('surveys')

  return (
    <div>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'surveys' ? 'active' : ''}`}
            onClick={() => setTab('surveys')}
          >
            Survey Management
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'polls' ? 'active' : ''}`}
            onClick={() => setTab('polls')}
          >
            Poll Management
          </button>
        </li>
      </ul>

      {tab === 'surveys' ? (
        <DataTablePage
          title="Survey Management"
          breadcrumb={['eCME', 'Surveys']}
          apiUrl="/api/ecme/surveys"
          searchPlaceholder="Search survey title..."
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'webinar_id', label: 'Webinar #' },
            { key: 'survey_title', label: 'Survey Title' },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
            },
            {
              key: 'created_at',
              label: 'Created',
              render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleDateString() : '-'),
            },
          ]}
        />
      ) : (
        <DataTablePage
          title="Poll Management"
          breadcrumb={['eCME', 'Polls']}
          apiUrl="/api/ecme/polls"
          searchPlaceholder="Search poll question..."
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'webinar_id', label: 'Webinar #' },
            { key: 'poll_title', label: 'Title' },
            { key: 'poll_question', label: 'Question' },
            { key: 'answer_type', label: 'Type' },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
            },
          ]}
        />
      )}
    </div>
  )
}
