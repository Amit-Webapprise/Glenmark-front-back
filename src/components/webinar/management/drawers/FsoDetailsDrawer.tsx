'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import { OffcanvasShell } from '@/components/webinar/management/OffcanvasShell'
import { getWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { FsoDetailsData } from '@/types/webinar'

export function FsoDetailsDrawer({
  userId,
  title,
  onClose,
}: {
  userId: number
  title: string
  onClose: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<FsoDetailsData | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    getWebinarManagementAction<FsoDetailsData>('fso-details', { userId })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : 'Failed to load creator details')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  return (
    <OffcanvasShell title={title || 'FSO Details'} onClose={onClose}>
      {loading ? (
        <GlenmarkLoader size="md" label="Loading creator details..." />
      ) : data ? (
        <div className="tab_table">
          <div className="table-responsive">
            <table className="table table-sm table-bordered">
              <tbody>
                <tr>
                  <td><b>Name</b></td>
                  <td>{data.name}</td>
                </tr>
                <tr>
                  <td><b>Employee ID</b></td>
                  <td>{data.employee_id}</td>
                </tr>
                <tr>
                  <td><b>Email ID</b></td>
                  <td>{data.email}</td>
                </tr>
                <tr>
                  <td><b>Mobile Number</b></td>
                  <td>{data.mobile}</td>
                </tr>
                <tr>
                  <td><b>Division</b></td>
                  <td>{data.division}</td>
                </tr>
                <tr>
                  <td><b>Territory Code</b></td>
                  <td>{data.territory_code}</td>
                </tr>
                <tr>
                  <td><b>Zone</b></td>
                  <td>{data.zone}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-muted text-center py-4">No details available.</div>
      )}
    </OffcanvasShell>
  )
}
