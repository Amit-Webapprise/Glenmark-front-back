'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '@/components/AuthContext'
import { DEFAULT_WEBINAR_TAB_COUNTS, VALID_WEBINAR_TABS } from '@/constants/webinar-management'
import type {
  WebinarManagementItem,
  WebinarMetaOptions,
  WebinarModalState,
  WebinarTabCounts,
  WebinarTabKey,
} from '@/types/webinar'

export function useWebinarManagement() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, permissions, divisions, loading: authLoading } = useAuth()

  const role = user?.role || ''
  const isAdmin = role === 'Admin'
  const isSupport = role === 'Support'
  const isDivision = role === 'Division'
  const isField = role === 'Field'

  const hasPermission = useCallback(
    (name: string) => isAdmin || permissions.some((p) => p.trim() === name),
    [isAdmin, permissions]
  )

  const paramTab = searchParams.get('tab') as WebinarTabKey | null
  const initialTab: WebinarTabKey =
    paramTab && VALID_WEBINAR_TABS.has(paramTab) ? paramTab : 'all'

  const [activeTab, setActiveTab] = useState<WebinarTabKey>(initialTab)
  const [rows, setRows] = useState<WebinarManagementItem[]>([])
  const [counts, setCounts] = useState<WebinarTabCounts>(DEFAULT_WEBINAR_TAB_COUNTS)
  const [meta, setMeta] = useState<WebinarMetaOptions>({
    divisions: [],
    brands: [],
    channels: [],
  })
  const [loading, setLoading] = useState(true)

  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc' | ''>('')

  const [draftDivisionFilter, setDraftDivisionFilter] = useState('')
  const [draftBrandIds, setDraftBrandIds] = useState<string[]>([])
  const [draftDtFrom, setDraftDtFrom] = useState('')
  const [draftDtTo, setDraftDtTo] = useState('')

  const [appliedDivisionFilter, setAppliedDivisionFilter] = useState('')
  const [appliedBrandIds, setAppliedBrandIds] = useState<string[]>([])
  const [appliedDtFrom, setAppliedDtFrom] = useState('')
  const [appliedDtTo, setAppliedDtTo] = useState('')
  const [selectStatusFilter, setSelectStatusFilter] = useState(
    searchParams.get('selectStatus') || ''
  )

  const [modal, setModal] = useState<WebinarModalState>({ type: 'none' })
  const metaLoadedRef = useRef(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput])

  const activeFilterCount = useMemo(() => {
    let cnt = 0
    if (appliedDivisionFilter) cnt++
    if (appliedBrandIds.length > 0) cnt++
    if (appliedDtFrom && appliedDtTo) cnt++
    return cnt
  }, [appliedDivisionFilter, appliedBrandIds, appliedDtFrom, appliedDtTo])

  const buildQueryString = useCallback(
    (includeMeta: boolean) => {
      const sp = new URLSearchParams()
      sp.set('tab', activeTab)
      sp.set('page', String(page))
      sp.set('limit', String(limit))
      if (search) sp.set('search', search)
      if (sortBy && sortDir) {
        sp.set('sortBy', sortBy)
        sp.set('sortDir', sortDir)
      }
      if (appliedDivisionFilter) sp.set('divisionFilter', appliedDivisionFilter)
      if (appliedBrandIds.length > 0) sp.set('brandIds', appliedBrandIds.join(','))
      if (appliedDtFrom && appliedDtTo) {
        sp.set('dtFrom', appliedDtFrom)
        sp.set('dtTo', appliedDtTo)
      }
      if (selectStatusFilter) sp.set('selectStatus', selectStatusFilter)
      if (divisions.length > 0 && isDivision) {
        sp.set('divisionIds', divisions.map((d) => d.id).join(','))
      }
      if (includeMeta) sp.set('includeMeta', '1')
      return sp.toString()
    },
    [
      activeTab,
      page,
      limit,
      search,
      sortBy,
      sortDir,
      appliedDivisionFilter,
      appliedBrandIds,
      appliedDtFrom,
      appliedDtTo,
      selectStatusFilter,
      divisions,
      isDivision,
    ]
  )

  const fetchWebinars = useCallback(async () => {
    if (authLoading) return
    setLoading(true)
    try {
      const needMeta = !metaLoadedRef.current
      const qs = buildQueryString(needMeta)
      const res = await fetch(`/api/webinars/management?${qs}`)
      const json = await res.json()
      if (!res.ok || json.success === false) {
        throw new Error(json.error || 'Failed to load webinars')
      }
      setRows(json.items || [])
      if (json.counts) setCounts(json.counts)
      if (json.pagination) {
        setTotal(json.pagination.total || 0)
        setTotalPages(json.pagination.totalPages || 1)
      }
      if (json.meta) {
        setMeta(json.meta)
        metaLoadedRef.current = true
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load webinars')
    } finally {
      setLoading(false)
    }
  }, [authLoading, buildQueryString])

  useEffect(() => {
    fetchWebinars()
  }, [fetchWebinars])

  const changeTab = (tabKey: WebinarTabKey) => {
    setActiveTab(tabKey)
    setSelectStatusFilter('')
    setPage(1)
    const nextUrl = tabKey === 'all' ? '/ecme/webinars' : `/ecme/webinars?tab=${tabKey}`
    router.replace(nextUrl, { scroll: false })
  }

  const toggleSort = (column: string) => {
    if (sortBy !== column) {
      setSortBy(column)
      setSortDir('asc')
    } else if (sortDir === 'asc') {
      setSortDir('desc')
    } else {
      setSortBy('')
      setSortDir('')
    }
    setPage(1)
  }

  const applyFilters = () => {
    setAppliedDivisionFilter(draftDivisionFilter)
    setAppliedBrandIds(draftBrandIds)
    setAppliedDtFrom(draftDtFrom)
    setAppliedDtTo(draftDtTo)
    setPage(1)
  }

  const resetFilters = () => {
    setDraftDivisionFilter('')
    setDraftBrandIds([])
    setDraftDtFrom('')
    setDraftDtTo('')
    setAppliedDivisionFilter('')
    setAppliedBrandIds([])
    setAppliedDtFrom('')
    setAppliedDtTo('')
    setSelectStatusFilter('')
    setPage(1)
  }

  const exportExcel = (variant: 'default' | 'support') => {
    const qs = buildQueryString(false)
    const url =
      variant === 'support'
        ? `/api/webinars/management/export?${qs}&type=support`
        : `/api/webinars/management/export?${qs}`
    window.open(url, '_blank')
  }

  return {
    role,
    isAdmin,
    isSupport,
    isDivision,
    isField,
    hasPermission,
    activeTab,
    changeTab,
    rows,
    counts,
    meta,
    loading,
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    searchInput,
    setSearchInput,
    sortBy,
    sortDir,
    toggleSort,
    draftDivisionFilter,
    setDraftDivisionFilter,
    draftBrandIds,
    setDraftBrandIds,
    draftDtFrom,
    setDraftDtFrom,
    draftDtTo,
    setDraftDtTo,
    activeFilterCount,
    applyFilters,
    resetFilters,
    exportExcel,
    refresh: fetchWebinars,
    modal,
    setModal,
  }
}
