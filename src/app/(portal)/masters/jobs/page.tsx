'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { StatusBadge } from '@/components/DataTablePage'
import GlenmarkLoader from '@/components/GlenmarkLoader'

interface JobRow {
  name: string
  cron: string
  category: string
  description: string
  lastRun: {
    status: string
    durationMs: number
    summary: string
    ranAt: string
  } | null
}

export default function SchedulerJobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([])
  const [loading, setLoading] = useState(true)
  const [runningJob, setRunningJob] = useState<string | null>(null)
  const [filterCat, setFilterCat] = useState('All')

  const loadJobs = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/jobs', { cache: 'no-store' })
      const data = await res.json()
      if (data.status === 1) setJobs(data.jobs || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  const triggerJob = async (name: string) => {
    setRunningJob(name)
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: name }),
      })
      const data = await res.json()
      if (data.status === 1) {
        setJobs(data.jobs || [])
        toast.success(`${name}: ${data.result?.summary || 'Completed'}`)
      } else {
        toast.error(data.message || `Failed to run ${name}`)
      }
    } catch {
      toast.error(`Failed to run ${name}`)
    } finally {
      setRunningJob(null)
    }
  }

  const runEveryMinuteBatch = async () => {
    setRunningJob('__ALL__')
    try {
      const res = await fetch('/api/cron/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (data.status === 1) {
        toast.success(`Executed ${data.ran} scheduled 1-minute jobs.`)
        await loadJobs()
      } else {
        toast.error(data.message || 'Batch run failed')
      }
    } catch {
      toast.error('Batch run failed')
    } finally {
      setRunningJob(null)
    }
  }

  const categories = ['All', ...Array.from(new Set(jobs.map((j) => j.category)))]
  const visible = filterCat === 'All' ? jobs : jobs.filter((j) => j.category === filterCat)

  return (
    <div>
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <h4>Scheduler &amp; Background Jobs</h4>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-0">
              <li className="breadcrumb-item">Masters &amp; Admin</li>
              <li className="breadcrumb-item active">Scheduler &amp; Jobs</li>
            </ol>
          </nav>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={loadJobs}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={runEveryMinuteBatch}
            disabled={runningJob !== null}
          >
            <i className="bi bi-play-fill me-1"></i>
            {runningJob === '__ALL__' ? 'Running 1-Min Jobs...' : 'Run 1-Min Jobs Now'}
          </button>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`btn btn-sm ${filterCat === c ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setFilterCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="table-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>Command / Job</th>
                <th>Category</th>
                <th>Cron</th>
                <th>Description</th>
                <th>Last Run</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-muted">
                    <GlenmarkLoader size="sm" label="Loading jobs..." className="py-1" />
                  </td>
                </tr>
              ) : (
                visible.map((job) => (
                  <tr key={job.name}>
                    <td style={{ fontSize: 13 }}>
                      <code className="text-primary">{job.name}</code>
                    </td>
                    <td style={{ fontSize: 13 }}>{job.category}</td>
                    <td style={{ fontSize: 12 }}>
                      <code>{job.cron}</code>
                    </td>
                    <td style={{ fontSize: 12.5 }}>{job.description}</td>
                    <td style={{ fontSize: 12 }}>
                      {job.lastRun ? (
                        <div>
                          <StatusBadge value={job.lastRun.status} />{' '}
                          <span className="text-muted ms-1">({job.lastRun.durationMs}ms)</span>
                          <div className="text-muted mt-1">{job.lastRun.summary}</div>
                        </div>
                      ) : (
                        <span className="text-muted">Not run yet</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary py-0 px-2"
                        disabled={runningJob !== null}
                        onClick={() => triggerJob(job.name)}
                      >
                        {runningJob === job.name ? 'Running...' : 'Run'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
