'use client'

import Link from 'next/link'
import { Suspense } from 'react'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import { WebinarFilterPopover } from '@/components/webinar/management/WebinarFilterPopover'
import { WebinarModalRenderer } from '@/components/webinar/management/WebinarModalRenderer'
import { WebinarTableRow } from '@/components/webinar/management/WebinarTableRow'
import { WebinarTabsBar } from '@/components/webinar/management/WebinarTabsBar'
import { ATTACH_ELIGIBLE_TABS } from '@/constants/webinar-management'
import { useWebinarManagement } from '@/hooks/useWebinarManagement'

function buildPageNumbers(current: number, total: number): Array<number | '...'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: Array<number | '...'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('...')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push('...')
  pages.push(total)
  return pages
}

function WebinarManagementContent() {
  const wm = useWebinarManagement()

  const canCreateWebinar =
    wm.isAdmin || wm.isField || (wm.isDivision && wm.hasPermission('webinar_create'))
  const showQuickAnalyticsCol = wm.isDivision || wm.isAdmin
  const showAttachFileCol =
    (wm.isDivision || wm.isAdmin) &&
    ATTACH_ELIGIBLE_TABS.has(wm.activeTab) &&
    wm.hasPermission('webinar_content_add_update')

  const totalColumns =
    9 + (showQuickAnalyticsCol ? 1 : 0) + (showAttachFileCol ? 1 : 0)
  const startIndex = wm.total === 0 ? 0 : (wm.page - 1) * wm.limit + 1
  const endIndex = Math.min(wm.total, wm.page * wm.limit)

  const sortClass = (col: string) =>
    wm.sortBy === col
      ? wm.sortDir === 'asc'
        ? 'sorting sorting_asc'
        : 'sorting sorting_desc'
      : 'sorting'

  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  return (
    <div className="rs_white_shadow">
      <div className="row g-2 title_pd align-items-center">
        <div className="col-lg-auto col-md-auto col-sm-auto col-auto my-auto me-auto">
          <h2 className="main_title m-0">
            Webinar Management{' '}
            <span
              className="text-dark ms-1"
              title="Manage webinar approvals, designs, links, live streams, reports, and attached content"
              style={{ cursor: 'help' }}
            >
              <i className="fa-solid fa-circle-info" />
            </span>
          </h2>
        </div>
        {canCreateWebinar && (
          <div className="col-lg-auto col-md-auto col-sm-auto col-auto my-auto">
            <Link href="/ecme/create" className="btn btn-primary">
              <i className="fa fa-plus me-2" /> Create Webinar
            </Link>
          </div>
        )}
      </div>

      <div className="row">
        <div className="col-12">
          <div className="rs_tabing_detiles new_rs_tab_row">
            <WebinarTabsBar
              activeTab={wm.activeTab}
              counts={wm.counts}
              isSupport={wm.isSupport}
              isAdmin={wm.isAdmin}
              onSelectTab={wm.changeTab}
            />

            <div className="tab-content current">
              <div className="row justify-content-end g-2 mb-3">
                <div className="col-auto my-auto">
                  <WebinarFilterPopover
                    meta={wm.meta}
                    isSupport={wm.isSupport}
                    isDivision={wm.isDivision}
                    isAdmin={wm.isAdmin}
                    draftDivisionFilter={wm.draftDivisionFilter}
                    setDraftDivisionFilter={wm.setDraftDivisionFilter}
                    draftBrandIds={wm.draftBrandIds}
                    setDraftBrandIds={wm.setDraftBrandIds}
                    draftDtFrom={wm.draftDtFrom}
                    draftDtTo={wm.draftDtTo}
                    onDateChange={(from, to) => {
                      wm.setDraftDtFrom(from)
                      wm.setDraftDtTo(to)
                    }}
                    activeFilterCount={wm.activeFilterCount}
                    onApply={wm.applyFilters}
                    onReset={wm.resetFilters}
                  />
                </div>

                <div className="col-auto my-auto">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => wm.exportExcel('default')}
                  >
                    <img src="/assets/images/ho/export.png" alt="" className="me-1" /> Export
                  </button>
                </div>

                {(wm.isSupport || wm.isAdmin) && (
                  <div className="col-auto my-auto">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => wm.exportExcel('support')}
                    >
                      <img src="/assets/images/ho/export.png" alt="" className="me-1" /> Export 2
                    </button>
                  </div>
                )}
              </div>

              <div className="dataTables_wrapper">
                <div className="row align-items-center mb-3 g-2">
                  <div className="col-sm-6">
                    <div className="dataTables_length d-flex align-items-center gap-2">
                      <span>Show</span>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: 74 }}
                        value={wm.limit}
                        onChange={(e) => {
                          wm.setLimit(Number(e.target.value))
                          wm.setPage(1)
                        }}
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                      <span>entries</span>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="dataTables_filter d-flex justify-content-sm-end align-items-center gap-2">
                      <span>Search:</span>
                      <input
                        type="search"
                        className="form-control form-control-sm"
                        style={{ maxWidth: 260 }}
                        placeholder="Search webinar ID, topic, speaker..."
                        value={wm.searchInput}
                        onChange={(e) => wm.setSearchInput(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="white_table table-responsive">
                  <table
                    className="table table-striped table-bordered data-table-dr"
                    style={{ width: '100%' }}
                  >
                    <thead>
                      <tr>
                        <th>Sr No</th>
                        <th
                          className={sortClass('webinar_date')}
                          onClick={() => wm.toggleSort('webinar_date')}
                          style={{ cursor: 'pointer', minWidth: 165 }}
                        >
                          Schedule
                        </th>
                        <th
                          className={sortClass('topic')}
                          onClick={() => wm.toggleSort('topic')}
                          style={{ cursor: 'pointer', minWidth: 280 }}
                        >
                          Webinar Details
                        </th>
                        <th
                          className={sortClass('status')}
                          onClick={() => wm.toggleSort('status')}
                          style={{ cursor: 'pointer' }}
                        >
                          Status
                        </th>
                        <th style={{ minWidth: 190 }}>Speaker</th>
                        {showQuickAnalyticsCol && (
                          <th style={{ minWidth: 170 }}>Quick Analytics</th>
                        )}
                        <th style={{ minWidth: 200 }}>Links</th>
                        {showAttachFileCol && <th>Attach File</th>}
                        <th style={{ minWidth: 165 }}>Actions</th>
                        <th
                          className={sortClass('created_at')}
                          onClick={() => wm.toggleSort('created_at')}
                          style={{ cursor: 'pointer', minWidth: 115 }}
                        >
                          Created Date
                        </th>
                        <th
                          className={sortClass('approval_date')}
                          onClick={() => wm.toggleSort('approval_date')}
                          style={{ cursor: 'pointer', minWidth: 115 }}
                        >
                          Approval Date
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {wm.loading ? (
                        <tr>
                          <td colSpan={totalColumns} className="text-center py-5">
                            <GlenmarkLoader size="md" label="Loading webinars..." />
                          </td>
                        </tr>
                      ) : wm.rows.length === 0 ? (
                        <tr>
                          <td colSpan={totalColumns} className="text-center py-5 text-muted">
                            No webinars found matching your criteria.
                          </td>
                        </tr>
                      ) : (
                        wm.rows.map((row, idx) => (
                          <WebinarTableRow
                            key={row.id}
                            row={row}
                            srNo={(wm.page - 1) * wm.limit + idx + 1}
                            isOdd={idx % 2 === 0}
                            isAdmin={wm.isAdmin}
                            isSupport={wm.isSupport}
                            isDivision={wm.isDivision}
                            hasPermission={wm.hasPermission}
                            showQuickAnalyticsCol={showQuickAnalyticsCol}
                            showAttachFileCol={showAttachFileCol}
                            origin={origin}
                            onOpenModal={wm.setModal}
                          />
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="row align-items-center mt-3 g-2">
                  <div className="col-sm-5">
                    <div className="dataTables_info">
                      Showing {startIndex} to {endIndex} of {wm.total} entries
                    </div>
                  </div>
                  <div className="col-sm-7">
                    <div className="dataTables_paginate paging_simple_numbers">
                      <ul className="pagination justify-content-sm-end mb-0">
                        <li className={`page-item ${wm.page <= 1 ? 'disabled' : ''}`}>
                          <button
                            type="button"
                            className="page-link"
                            onClick={() => wm.setPage((p) => Math.max(1, p - 1))}
                            disabled={wm.page <= 1}
                          >
                            Previous
                          </button>
                        </li>
                        {buildPageNumbers(wm.page, wm.totalPages).map((p, idx) =>
                          p === '...' ? (
                            <li key={`dots-${idx}`} className="page-item disabled">
                              <span className="page-link">...</span>
                            </li>
                          ) : (
                            <li key={p} className={`page-item ${wm.page === p ? 'active' : ''}`}>
                              <button
                                type="button"
                                className="page-link"
                                onClick={() => wm.setPage(p)}
                              >
                                {p}
                              </button>
                            </li>
                          )
                        )}
                        <li className={`page-item ${wm.page >= wm.totalPages ? 'disabled' : ''}`}>
                          <button
                            type="button"
                            className="page-link"
                            onClick={() => wm.setPage((p) => Math.min(wm.totalPages, p + 1))}
                            disabled={wm.page >= wm.totalPages}
                          >
                            Next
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

      <WebinarModalRenderer
        modal={wm.modal}
        channels={wm.meta.channels}
        canApprove={wm.hasPermission('webinar_approve_reject')}
        onClose={() => wm.setModal({ type: 'none' })}
        onRefresh={wm.refresh}
      />
    </div>
  )
}

export default function WebinarsPage() {
  return (
    <Suspense
      fallback={
        <div className="rs_white_shadow py-5">
          <GlenmarkLoader size="md" label="Loading Webinar Management..." />
        </div>
      }
    >
      <WebinarManagementContent />
    </Suspense>
  )
}
