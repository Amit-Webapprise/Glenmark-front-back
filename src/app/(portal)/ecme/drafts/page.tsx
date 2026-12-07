'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthContext'
import GlenmarkLoader from '@/components/GlenmarkLoader'

interface DraftWebinarRow {
  id: number
  webinar_type_id: number
  division_id: number
  topic_id: number | null
  webinar_date: string | null
  webinar_time: string | null
  webinar_step_status: string | null
  created_at: string | null
  divisionName: string
  topicName: string
  webinarTypeLabel: string
  brandNames: string[]
  webinarDateLabel: string
  webinarTimeLabel: string
  createdDateLabel: string
  createdTimeLabel: string
}

type SortKey =
  | ''
  | 'webinar_type'
  | 'division_name'
  | 'brand_name'
  | 'webinar_topic_name'
  | 'webinar_date'
  | 'webinar_time'
  | 'created_at'

function buildPageNumbers(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  const pages: Array<number | 'ellipsis'> = [1]
  if (current > 3) pages.push('ellipsis')
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)
  for (let p = start; p <= end; p++) pages.push(p)
  if (current < totalPages - 2) pages.push('ellipsis')
  pages.push(totalPages)
  return pages
}

export default function DraftWebinarsPage() {
  const { user, loading: authLoading } = useAuth()
  const [rows, setRows] = useState<DraftWebinarRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [sortBy, setSortBy] = useState<SortKey>('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const divisionParam = useMemo(() => {
    if (!user) return ''
    if (user.divisionIds && user.divisionIds.length > 0) return user.divisionIds.join(',')
    return user.divisionId ? String(user.divisionId) : ''
  }, [user])

  const fetchDrafts = useCallback(async () => {
    if (authLoading || !user) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        status: 'Draft',
        page: String(page),
        limit: String(limit),
      })
      if (search.trim()) qs.set('search', search.trim())
      if (divisionParam) qs.set('divisionIds', divisionParam)
      if (sortBy) {
        qs.set('sortBy', sortBy)
        qs.set('sortDir', sortDir)
      }
      const res = await fetch(`/api/webinars?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      const list = Array.isArray(data.items) ? (data.items as DraftWebinarRow[]) : []
      setRows(list)
      if (data.pagination) {
        setTotal(Number(data.pagination.total || 0))
        setTotalPages(Math.max(1, Number(data.pagination.totalPages || 1)))
      } else {
        setTotal(list.length)
        setTotalPages(1)
      }
    } catch {
      setRows([])
      setTotal(0)
      setTotalPages(1)
    } finally {
      setLoading(false)
    }
  }, [authLoading, user, page, limit, search, divisionParam, sortBy, sortDir])

  useEffect(() => {
    fetchDrafts()
  }, [fetchDrafts])

  const toggleSort = (col: Exclude<SortKey, ''>) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(col)
      setSortDir('asc')
    }
    setPage(1)
  }

  const sortClass = (col: Exclude<SortKey, ''>) => {
    if (sortBy !== col) return 'sorting'
    return sortDir === 'asc' ? 'sorting sorting_asc' : 'sorting sorting_desc'
  }

  const startEntry = total === 0 ? 0 : (page - 1) * limit + 1
  const endEntry = Math.min(page * limit, total)
  const pageNumbers = buildPageNumbers(page, totalPages)

  return (
    <div className="rs_white_shadow">
      <div className="row g-2 title_pd">
        <div className="col-lg-auto col-md-auto col-sm-auto col-auto my-auto me-auto">
          <h2 className="main_title m-0">
            Draft Webinar{' '}
            <a
              href="#"
              onClick={(e) => e.preventDefault()}
              className="text-dark ms-1"
              data-bs-toggle="tooltip"
              data-bs-placement="right"
              title="Track Draft Webinar"
            >
              <i className="fa-solid fa-circle-info"></i>
            </a>
          </h2>
        </div>
      </div>

      <div className="row">
        <div className="col-12">
          <div className="white_table">
            <div id="datatable_wrapper" className="dataTables_wrapper dt-bootstrap5 no-footer">
              <div className="row align-items-center">
                <div className="col-sm-12 col-md-6">
                  <div className="dataTables_length" id="datatable_length">
                    <label>
                      Show{' '}
                      <select
                        name="datatable_length"
                        aria-controls="datatable"
                        className="form-select form-select-sm"
                        value={limit}
                        onChange={(e) => {
                          setLimit(Number(e.target.value))
                          setPage(1)
                        }}
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>{' '}
                      entries
                    </label>
                  </div>
                </div>
                <div className="col-sm-12 col-md-6">
                  <div id="datatable_filter" className="dataTables_filter">
                    <label>
                      Search:
                      <input
                        type="search"
                        className="form-control form-control-sm"
                        placeholder=""
                        aria-controls="datatable"
                        autoComplete="off"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value)
                          setPage(1)
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="table-responsive">
                <table
                  id="datatable"
                  className="table table-striped table-bordered data-table-dr dataTable no-footer"
                  style={{ width: '100%' }}
                >
                  <thead>
                    <tr>
                      <th className="sorting_disabled">Sr No</th>
                      <th className="sorting_disabled">Action</th>
                      <th className={sortClass('webinar_type')} onClick={() => toggleSort('webinar_type')}>
                        Webinar Type
                      </th>
                      <th className={sortClass('division_name')} onClick={() => toggleSort('division_name')}>
                        Division Name
                      </th>
                      <th className={sortClass('brand_name')} onClick={() => toggleSort('brand_name')}>
                        Brand
                      </th>
                      <th className={sortClass('webinar_topic_name')} onClick={() => toggleSort('webinar_topic_name')}>
                        Topic
                      </th>
                      <th className={sortClass('webinar_date')} onClick={() => toggleSort('webinar_date')}>
                        Meeting Date
                      </th>
                      <th className={sortClass('webinar_time')} onClick={() => toggleSort('webinar_time')}>
                        Meeting Time
                      </th>
                      <th className={sortClass('created_at')} onClick={() => toggleSort('created_at')}>
                        Created Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={9} className="dataTables_empty text-center py-4">
                          <GlenmarkLoader size="sm" label="Loading drafts..." className="py-1" />
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="dataTables_empty text-center py-3">
                          No data available
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, idx) => (
                        <tr key={row.id} className={idx % 2 === 0 ? 'odd' : 'even'}>
                          <td>{(page - 1) * limit + idx + 1}</td>
                          <td>
                            <div className="button_group">
                              <Link href={`/ecme/create?id=${row.id}`} title="Edit Draft">
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="15.98"
                                  height="15.98"
                                  viewBox="0 0 15.98 15.98"
                                >
                                  <g id="Group_62333" data-name="Group 62333" transform="translate(101.407 5174.617)">
                                    <g id="Group_62345" data-name="Group 62345" transform="translate(-131.813 -5175)">
                                      <path
                                        id="Path_167222"
                                        data-name="Path 167222"
                                        d="M18.418,5.972,17.007,4.562a1.921,1.921,0,0,0-2.715,0L11.927,6.934,4.942,13.912A3.191,3.191,0,0,0,4,16.19v2.166a.626.626,0,0,0,.624.624H6.79a3.217,3.217,0,0,0,2.278-.942l6.984-6.978,2.366-2.372a1.914,1.914,0,0,0,0-2.709ZM8.182,17.151a1.955,1.955,0,0,1-1.392.58H5.248V16.19a1.945,1.945,0,0,1,.58-1.392L12.37,8.263l2.359,2.359L8.188,17.164ZM17.538,7.8,15.616,9.73,13.256,7.37l1.922-1.929a.671.671,0,0,1,.949,0l1.411,1.411a.665.665,0,0,1,.193.474.676.676,0,0,1-.193.474Zm.193,9.93H11.49a.624.624,0,1,0,0,1.248h6.242a.624.624,0,0,0,0-1.248Z"
                                        transform="translate(26.906 -3.117)"
                                        fill="#535353"
                                        stroke="rgba(0,0,0,0)"
                                        strokeWidth={1}
                                      />
                                    </g>
                                  </g>
                                </svg>
                              </Link>
                            </div>
                          </td>
                          <td>{row.webinarTypeLabel || (row.webinar_type_id === 2 ? 'Lite' : 'Prime')}</td>
                          <td>{row.divisionName || '-'}</td>
                          <td>
                            {Array.isArray(row.brandNames) && row.brandNames.length > 0 ? (
                              row.brandNames.map((brand, bIdx) => (
                                <span key={`${row.id}-brand-${bIdx}`} className="grey_label">
                                  {brand}
                                </span>
                              ))
                            ) : (
                              '-'
                            )}
                          </td>
                          <td>{row.topicName || '-'}</td>
                          <td>{row.webinarDateLabel || '-'}</td>
                          <td>{row.webinarTimeLabel || '-'}</td>
                          <td>
                            {row.createdDateLabel ? (
                              <p className="mb-0">
                                <span className="d-flex align-items-center">
                                  <i className="fa fa-calendar-alt me-2"></i>
                                  {row.createdDateLabel}
                                </span>
                                <span className="d-flex time_span">
                                  <i className="fa fa-clock me-2"></i>
                                  {row.createdTimeLabel}
                                </span>
                              </p>
                            ) : (
                              '-'
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="row align-items-center mt-2">
                <div className="col-sm-12 col-md-5">
                  <div className="dataTables_info" id="datatable_info" role="status" aria-live="polite">
                    Showing {startEntry} to {endEntry} of {total} entries
                  </div>
                </div>
                <div className="col-sm-12 col-md-7">
                  <div className="dataTables_paginate paging_simple_numbers" id="datatable_paginate">
                    <ul className="pagination">
                      <li className={`paginate_button page-item previous ${page <= 1 ? 'disabled' : ''}`}>
                        <button
                          type="button"
                          className="page-link"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          <i className="fa-solid fa-arrow-left me-2"></i> Previous
                        </button>
                      </li>
                      {pageNumbers.map((pNum, i) =>
                        pNum === 'ellipsis' ? (
                          <li key={`el-${i}`} className="paginate_button page-item disabled">
                            <span className="page-link">...</span>
                          </li>
                        ) : (
                          <li
                            key={pNum}
                            className={`paginate_button page-item ${page === pNum ? 'active' : ''}`}
                          >
                            <button type="button" className="page-link" onClick={() => setPage(pNum)}>
                              {pNum}
                            </button>
                          </li>
                        )
                      )}
                      <li className={`paginate_button page-item next ${page >= totalPages ? 'disabled' : ''}`}>
                        <button
                          type="button"
                          className="page-link"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next <i className="fa-solid fa-arrow-right ms-2"></i>
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
