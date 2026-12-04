'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthContext'
import DateRangePickerField from '@/components/DateRangePickerField'
import Select2Field from '@/components/Select2Field'

interface PieSlice {
  label: string
  value: number
  color: string
}

interface DashboardResponse {
  role: string
  dateRange: { dtFrom: string; dtTo: string }
  brands: Array<{ id: number; brand_name: string | null }>
  adminCounts: {
    totalDivision: number
    activeDivision: number
    inactiveDivision: number
    totalUsers: number
    activeUsers: number
    inactiveUsers: number
    totalDoctors: number
    activeDoctors: number
    inactiveDoctors: number
    totalUsersFields: number
    activeUsersFields: number
    inactiveUsersFields: number
  } | null
  supportData: {
    teamTag: string
    totalSupportFbUploadedVideo: number
    totalWebinarSupport: number
    totalRejectedByHO: number
    supportUsers: Array<{ id: number; name: string }>
    supportTable: Array<{
      userId: number
      name: string
      Video: number
      Post: number
      Boost: number
      ReportPending: number
      total: number
    }>
    workAnalyticsTable: Array<{
      user_id: number
      name: string
      Video: number
      Post: number
      Boost: number
      ReportPending: number
      Total: number
    }>
  } | null
  overview: {
    totalDigitalCoverage: number
    uniqueDigitalCoverage: number
    totalFbVideo: number
    fbLiveCount: number
    fbInProcessCount: number
    totalWebinar: number
    totalAteendee: number
    totalActivity: number
    WhatsappEngagedAudience: number
    EmailEngagedAudience: number
    totalActivitiesPlanned: number
    executionPercentage: number
    uniqueDoctorsEngaged: number
    activity: { total_images: number; total_videos: number; total_media: number }
    webinar_status_counts: { Cancelled: number; Scheduled: number; Completed: number }
    wp_campaign_status_counts: { Completed: number; Inprocess: number; Pending: number; Draft: number }
    mail_campaign_status_counts: { Completed: number; Inprocess: number; Pending: number; Draft: number }
  }
  metaLiveTab: {
    submittedVideos: number
    liveVideos: number
    rejectedVideos: number
    monthlyChart: { submitted: number[]; live: number[]; rejected: number[] }
    clusterDivisionTable: Array<{
      cluster_name: string
      total_videos: number
      total_views: number
      divisions: Array<{ division_name: string; video_count: number; video_views: number }>
    }>
    stateWiseDoctors: Array<{ state: string; total_doctors: number }>
  } | null
  webinarTab: {
    totalWebinars: number
    totalParticipants: number
    totalAttendance: number
    totalRatings: number
    monthlyChart: { created: number[]; scheduled: number[]; completed: number[]; cancelled: number[] }
    clusterDivisionData: Array<{
      cluster_name: string
      total_webinars: number
      total_attendees: number
      divisions: Array<{ division_name: string; webinars: number; attendees: number }>
    }>
    stateWiseDoctors: Array<{ state: string; total_doctors: number }>
  } | null
  posterTab: {
    activeActivity: number
    totalGeneratedMedia: number
    totalImage: number
    totalVideo: number
  } | null
  wpTab: {
    totalCampaign: number
    totalEngageAudience: number
    eventData: { Sent: number[]; Delivered: number[]; Read: number[]; Clicked: number[] }
  } | null
  mailTab: {
    totalTemplate: number
    totalEmailCamp: number
    totalEmailEngageAudience: number
    monthly: number[]
  } | null
}

type TabKey = 'overview' | 'meta' | 'webinar' | 'poster' | 'whatsapp' | 'mail'

const TABS: Array<{ key: TabKey; label: string; icon: string; color: string }> = [
  { key: 'overview', label: 'Overview', icon: 'fa-solid fa-chart-line', color: '#0d6efd' },
  { key: 'meta', label: 'Meta Live', icon: 'fa-brands fa-meta', color: '#0866FF' },
  { key: 'webinar', label: 'Webinar', icon: 'fa-solid fa-video', color: '#FF0000' },
  { key: 'poster', label: 'Poster Activity', icon: 'fa-solid fa-chart-area', color: '#7800ff' },
  { key: 'whatsapp', label: 'WhatsApp Campaign', icon: 'fa-brands fa-whatsapp', color: '#25D366' },
  { key: 'mail', label: 'Mail Campaign', icon: 'fa-solid fa-envelope', color: '#EA4335' },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function currentMonthDates() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = String(new Date(y, now.getMonth() + 1, 0).getDate()).padStart(2, '0')
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${lastDay}` }
}

function SvgPieChart({
  slices,
  isDonut = false,
  showBottomLegend = true,
}: {
  slices: PieSlice[]
  isDonut?: boolean
  showBottomLegend?: boolean
}) {
  const total = slices.reduce((acc, s) => acc + s.value, 0)
  const size = isDonut ? 210 : 220
  const cx = size / 2
  const cy = size / 2
  const outerR = isDonut ? 92 : 98
  const innerR = isDonut ? 62 : 0

  const arcs: Array<{ d: string; color: string; labelX: number; labelY: number; pct: number; label: string }> = []
  if (total > 0) {
    let startAngle = -Math.PI / 2
    for (const s of slices) {
      if (s.value <= 0) continue
      const angle = (s.value / total) * Math.PI * 2
      const endAngle = startAngle + angle
      // Handle full 100% slice cleanly using two half-arcs
      if (angle >= Math.PI * 2 - 0.0001) {
        const midAngle = startAngle + Math.PI
        const x1 = cx + outerR * Math.cos(startAngle)
        const y1 = cy + outerR * Math.sin(startAngle)
        const xm = cx + outerR * Math.cos(midAngle)
        const ym = cy + outerR * Math.sin(midAngle)
        let d = `M ${x1} ${y1} A ${outerR} ${outerR} 0 1 1 ${xm} ${ym} A ${outerR} ${outerR} 0 1 1 ${x1} ${y1} Z`
        if (innerR > 0) {
          const ix1 = cx + innerR * Math.cos(startAngle)
          const iy1 = cy + innerR * Math.sin(startAngle)
          const ixm = cx + innerR * Math.cos(midAngle)
          const iym = cy + innerR * Math.sin(midAngle)
          d += ` M ${ix1} ${iy1} A ${innerR} ${innerR} 0 1 0 ${ixm} ${iym} A ${innerR} ${innerR} 0 1 0 ${ix1} ${iy1} Z`
        }
        arcs.push({ d, color: s.color, labelX: cx, labelY: isDonut ? cy - (outerR + innerR) / 2 : cy, pct: 100, label: s.label })
      } else {
        const largeArc = angle > Math.PI ? 1 : 0
        const x1 = cx + outerR * Math.cos(startAngle)
        const y1 = cy + outerR * Math.sin(startAngle)
        const x2 = cx + outerR * Math.cos(endAngle)
        const y2 = cy + outerR * Math.sin(endAngle)
        let d = ''
        if (innerR > 0) {
          const ix2 = cx + innerR * Math.cos(endAngle)
          const iy2 = cy + innerR * Math.sin(endAngle)
          const ix1 = cx + innerR * Math.cos(startAngle)
          const iy1 = cy + innerR * Math.sin(startAngle)
          d = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix1} ${iy1} Z`
        } else {
          d = `M ${cx} ${cy} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`
        }
        const mid = startAngle + angle / 2
        const labelR = isDonut ? (outerR + innerR) / 2 : outerR * 0.56
        arcs.push({
          d,
          color: s.color,
          labelX: cx + labelR * Math.cos(mid),
          labelY: cy + labelR * Math.sin(mid),
          pct: Math.round((s.value / total) * 100),
          label: s.label,
        })
      }
      startAngle = endAngle
    }
  }

  return (
    <div className="d-flex flex-column align-items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {total === 0 ? (
          <>
            <circle cx={cx} cy={cy} r={outerR} fill="#E0E0E0" />
            {innerR > 0 && <circle cx={cx} cy={cy} r={innerR} fill="#FFFFFF" />}
          </>
        ) : (
          arcs.map((a, i) => (
            <g key={i}>
              <path d={a.d} fill={a.color} fillRule="evenodd" stroke="#ffffff" strokeWidth={1.5}>
                <title>
                  {a.label}: {a.pct}%
                </title>
              </path>
              {a.pct >= 8 && !isDonut && (
                <text
                  x={a.labelX}
                  y={a.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="700"
                >
                  {a.pct}%
                </text>
              )}
            </g>
          ))
        )}
        {isDonut && (
          <>
            <text x={cx} y={cy - 10} textAnchor="middle" fill="#6b7280" fontSize="13" fontWeight="600">
              Total
            </text>
            <text x={cx} y={cy + 14} textAnchor="middle" fill="#111827" fontSize="22" fontWeight="700">
              {total.toLocaleString()}
            </text>
          </>
        )}
      </svg>

      {showBottomLegend && (
        <div className="d-flex flex-wrap justify-content-center gap-3 mt-2" style={{ fontSize: 12.5 }}>
          {slices.map((s) => (
            <span key={s.label} className="d-inline-flex align-items-center gap-1">
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: s.color,
                  display: 'inline-block',
                }}
              />
              <span style={{ color: '#374151' }}>{s.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function StackedBarChart({
  series,
}: {
  series: Array<{ name: string; color: string; data: number[] }>
}) {
  const totals = MONTHS.map((_, idx) => series.reduce((acc, s) => acc + (s.data[idx] || 0), 0))
  const maxVal = Math.max(1, ...totals)

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-end gap-3 mb-2" style={{ fontSize: 12 }}>
        {series.map((s) => (
          <span key={s.name} className="d-inline-flex align-items-center gap-1">
            <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color, display: 'inline-block' }} />
            <span>{s.name}</span>
          </span>
        ))}
      </div>
      <div className="d-flex align-items-end justify-content-between gap-2 px-2 pt-3" style={{ height: 240, borderBottom: '1px solid #e5e7eb' }}>
        {MONTHS.map((m, idx) => {
          const monthTotal = totals[idx]
          const heightPct = Math.round((monthTotal / maxVal) * 100)
          return (
            <div key={m} className="d-flex flex-column align-items-center flex-fill" style={{ height: '100%' }}>
              <div className="mt-auto d-flex flex-column-reverse w-100" style={{ maxWidth: 26, height: `${heightPct}%`, minHeight: monthTotal > 0 ? 4 : 0 }}>
                {series.map((s) => {
                  const val = s.data[idx] || 0
                  if (val <= 0 || monthTotal === 0) return null
                  const segPct = (val / monthTotal) * 100
                  return (
                    <div
                      key={s.name}
                      style={{ height: `${segPct}%`, backgroundColor: s.color, borderRadius: 2 }}
                      title={`${m} - ${s.name}: ${val}`}
                    />
                  )
                })}
              </div>
              <span className="mt-1 text-muted" style={{ fontSize: 11 }}>
                {m}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function StateDoctorsChart({
  rows,
  title,
  accentColor = '#0d6efd',
}: {
  rows: Array<{ state: string; total_doctors: number }>
  title: string
  accentColor?: string
}) {
  const topRows = rows.slice(0, 12)
  const maxVal = Math.max(1, ...topRows.map((r) => r.total_doctors))

  if (topRows.length === 0) {
    return (
      <div className="d-flex align-items-center justify-content-center text-muted" style={{ height: 340 }}>
        No state-wise data available
      </div>
    )
  }

  return (
    <div style={{ height: 365, overflowY: 'auto', paddingRight: 4 }}>
      <div className="text-muted mb-2" style={{ fontSize: 12 }}>
        {title} (Top {topRows.length} States)
      </div>
      <div className="d-flex flex-column gap-2">
        {topRows.map((r) => {
          const pct = Math.max(4, Math.round((r.total_doctors / maxVal) * 100))
          return (
            <div key={r.state}>
              <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: 12.5 }}>
                <span className="fw-medium text-dark">{r.state}</span>
                <span className="fw-bold" style={{ color: accentColor }}>
                  {r.total_doctors.toLocaleString()}
                </span>
              </div>
              <div style={{ height: 8, backgroundColor: '#f1f3f5', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: accentColor,
                    borderRadius: 4,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function BrandMultiSelect({
  brands,
  selectedIds,
  onChange,
}: {
  brands: Array<{ id: number; brand_name: string | null }>
  selectedIds: number[]
  onChange: (ids: number[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  const filtered = brands.filter((b) =>
    (b.brand_name || '').toLowerCase().includes(search.toLowerCase())
  )
  const allSelected = brands.length > 0 && selectedIds.length === brands.length

  const toggleAll = () => {
    if (allSelected) {
      onChange([])
    } else {
      onChange(brands.map((b) => b.id))
    }
  }

  const toggleOne = (id: number) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id))
    } else {
      onChange([...selectedIds, id])
    }
  }

  const label =
    selectedIds.length === 0
      ? 'Select Brand'
      : selectedIds.length === brands.length
        ? 'All Brands Selected'
        : `${selectedIds.length} Brand(s) Selected`

  return (
    <div className="position-relative" style={{ minWidth: 200, width: 200 }}>
      <button
        type="button"
        className="form-select form-select-sm text-start bg-white"
        style={{ height: 38, borderColor: '#c2c2c2', fontSize: 13 }}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="d-inline-block text-truncate" style={{ maxWidth: 165 }}>
          {label}
        </span>
      </button>
      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm p-2"
          style={{ top: 'calc(100% + 4px)', left: 0, width: 240, zIndex: 1050 }}
        >
          <input
            type="text"
            className="form-control form-control-sm mb-2"
            placeholder="Search brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ maxHeight: 180, overflowY: 'auto' }}>
            <label className="d-flex align-items-center gap-2 py-1 px-1 mb-1 border-bottom" style={{ fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
              />
              <span className="fw-semibold">[Select all]</span>
            </label>
            {filtered.map((b) => (
              <label
                key={b.id}
                className="d-flex align-items-center gap-2 py-1 px-1"
                style={{ fontSize: 12.5, cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(b.id)}
                  onChange={() => toggleOne(b.id)}
                />
                <span className="text-truncate">{b.brand_name || `Brand #${b.id}`}</span>
              </label>
            ))}
            {filtered.length === 0 && (
              <div className="text-muted small text-center py-2">No brands found</div>
            )}
          </div>
          <div className="d-flex justify-content-between align-items-center pt-2 mt-1 border-top">
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none"
              style={{ fontSize: 12 }}
              onClick={() => onChange([])}
            >
              Clear All
            </button>
            <button
              type="button"
              className="btn btn-dark btn-sm px-2 py-0"
              style={{ fontSize: 12 }}
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const initialDates = currentMonthDates()

  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [dtFrom, setDtFrom] = useState(initialDates.from)
  const [dtTo, setDtTo] = useState(initialDates.to)
  const [selectedBrandIds, setSelectedBrandIds] = useState<number[]>([])
  const [assignTo, setAssignTo] = useState('')
  const [supportTab, setSupportTab] = useState<'pending' | 'completed'>('pending')

  const [appliedParams, setAppliedParams] = useState({
    dtFrom: initialDates.from,
    dtTo: initialDates.to,
    brandId: '',
    assignTo: '',
  })
  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const loadDashboard = useCallback(async (tab: TabKey, params: typeof appliedParams) => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      qs.set('tab', tab === 'overview' ? 'overview' : tab)
      if (params.dtFrom) qs.set('dtFrom', params.dtFrom)
      if (params.dtTo) qs.set('dtTo', params.dtTo)
      if (params.brandId) qs.set('brandIds', params.brandId)
      if (params.assignTo) qs.set('assignTo', params.assignTo)
      const res = await fetch(`/api/dashboard?${qs.toString()}`, { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        setData(json)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const divisionScopeKey = user?.divisionIds?.join(',') || String(user?.divisionId || 0)

  useEffect(() => {
    if (!authLoading && user) {
      loadDashboard(activeTab, appliedParams)
    }
  }, [authLoading, divisionScopeKey, user?.role, activeTab, appliedParams, loadDashboard])

  const handleApply = () => {
    setAppliedParams({
      dtFrom,
      dtTo,
      brandId: selectedBrandIds.join(','),
      assignTo,
    })
  }

  const handleReset = () => {
    const def = currentMonthDates()
    setDtFrom(def.from)
    setDtTo(def.to)
    setSelectedBrandIds([])
    setAssignTo('')
    setAppliedParams({ dtFrom: def.from, dtTo: def.to, brandId: '', assignTo: '' })
  }

  if (authLoading || (!data && loading)) {
    return (
      <div className="rs_white_shadow">
        <div className="text-center py-5">
          <div className="spinner-border text-danger" role="status" />
          <div className="mt-2 text-muted small">Loading dashboard...</div>
        </div>
      </div>
    )
  }

  const role = user?.role || data?.role || 'Division'
  const showAdminCards = role === 'Admin'
  const showSupportView = role === 'Support'
  const showFieldView = role === 'Field'
  const showDivisionView = !showAdminCards && !showSupportView && !showFieldView

  const ov = data?.overview
  const imgCount = ov?.activity.total_images ?? 0
  const vidCount = ov?.activity.total_videos ?? 0
  const fbInProc = ov?.fbInProcessCount ?? 0
  const fbLive = ov?.fbLiveCount ?? 0
  const wbCancel = ov?.webinar_status_counts.Cancelled ?? 0
  const wbSched = ov?.webinar_status_counts.Scheduled ?? 0
  const wbComp = ov?.webinar_status_counts.Completed ?? 0

  const wp = ov?.wp_campaign_status_counts || { Completed: 0, Inprocess: 0, Pending: 0, Draft: 0 }
  const mail = ov?.mail_campaign_status_counts || { Completed: 0, Inprocess: 0, Pending: 0, Draft: 0 }

  return (
    <div>
      <div className="rs_white_shadow">
        <h2 className="main_title">
          Dashboard
          <i
            className="fa-solid fa-circle-info text-dark ms-1"
            style={{ fontSize: 15, cursor: 'help' }}
            title="View a quick snapshot of all digital activities and performance across modules."
          />
        </h2>

        {/* Admin 4-Card Layout (matches dashboard.blade.php lines 664-780) */}
        {showAdminCards && data?.adminCounts && (
          <div className="row g-3 mt-1">
            <div className="col-lg-3 col-md-6 col-12">
              <div
                className="rs_white_box bottle_rs"
                style={{ backgroundImage: "url('/assets/images/division.png')" }}
              >
                <div className="rs_row_icon">
                  <div className="left">
                    <div className="rs_left">
                      <img src="/assets/images/1.png" alt="Division" />
                    </div>
                    <div className="rs_right">
                      <p style={{ color: '#1CA471' }}>{data.adminCounts.totalDivision}</p>
                      <span>Total Division</span>
                    </div>
                  </div>
                </div>
                <div className="rank_active green_after">
                  <div className="left_ac">
                    <h5>{data.adminCounts.activeDivision}</h5>
                    <p>Active</p>
                  </div>
                  <div className="right_ac">
                    <h5>{data.adminCounts.inactiveDivision}</h5>
                    <p>Inactive</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-3 col-md-6 col-12">
              <div
                className="rs_white_box bottle_rs"
                style={{ backgroundImage: "url('/assets/images/users.png')" }}
              >
                <div className="rs_row_icon">
                  <div className="left">
                    <div className="rs_left">
                      <img src="/assets/images/3.png" alt="Users" />
                    </div>
                    <div className="rs_right">
                      <p style={{ color: '#F6B42D' }}>{data.adminCounts.totalUsers}</p>
                      <span>Total Users</span>
                    </div>
                  </div>
                </div>
                <div className="rank_active third_rs">
                  <div className="left_ac">
                    <h5>{data.adminCounts.activeUsers}</h5>
                    <p>Active</p>
                  </div>
                  <div className="right_ac">
                    <h5>{data.adminCounts.inactiveUsers}</h5>
                    <p>Inactive</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-3 col-md-6 col-12">
              <div
                className="rs_white_box bottle_rs"
                style={{ backgroundImage: "url('/assets/images/doctors.png')" }}
              >
                <div className="rs_row_icon">
                  <div className="left">
                    <div className="rs_left">
                      <img src="/assets/images/4.png" alt="Doctors" />
                    </div>
                    <div className="rs_right">
                      <p style={{ color: '#E64E34' }}>{data.adminCounts.totalDoctors}</p>
                      <span>Total Doctors</span>
                    </div>
                  </div>
                </div>
                <div className="rank_active four_rs">
                  <div className="left_ac">
                    <h5>{data.adminCounts.activeDoctors}</h5>
                    <p>Active</p>
                  </div>
                  <div className="right_ac">
                    <h5>{data.adminCounts.inactiveDoctors}</h5>
                    <p>Inactive</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-3 col-md-6 col-12">
              <div
                className="rs_white_box bottle_rs"
                style={{ backgroundImage: "url('/assets/images/ho.png')" }}
              >
                <div className="rs_row_icon">
                  <div className="left">
                    <div className="rs_left">
                      <img src="/assets/images/2.png" alt="Field Users" />
                    </div>
                    <div className="rs_right">
                      <p style={{ color: '#9247EE' }}>{data.adminCounts.totalUsersFields}</p>
                      <span>Total Field Users</span>
                    </div>
                  </div>
                </div>
                <div className="rank_active second_rs">
                  <div className="left_ac">
                    <h5>{data.adminCounts.activeUsersFields}</h5>
                    <p>Active</p>
                  </div>
                  <div className="right_ac">
                    <h5>{data.adminCounts.inactiveUsersFields}</h5>
                    <p>Inactive</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Support Dashboard Layout (matches dashboard.blade.php lines 344-655) */}
        {showSupportView && data?.supportData && (
          <div>
            <div className="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
              {data.supportData.supportUsers.length > 0 && (
                <div style={{ width: 220 }}>
                  <Select2Field
                    id="assign_to"
                    placeholder="All Support Persons"
                    value={assignTo}
                    onChange={setAssignTo}
                    compact
                    options={data.supportData.supportUsers.map((su) => ({
                      value: String(su.id),
                      label: su.name,
                    }))}
                  />
                </div>
              )}
              <DateRangePickerField
                dtFrom={dtFrom}
                dtTo={dtTo}
                onChange={(f, t) => {
                  setDtFrom(f)
                  setDtTo(t)
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 38, width: 38 }}
                onClick={handleApply}
                title="Apply filter"
              >
                <i className="fa fa-search"></i>
              </button>
              <button
                type="button"
                className="btn btn-danger"
                style={{ height: 38, width: 38 }}
                onClick={handleReset}
                title="Reset"
              >
                <i className="fa fa-times"></i>
              </button>
            </div>

            <div className="rs_stats_cards mt-2">
              <div className="row g-4">
                <div className="col-xl-4 col-md-6">
                  <div className="rs_stat_card rs_blue_card">
                    <div className="rs_top_shape"></div>
                    <div className="rs_stat_icon">
                      <i className="fa-brands fa-meta"></i>
                    </div>
                    <div className="rs_stat_content">
                      <span>Total Uploaded Videos</span>
                      <h3>{data.supportData.totalSupportFbUploadedVideo.toLocaleString()}</h3>
                    </div>
                  </div>
                </div>
                <div className="col-xl-4 col-md-6">
                  <div className="rs_stat_card rs_green_card">
                    <div className="rs_top_shape"></div>
                    <div className="rs_stat_icon">
                      <i className="fa-solid fa-users"></i>
                    </div>
                    <div className="rs_stat_content">
                      <span>Total Webinars</span>
                      <h3>{data.supportData.totalWebinarSupport.toLocaleString()}</h3>
                    </div>
                  </div>
                </div>
                <div className="col-xl-4 col-md-6">
                  <div className="rs_stat_card rs_red_card">
                    <div className="rs_top_shape"></div>
                    <div className="rs_stat_icon">
                      <i className="fa-solid fa-ban"></i>
                    </div>
                    <div className="rs_stat_content">
                      <span>Rejected By HO</span>
                      <h3>{data.supportData.totalRejectedByHO.toLocaleString()}</h3>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rs_white_shadow mt-4">
              <div className="rs_new_tab_design mb-3">
                <ul className="tabs">
                  <li className={supportTab === 'pending' ? 'current' : ''}>
                    <button type="button" onClick={() => setSupportTab('pending')}>
                      <i className="fa-solid fa-chart-line" style={{ color: '#0d6efd' }}></i> Pending Work List
                    </button>
                  </li>
                  <li className={supportTab === 'completed' ? 'current' : ''}>
                    <button type="button" onClick={() => setSupportTab('completed')}>
                      <i className="fa-solid fa-chart-pie" style={{ color: '#1877F2' }}></i> Completed Work Summary
                    </button>
                  </li>
                </ul>
              </div>

              {supportTab === 'pending' ? (
                <div>
                  <h5 className="mb-3" style={{ fontSize: 15, fontWeight: 600 }}>
                    Support Work Report
                  </h5>
                  <div className="table-responsive">
                    <table className="table table-striped table-bordered align-middle text-center mb-0">
                      <thead>
                        <tr>
                          <th>Sr.No</th>
                          <th>Support Person</th>
                          <th>Video</th>
                          <th>Post</th>
                          <th>Boost</th>
                          <th>Report Pending</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.supportData.supportTable.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-muted py-3">
                              No pending assignments
                            </td>
                          </tr>
                        ) : (
                          data.supportData.supportTable.map((row, idx) => (
                            <tr key={row.userId}>
                              <td>{idx + 1}</td>
                              <td className="text-start">{row.name}</td>
                              <td>{row.Video || '-'}</td>
                              <td>{row.Post || '-'}</td>
                              <td>{row.Boost || '-'}</td>
                              <td>{row.ReportPending || '-'}</td>
                              <td className="fw-bold">{row.total || '-'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.supportData.supportTable.length > 0 && (
                        <tfoot>
                          <tr style={{ fontWeight: 'bold', backgroundColor: '#f8f9fa' }}>
                            <td></td>
                            <td>Total</td>
                            <td>
                              {data.supportData.supportTable.reduce((s, r) => s + r.Video, 0) || '-'}
                            </td>
                            <td>
                              {data.supportData.supportTable.reduce((s, r) => s + r.Post, 0) || '-'}
                            </td>
                            <td>
                              {data.supportData.supportTable.reduce((s, r) => s + r.Boost, 0) || '-'}
                            </td>
                            <td>
                              {data.supportData.supportTable.reduce((s, r) => s + r.ReportPending, 0) || '-'}
                            </td>
                            <td style={{ color: '#07529B', fontWeight: 700 }}>
                              {data.supportData.supportTable.reduce((s, r) => s + r.total, 0) || '-'}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              ) : (
                <div>
                  <h5 className="mb-3" style={{ fontSize: 15, fontWeight: 600 }}>
                    Work Analytics
                  </h5>
                  <div className="table-responsive">
                    <table className="table table-striped table-bordered align-middle text-center mb-0">
                      <thead>
                        <tr>
                          <th>Sr.No</th>
                          <th>Support Person</th>
                          <th>Video</th>
                          <th>Post</th>
                          <th>Boost</th>
                          <th>Report</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.supportData.workAnalyticsTable.map((row, idx) => (
                          <tr key={row.user_id}>
                            <td>{idx + 1}</td>
                            <td className="text-start">{row.name}</td>
                            <td>{row.Video || '-'}</td>
                            <td>{row.Post || '-'}</td>
                            <td>{row.Boost || '-'}</td>
                            <td>{row.ReportPending || '-'}</td>
                            <td className="fw-bold">{row.Total || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Field Dashboard Layout (matches dashboard.blade.php lines 254-343) */}
        {showFieldView && ov && (
          <div className="mt-2">
            <div className="d-flex justify-content-end align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <DateRangePickerField
                  dtFrom={dtFrom}
                  dtTo={dtTo}
                  onChange={(f, t) => {
                    setDtFrom(f)
                    setDtTo(t)
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ height: 38, width: 38 }}
                  onClick={handleApply}
                  title="Apply filter"
                >
                  <i className="fa fa-search"></i>
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ height: 38, width: 38 }}
                  onClick={handleReset}
                  title="Reset"
                >
                  <i className="fa fa-times"></i>
                </button>
              </div>
            </div>

            <div className="row g-3 mt-1">
              <div className="col-lg col-md-4 col-sm-6 col-12">
                <div className="new_chear_view new_rs_box_desing h-100" style={{ background: 'rgb(235 63 228 / 27%)', height: 145 }}>
                  <i className="fa-brands fa-digital-ocean bg-card-icon"></i>
                  <div>
                    <h4>{ov.totalDigitalCoverage.toLocaleString()}</h4>
                    <p className="mb-0">Total Digital Coverage</p>
                  </div>
                </div>
              </div>
              <div className="col-lg col-md-4 col-sm-6 col-12">
                <div className="new_chear_view new_rs_box_desing h-100" style={{ background: 'rgb(141 93 244 / 27%)', height: 145 }}>
                  <i className="fa-brands fa-meta bg-card-icon"></i>
                  <div>
                    <h4>{ov.totalFbVideo.toLocaleString()}</h4>
                    <p className="mb-0">Total Meta video</p>
                  </div>
                </div>
              </div>
              <div className="col-lg col-md-4 col-sm-6 col-12">
                <div className="new_chear_view new_rs_box_desing h-100" style={{ background: 'rgb(246 163 74 / 27%)', height: 145 }}>
                  <i className="fa-solid fa-users bg-card-icon"></i>
                  <div>
                    <h4>{ov.totalAteendee.toLocaleString()}</h4>
                    <p className="mb-0">Total Webinar</p>
                  </div>
                </div>
              </div>
              <div className="col-lg col-md-4 col-sm-6 col-12">
                <div className="new_chear_view new_rs_box_desing h-100" style={{ background: 'rgb(252 89 86 / 27%)', height: 145 }}>
                  <i className="fa-regular fa-images bg-card-icon"></i>
                  <div>
                    <h4>{ov.totalActivity.toLocaleString()}</h4>
                    <p className="mb-0">Total Activity (Image &amp; Video)</p>
                  </div>
                </div>
              </div>
              <div className="col-lg col-md-4 col-sm-6 col-12">
                <div
                  className="new_chear_view new_rs_box_desing h-100"
                  style={{ background: '#e2eaf5', padding: 15, borderRadius: 12, textAlign: 'left', justifyContent: 'center', height: 145 }}
                >
                  <i className="fa-solid fa-arrows-to-eye bg-card-icon"></i>
                  <div>
                    <div style={{ marginBottom: 6 }}>
                      <h4 style={{ fontSize: 18, fontWeight: 700, color: '#000', marginBottom: 2 }}>{ov.totalActivitiesPlanned.toLocaleString()}</h4>
                      <p style={{ fontSize: 12, color: '#555', margin: 0, padding: 0, fontWeight: 500 }}>Total Activities Planned</p>
                    </div>
                    <div style={{ borderTop: '1.5px solid #fff', margin: '6px 0' }} />
                    <div className="d-flex align-items-center justify-content-between">
                      <div style={{ flex: 1 }}>
                        <h4 style={{ fontSize: 15, fontWeight: 700, color: '#000', marginBottom: 2 }}>{ov.executionPercentage}%</h4>
                        <p style={{ fontSize: 11, color: '#555', margin: 0, padding: 0, fontWeight: 500 }}>Execution</p>
                      </div>
                      <div style={{ width: 1.5, height: 32, backgroundColor: '#fff', margin: '0 10px' }} />
                      <div style={{ flex: 1.2 }}>
                        <h4 style={{ fontSize: 15, fontWeight: 700, color: '#000', marginBottom: 2 }}>{ov.uniqueDoctorsEngaged.toLocaleString()}</h4>
                        <p style={{ fontSize: 11, color: '#555', margin: 0, padding: 0, fontWeight: 500 }}>Unique Doctors Engaged</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* HO / Division View (matches dashboard.blade.php lines 783-1318) */}
        {showDivisionView && (
          <div>
            {/* Single-row 6 Tabs + Filter Bar on the same row */}
            <div className="row align-items-end g-2 mb-2">
              <div className="col-lg-auto col-sm-auto col-12 me-auto">
                <div className="rs_new_tab_design">
                  <ul className="tabs">
                    {TABS.map((t) => (
                      <li key={t.key} className={activeTab === t.key ? 'current' : ''}>
                        <button type="button" onClick={() => setActiveTab(t.key)}>
                          <i className={t.icon} style={{ color: t.color }}></i>
                          {t.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-lg-auto col-sm-auto col-12">
                <div className="d-flex flex-wrap align-items-end gap-2">
                  {activeTab === 'overview' && (
                    <div>
                      <label className="form-label mb-1" style={{ fontSize: 12.5, fontWeight: 500 }}>
                        Select Brand
                      </label>
                      <BrandMultiSelect
                        brands={data?.brands || []}
                        selectedIds={selectedBrandIds}
                        onChange={setSelectedBrandIds}
                      />
                    </div>
                  )}

                  <div>
                    <label className="form-label mb-1" style={{ fontSize: 12.5, fontWeight: 500 }}>
                      Select Date
                    </label>
                    <div className="d-flex align-items-center gap-2">
                      <DateRangePickerField
                        dtFrom={dtFrom}
                        dtTo={dtTo}
                        onChange={(f, t) => {
                          setDtFrom(f)
                          setDtTo(t)
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ height: 38, width: 38 }}
                        onClick={handleApply}
                        title="Apply filter"
                      >
                        <i className="fa fa-search"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ height: 38, width: 38 }}
                        onClick={handleReset}
                        title="Reset"
                      >
                        <i className="fa fa-times"></i>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tab 1: Overview */}
            {activeTab === 'overview' && ov && (
              <div className="pt-2">
                {/* 6-column horizontal KPI card strip matching dashboard.blade.php lines 854-967 */}
                <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-6 g-3 mt-0">
                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: 'rgba(235, 63, 228, 0.27)' }}
                    >
                      <i className="fa-brands fa-digital-ocean bg-card-icon"></i>
                      <div>
                        <h4>{ov.totalDigitalCoverage.toLocaleString()}</h4>
                        <p>Total Digital Coverage</p>
                        <div style={{ borderTop: '1px solid #fce4fb', margin: '5px 0' }} />
                        <h4>{ov.uniqueDigitalCoverage.toLocaleString()}</h4>
                        <p className="mb-0">Unique Digital Coverage</p>
                      </div>
                    </div>
                  </div>

                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: 'rgba(141, 93, 244, 0.27)' }}
                    >
                      <i className="fa-brands fa-meta bg-card-icon"></i>
                      <div>
                        <h4>{ov.totalFbVideo.toLocaleString()}</h4>
                        <p>Total Meta video</p>
                      </div>
                      <Link href="/metalive/fblive" className="rs-link_bottom_fixed" title="Go to Meta Live">
                        <i className="fa-solid fa-link"></i>
                      </Link>
                    </div>
                  </div>

                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: 'rgba(246, 163, 74, 0.27)' }}
                    >
                      <i className="fa-solid fa-users bg-card-icon"></i>
                      <div>
                        <h4>{ov.totalWebinar.toLocaleString()}</h4>
                        <p>Total Webinar Count</p>
                        <div style={{ borderTop: '1px solid #fff5ec', margin: '5px 0' }} />
                        <h4>{ov.totalAteendee.toLocaleString()}</h4>
                        <p className="mb-0">Total Attendee Count</p>
                      </div>
                      <Link href="/ecme/webinars" className="rs-link_bottom_fixed" title="Go to Webinars">
                        <i className="fa-solid fa-link"></i>
                      </Link>
                    </div>
                  </div>

                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: 'rgba(252, 89, 86, 0.27)' }}
                    >
                      <i className="fa-regular fa-images bg-card-icon"></i>
                      <div>
                        <h4>{ov.totalActivity.toLocaleString()}</h4>
                        <p>Poster Activity</p>
                      </div>
                      <Link href="/posters/activities" className="rs-link_bottom_fixed" title="Go to Poster Activity">
                        <i className="fa-solid fa-link"></i>
                      </Link>
                    </div>
                  </div>

                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: 'rgba(13, 204, 35, 0.27)' }}
                    >
                      <i className="fa-brands fa-whatsapp bg-card-icon"></i>
                      <div>
                        <h4>{ov.WhatsappEngagedAudience.toLocaleString()}</h4>
                        <p>Whatsapp Engaged Audience</p>
                      </div>
                      <Link href="/whatsapp/campaigns" className="rs-link_bottom_fixed" title="Go to WhatsApp">
                        <i className="fa-solid fa-link"></i>
                      </Link>
                    </div>
                  </div>

                  <div className="col">
                    <div
                      className="new_chear_view new_rs_box_desing h-100"
                      style={{ background: '#e2eaf5', padding: 15, textAlign: 'left', justifyContent: 'center' }}
                    >
                      <i className="fa-solid fa-arrows-to-eye bg-card-icon"></i>
                      <div>
                        <div>
                          <h4 style={{ fontSize: 18 }}>{ov.totalActivitiesPlanned.toLocaleString()}</h4>
                          <p style={{ fontSize: 11.5, marginBottom: 4, padding: 0 }}>Total Activities Planned</p>
                        </div>
                        <div style={{ borderTop: '1.5px solid #ffffff', margin: '6px 0' }} />
                        <div className="d-flex align-items-center justify-content-between">
                          <div>
                            <h4 style={{ fontSize: 15 }}>{ov.executionPercentage}%</h4>
                            <p style={{ fontSize: 10.5, marginBottom: 0, padding: 0 }}>Execution</p>
                          </div>
                          <div style={{ width: 1.5, height: 30, backgroundColor: '#ffffff', margin: '0 8px' }} />
                          <div>
                            <h4 style={{ fontSize: 15 }}>{ov.uniqueDoctorsEngaged.toLocaleString()}</h4>
                            <p style={{ fontSize: 10.5, marginBottom: 0, padding: 0 }}>Unique Doctors Engaged</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Row 1: 3 Pie Charts matching dashboard.blade.php lines 968-986 */}
                <div className="row g-3 mt-2">
                  <div className="col-lg-4 col-md-6 col-12">
                    <div className="rs_white_shadow h-100">
                      <h2>Poster Activity Chart ({imgCount + vidCount})</h2>
                      <SvgPieChart
                        slices={[
                          { label: 'Image', value: imgCount, color: '#03A9F4' },
                          { label: 'Video', value: vidCount, color: '#FF4560' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="col-lg-4 col-md-6 col-12">
                    <div className="rs_white_shadow h-100">
                      <h2>Meta Live ({ov.totalFbVideo})</h2>
                      <SvgPieChart
                        slices={[
                          { label: 'In Process', value: fbInProc, color: '#9247EE' },
                          { label: 'Live', value: fbLive, color: '#FF4560' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="col-lg-4 col-md-6 col-12">
                    <div className="rs_white_shadow h-100">
                      <h2>Webinar ({ov.totalWebinar})</h2>
                      <SvgPieChart
                        slices={[
                          { label: 'Cancelled', value: ov.totalWebinar > 0 ? wbCancel : 0, color: '#FF4560' },
                          { label: 'Scheduled', value: ov.totalWebinar > 0 ? wbSched : 0, color: '#03A9F4' },
                          { label: 'Completed', value: ov.totalWebinar > 0 ? wbComp : 0, color: '#4CAF50' },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* Row 2: 2 Donut Charts matching dashboard.blade.php lines 987-1055 */}
                <div className="row g-3 mt-2">
                  <div className="col-lg-6 col-12">
                    <div className="rs_white_shadow h-100">
                      <h2>Whatsapp ({wp.Completed + wp.Inprocess + wp.Pending + wp.Draft})</h2>
                      <div className="row justify-content-center align-items-center">
                        <div className="col-auto">
                          <SvgPieChart
                            isDonut
                            showBottomLegend={false}
                            slices={[
                              { label: 'Completed', value: wp.Completed, color: '#9C27B0' },
                              { label: 'In Progress', value: wp.Inprocess, color: '#03A9F4' },
                              { label: 'Pending', value: wp.Pending, color: '#8BC34A' },
                              { label: 'Draft', value: wp.Draft, color: '#FF9800' },
                            ]}
                          />
                        </div>
                        <div className="col-auto">
                          <ul className="rs_chart_count">
                            <li>
                              <span style={{ background: '#9C27B0' }} /> Completed{' '}
                              <b style={{ color: '#9C27B0' }}>{wp.Completed}</b>
                            </li>
                            <li>
                              <span style={{ background: '#03A9F4' }} /> In Progress{' '}
                              <b style={{ color: '#03A9F4' }}>{wp.Inprocess}</b>
                            </li>
                            <li>
                              <span style={{ background: '#8BC34A' }} /> Pending{' '}
                              <b style={{ color: '#8BC34A' }}>{wp.Pending}</b>
                            </li>
                            <li>
                              <span style={{ background: '#FF9800' }} /> Draft{' '}
                              <b style={{ color: '#FF9800' }}>{wp.Draft}</b>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-lg-6 col-12">
                    <div className="rs_white_shadow h-100">
                      <h2>Email ({mail.Completed + mail.Inprocess + mail.Pending + mail.Draft})</h2>
                      <div className="row justify-content-center align-items-center">
                        <div className="col-auto">
                          <SvgPieChart
                            isDonut
                            showBottomLegend={false}
                            slices={[
                              { label: 'Completed', value: mail.Completed, color: '#9C27B0' },
                              { label: 'In Progress', value: mail.Inprocess, color: '#03A9F4' },
                              { label: 'Pending', value: mail.Pending, color: '#8BC34A' },
                              { label: 'Draft', value: mail.Draft, color: '#FF9800' },
                            ]}
                          />
                        </div>
                        <div className="col-auto">
                          <ul className="rs_chart_count">
                            <li>
                              <span style={{ background: '#9C27B0' }} /> Completed{' '}
                              <b style={{ color: '#9C27B0' }}>{mail.Completed}</b>
                            </li>
                            <li>
                              <span style={{ background: '#03A9F4' }} /> In Progress{' '}
                              <b style={{ color: '#03A9F4' }}>{mail.Inprocess}</b>
                            </li>
                            <li>
                              <span style={{ background: '#8BC34A' }} /> Pending{' '}
                              <b style={{ color: '#8BC34A' }}>{mail.Pending}</b>
                            </li>
                            <li>
                              <span style={{ background: '#FF9800' }} /> Draft{' '}
                              <b style={{ color: '#FF9800' }}>{mail.Draft}</b>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Meta Live */}
            {activeTab === 'meta' && (
              <div className="pt-2">
                {!data?.metaLiveTab ? (
                  <div className="text-center py-4 text-muted">Loading Meta Live analytics...</div>
                ) : (
                  <>
                    <div className="row g-3">
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(246, 163, 74, 0.27)' }}>
                          <i className="fa-solid fa-circle-check bg-card-icon"></i>
                          <div>
                            <h4>{data.metaLiveTab.submittedVideos.toLocaleString()}</h4>
                            <p className="mb-0">Submitted Videos</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(252, 89, 86, 0.27)' }}>
                          <i className="fa-regular fa-circle-play bg-card-icon"></i>
                          <div>
                            <h4>{data.metaLiveTab.liveVideos.toLocaleString()}</h4>
                            <p className="mb-0">Live Videos</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(13, 204, 35, 0.27)' }}>
                          <i className="fa-solid fa-ban bg-card-icon"></i>
                          <div>
                            <h4>{data.metaLiveTab.rejectedVideos.toLocaleString()}</h4>
                            <p className="mb-0">Rejected Videos</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="row g-3 mt-1">
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>Meta Live Chart</h2>
                          <StackedBarChart
                            series={[
                              { name: 'Submitted', color: '#00BFFF', data: data.metaLiveTab.monthlyChart.submitted },
                              { name: 'Live', color: '#28C76F', data: data.metaLiveTab.monthlyChart.live },
                              { name: 'Rejected', color: '#EA5455', data: data.metaLiveTab.monthlyChart.rejected },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>Cluster &amp; Division wise</h2>
                          <div className="table-responsive table-container">
                            <table className="table table-bordered table-sm mb-0">
                              <thead>
                                <tr>
                                  <th>Cluster / Division</th>
                                  <th>No. of Videos</th>
                                  <th>Video Views</th>
                                </tr>
                              </thead>
                              <tbody>
                                {data.metaLiveTab.clusterDivisionTable.length === 0 ? (
                                  <tr>
                                    <td colSpan={3} className="text-center text-muted">
                                      No data available
                                    </td>
                                  </tr>
                                ) : (
                                  data.metaLiveTab.clusterDivisionTable.map((c) => (
                                    <React.Fragment key={c.cluster_name}>
                                      <tr className="table-light fw-bold">
                                        <td>{c.cluster_name}</td>
                                        <td>{c.total_videos}</td>
                                        <td>{c.total_views.toLocaleString()}</td>
                                      </tr>
                                      {c.divisions.map((d) => (
                                        <tr key={d.division_name}>
                                          <td className="ps-4">{d.division_name}</td>
                                          <td>{d.video_count}</td>
                                          <td>{d.video_views.toLocaleString()}</td>
                                        </tr>
                                      ))}
                                    </React.Fragment>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>Meta Live - State Wise Total Doctors</h2>
                          <StateDoctorsChart
                            rows={data.metaLiveTab.stateWiseDoctors}
                            title="Doctors by State"
                            accentColor="#0866FF"
                          />
                        </div>
                      </div>
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>Meta Live - Total Doctors State Wise</h2>
                          <div className="table-responsive table-container">
                            <table className="table table-bordered table-sm mb-0">
                              <thead>
                                <tr className="table_primary fw-bold">
                                  <th>State</th>
                                  <th>Total Doctors</th>
                                </tr>
                              </thead>
                              <tbody>
                                {data.metaLiveTab.stateWiseDoctors.length === 0 ? (
                                  <tr>
                                    <td colSpan={2} className="text-center text-muted">
                                      No data available
                                    </td>
                                  </tr>
                                ) : (
                                  data.metaLiveTab.stateWiseDoctors.map((s) => (
                                    <tr key={s.state}>
                                      <td>{s.state}</td>
                                      <td>{s.total_doctors}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: Webinar */}
            {activeTab === 'webinar' && (
              <div className="pt-2">
                {!data?.webinarTab ? (
                  <div className="text-center py-4 text-muted">Loading Webinar analytics...</div>
                ) : (
                  <>
                    <div className="row g-3">
                      <div className="col-md-3 col-sm-6">
                        <div className="new_chear_view" style={{ background: 'rgba(141, 93, 244, 0.27)' }}>
                          <i className="fa-solid fa-chalkboard-user bg-card-icon"></i>
                          <div>
                            <h4>{data.webinarTab.totalWebinars}</h4>
                            <p className="mb-0">Total Webinars</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-3 col-sm-6">
                        <div className="new_chear_view" style={{ background: 'rgba(246, 163, 74, 0.27)' }}>
                          <i className="fa-solid fa-users-gear bg-card-icon"></i>
                          <div>
                            <h4>{data.webinarTab.totalParticipants}</h4>
                            <p className="mb-0">Total Registration</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-3 col-sm-6">
                        <div className="new_chear_view" style={{ background: 'rgba(252, 89, 86, 0.27)' }}>
                          <i className="fa-solid fa-users bg-card-icon"></i>
                          <div>
                            <h4>{data.webinarTab.totalAttendance}</h4>
                            <p className="mb-0">Total Attendance</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-3 col-sm-6">
                        <div className="new_chear_view" style={{ background: 'rgba(13, 204, 35, 0.27)' }}>
                          <i className="fa-regular fa-star bg-card-icon"></i>
                          <div>
                            <h4>{data.webinarTab.totalRatings}</h4>
                            <p className="mb-0">Total Ratings</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="row g-3 mt-1">
                      <div className="col-lg-4 col-md-4 col-sm-6 col-12">
                        <div className="rs_white_shadow h-100">
                          <h2>Webinars Chart</h2>
                          <StackedBarChart
                            series={[
                              { name: 'Created', color: '#F6B42D', data: data.webinarTab.monthlyChart.created },
                              { name: 'Scheduled', color: '#03A9F4', data: data.webinarTab.monthlyChart.scheduled },
                              { name: 'Completed', color: '#28C76F', data: data.webinarTab.monthlyChart.completed },
                              { name: 'Cancelled', color: '#EA5455', data: data.webinarTab.monthlyChart.cancelled },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="col-lg-4 col-md-4 col-sm-6 col-12">
                        <div className="rs_white_shadow h-100">
                          <h2>Registration | Attendee Chart</h2>
                          <SvgPieChart
                            slices={[
                              { label: 'Registrations', value: data.webinarTab.totalParticipants, color: '#03A9F4' },
                              { label: 'Attendees', value: data.webinarTab.totalAttendance, color: '#28C76F' },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="col-lg-4 col-md-4 col-sm-6 col-12">
                        <div className="rs_white_shadow h-100">
                          <h2>Cluster &amp; Division wise</h2>
                          <div className="table-responsive table-container">
                            <table className="table table-bordered table-sm mb-0">
                              <thead>
                                <tr>
                                  <th>Cluster / Division</th>
                                  <th>Total Webinars</th>
                                  <th>Total Attendees</th>
                                </tr>
                              </thead>
                              <tbody>
                                {data.webinarTab.clusterDivisionData.length === 0 ? (
                                  <tr>
                                    <td colSpan={3} className="text-center text-muted">
                                      No data available
                                    </td>
                                  </tr>
                                ) : (
                                  data.webinarTab.clusterDivisionData.map((c) => (
                                    <React.Fragment key={c.cluster_name}>
                                      <tr className="table-light fw-bold">
                                        <td>{c.cluster_name}</td>
                                        <td>{c.total_webinars}</td>
                                        <td>{c.total_attendees}</td>
                                      </tr>
                                      {c.divisions.map((d) => (
                                        <tr key={d.division_name}>
                                          <td className="ps-4">{d.division_name}</td>
                                          <td>{d.webinars}</td>
                                          <td>{d.attendees}</td>
                                        </tr>
                                      ))}
                                    </React.Fragment>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>GeCME - Webinar Statewise Attendees</h2>
                          <StateDoctorsChart
                            rows={data.webinarTab.stateWiseDoctors}
                            title="Attendees by State"
                            accentColor="#ed1c24"
                          />
                        </div>
                      </div>
                      <div className="col-lg-6">
                        <div className="rs_white_shadow h-100">
                          <h2>GeCME - Total Webinar Statewise Attendees</h2>
                          <div className="table-responsive table-container">
                            <table className="table table-bordered table-sm mb-0">
                              <thead>
                                <tr className="table_primary fw-bold">
                                  <th>State</th>
                                  <th>Total Doctors</th>
                                </tr>
                              </thead>
                              <tbody>
                                {data.webinarTab.stateWiseDoctors.length === 0 ? (
                                  <tr>
                                    <td colSpan={2} className="text-center text-muted">
                                      No data available
                                    </td>
                                  </tr>
                                ) : (
                                  data.webinarTab.stateWiseDoctors.map((s) => (
                                    <tr key={s.state}>
                                      <td>{s.state}</td>
                                      <td>{s.total_doctors}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 4: Poster Activity */}
            {activeTab === 'poster' && (
              <div className="pt-2">
                {!data?.posterTab ? (
                  <div className="text-center py-4 text-muted">Loading Poster Activity...</div>
                ) : (
                  <div className="row g-3">
                    <div className="col-md-3 col-sm-6">
                      <div className="new_chear_view" style={{ background: 'rgba(141, 93, 244, 0.27)' }}>
                        <i className="fa-solid fa-chart-area bg-card-icon"></i>
                        <div>
                          <h4>{data.posterTab.activeActivity}</h4>
                          <p className="mb-0">Poster Active Activity</p>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="new_chear_view" style={{ background: 'rgba(246, 163, 74, 0.27)' }}>
                        <i className="fa-solid fa-play bg-card-icon"></i>
                        <div>
                          <h4>{data.posterTab.totalGeneratedMedia}</h4>
                          <p className="mb-0">Total Generated Media</p>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="new_chear_view" style={{ background: 'rgba(252, 89, 86, 0.27)' }}>
                        <i className="fa-solid fa-photo-film bg-card-icon"></i>
                        <div>
                          <h4>{data.posterTab.totalImage}</h4>
                          <p className="mb-0">Total Image</p>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="new_chear_view" style={{ background: 'rgba(13, 204, 35, 0.27)' }}>
                        <i className="fa-regular fa-image bg-card-icon"></i>
                        <div>
                          <h4>{data.posterTab.totalVideo}</h4>
                          <p className="mb-0">Total Video</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: WhatsApp Campaign */}
            {activeTab === 'whatsapp' && (
              <div className="pt-2">
                {!data?.wpTab ? (
                  <div className="text-center py-4 text-muted">Loading WhatsApp Campaign data...</div>
                ) : (
                  <>
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="new_chear_view" style={{ background: 'rgba(141, 93, 244, 0.27)' }}>
                          <i className="fa-solid fa-bullhorn bg-card-icon"></i>
                          <div>
                            <h4>{data.wpTab.totalCampaign}</h4>
                            <p className="mb-0">Total Campaigns</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="new_chear_view" style={{ background: 'rgba(246, 163, 74, 0.27)' }}>
                          <i className="fa-solid fa-people-group bg-card-icon"></i>
                          <div>
                            <h4>{data.wpTab.totalEngageAudience}</h4>
                            <p className="mb-0">Engaged Audience</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="row g-3 mt-1">
                      <div className="col-lg-6">
                        <div className="rs_white_shadow">
                          <h2>WhatsApp Campaign Chart</h2>
                          <StackedBarChart
                            series={[
                              { name: 'Sent', color: '#00C853', data: data.wpTab.eventData.Sent },
                              { name: 'Delivered', color: '#2196F3', data: data.wpTab.eventData.Delivered },
                              { name: 'Read', color: '#FFC107', data: data.wpTab.eventData.Read },
                              { name: 'Clicked', color: '#9C27B0', data: data.wpTab.eventData.Clicked },
                            ]}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 6: Mail Campaign */}
            {activeTab === 'mail' && (
              <div className="pt-2">
                {!data?.mailTab ? (
                  <div className="text-center py-4 text-muted">Loading Mail Campaign data...</div>
                ) : (
                  <>
                    <div className="row g-3">
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(141, 93, 244, 0.27)' }}>
                          <i className="fa-solid fa-bullhorn bg-card-icon"></i>
                          <div>
                            <h4>{data.mailTab.totalEmailCamp}</h4>
                            <p className="mb-0">Total Campaigns</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(246, 163, 74, 0.27)' }}>
                          <i className="fa-solid fa-image-portrait bg-card-icon"></i>
                          <div>
                            <h4>{data.mailTab.totalTemplate}</h4>
                            <p className="mb-0">Total Templates</p>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="new_chear_view" style={{ background: 'rgba(252, 89, 86, 0.27)' }}>
                          <i className="fa-solid fa-people-group bg-card-icon"></i>
                          <div>
                            <h4>{data.mailTab.totalEmailEngageAudience}</h4>
                            <p className="mb-0">Engaged Audience</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="row g-3 mt-1">
                      <div className="col-lg-6">
                        <div className="rs_white_shadow">
                          <h2>Email Campaign Chart</h2>
                          <StackedBarChart
                            series={[{ name: 'Campaigns', color: '#03A9F4', data: data.mailTab.monthly }]}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
