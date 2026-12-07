import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import type { NextRequest } from 'next/server'
import type { webinar_request_timeline_type } from '@prisma/client'
import { getSessionWithPermissions, type requireApiAuth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import type { WebinarDateParts, WebinarManagementItem } from '@/types/webinar'

export type AuthSession = NonNullable<Awaited<ReturnType<typeof requireApiAuth>>['session']>

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const STATUS_DISPLAY_MAP: Record<string, string> = {
  ApprovalPending: 'Pending For Approval',
  UnderDesign: 'Under Design',
  UnderProcess: 'Under Process',
  Scheduled: 'Scheduled',
  Live: 'Live',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
  NoShow: 'No Show',
  Rejected: 'Rejected',
  Draft: 'Draft',
}

export function getSessionDivisionIds(session: AuthSession): number[] {
  const fromList = Array.isArray(session.divisionIds)
    ? session.divisionIds.filter((n): n is number => Number.isFinite(n) && n > 0)
    : []
  if (fromList.length > 0) return fromList
  return session.divisionId && session.divisionId > 0 ? [session.divisionId] : [1]
}

export function parseJsonObject(value: unknown): Record<string, unknown> {
  if (!value) return {}
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return {}
    }
  }
  return {}
}

export async function hasUserPermission(session: AuthSession, perm: string): Promise<boolean> {
  if (session.role === 'Admin') return true
  const ctx = await getSessionWithPermissions()
  const permissions = Array.isArray(ctx?.permissions) ? ctx.permissions : []
  return permissions.some((p: string) => String(p).trim() === perm)
}

export function getWebinarDisplayStatus(stepStatus: string, comment: string | null): string {
  if (stepStatus === 'Completed' && comment === 'Report_Pending') {
    return 'Report Pending'
  }
  return STATUS_DISPLAY_MAP[stepStatus] || stepStatus
}

export function formatUtcDateParts(
  webinarDate: Date | string,
  webinarTime: Date | string
): WebinarDateParts {
  const d = webinarDate instanceof Date ? webinarDate : new Date(String(webinarDate))
  const day = String(d.getUTCDate()).padStart(2, '0')
  const monthIdx = d.getUTCMonth()
  const year = d.getUTCFullYear()
  const monthYear = `${MONTHS_SHORT[monthIdx] || 'Jan'}, ${year}`
  const monthNum = String(monthIdx + 1).padStart(2, '0')
  const isoDate = `${year}-${monthNum}-${day}`
  const dmyDate = `${day}/${monthNum}/${year}`

  let hours = 0
  let minutes = 0
  if (webinarTime instanceof Date) {
    hours = webinarTime.getUTCHours()
    minutes = webinarTime.getUTCMinutes()
  } else {
    const str = String(webinarTime)
    const match = str.match(/(\d{1,2}):(\d{2})/)
    if (match) {
      hours = Number(match[1])
      minutes = Number(match[2])
    } else {
      const parsed = new Date(str)
      if (!Number.isNaN(parsed.getTime())) {
        hours = parsed.getUTCHours()
        minutes = parsed.getUTCMinutes()
      }
    }
  }

  const ampm = hours >= 12 ? 'PM' : 'AM'
  const h12 = hours % 12 || 12
  const timeLabel = `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`
  const time24 = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`

  return { day, monthYear, timeLabel, isoDate, time24, dmyDate }
}

export function formatLocalDateTime(value: Date | string | null | undefined): {
  dateLabel: string
  timeLabel: string
  fullLabel: string
} {
  if (!value) return { dateLabel: '-', timeLabel: '', fullLabel: '-' }
  const d = value instanceof Date ? value : new Date(String(value))
  if (Number.isNaN(d.getTime())) return { dateLabel: '-', timeLabel: '', fullLabel: '-' }
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = String(h % 12 || 12).padStart(2, '0')
  const dateLabel = `${dd}/${mm}/${yyyy}`
  const timeLabel = `${h12}:${m} ${ampm}`
  return { dateLabel, timeLabel, fullLabel: `${dateLabel} ${timeLabel}` }
}

export async function resolveFieldHierarchyIds(session: AuthSession): Promise<number[]> {
  if (session.role !== 'Field') return []
  const selfUser = await prisma.users.findUnique({
    where: { id: session.userId },
    select: { id: true, position_code: true },
  })
  if (!selfUser?.position_code) {
    return [session.userId]
  }

  const divisionIds = getSessionDivisionIds(session)
  const candidates = await prisma.users.findMany({
    where: {
      deleted_at: null,
      division_id: { in: divisionIds },
      position_code: { not: null },
    },
    select: { id: true, position_code: true, parent_position_code: true },
  })

  const childrenByParent = new Map<string, typeof candidates>()
  for (const u of candidates) {
    if (!u.parent_position_code) continue
    const list = childrenByParent.get(u.parent_position_code) || []
    list.push(u)
    childrenByParent.set(u.parent_position_code, list)
  }

  const visitedIds = new Set<number>([session.userId])
  const queue: string[] = [selfUser.position_code]
  const visitedPos = new Set<string>([selfUser.position_code])

  while (queue.length > 0) {
    const pos = queue.shift()!
    const kids = childrenByParent.get(pos) || []
    for (const kid of kids) {
      visitedIds.add(kid.id)
      if (kid.position_code && !visitedPos.has(kid.position_code)) {
        visitedPos.add(kid.position_code)
        queue.push(kid.position_code)
      }
    }
  }

  return Array.from(visitedIds)
}

export async function createWebinarTimelineEntry(params: {
  webinarId: number
  type: webinar_request_timeline_type
  remarks?: string | null
  session: AuthSession
}): Promise<void> {
  await prisma.webinar_request_timeline.create({
    data: {
      webinar_id: params.webinarId,
      user_id: params.session.userId,
      user_name: params.session.empName || params.session.userName || 'User',
      user_role: params.session.role || null,
      user_by_type: params.session.role === 'Vendor' ? 'Vendor' : 'User',
      type: params.type,
      remarks: params.remarks ?? null,
    },
  })
}

export async function savePublicStorageUpload(
  subDir: string,
  file: File,
  prefix = 'file'
): Promise<string> {
  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)
  const rawExt = path.extname(file.name || '').toLowerCase()
  const ext = rawExt && /^[.a-z0-9]{2,10}$/.test(rawExt) ? rawExt : '.bin'
  const randomSuffix = crypto.randomBytes(6).toString('hex')
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'file'
  const fileName = `${safePrefix}_${Date.now()}_${randomSuffix}${ext}`

  const targetDir = path.join(process.cwd(), 'public', 'storage', subDir)
  await mkdir(targetDir, { recursive: true })
  await writeFile(path.join(targetDir, fileName), buffer)
  return fileName
}

export function extractCsvNumberList(values: string[]): number[] {
  return values
    .flatMap((v) => v.split(','))
    .map((n) => Number(n.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
}

export async function parseRequestBody(req: NextRequest): Promise<{
  fields: Record<string, unknown>
  files: Record<string, File>
}> {
  const ct = req.headers.get('content-type') || ''
  if (ct.includes('multipart/form-data')) {
    const fd = await req.formData()
    const fields: Record<string, unknown> = {}
    const files: Record<string, File> = {}
    for (const [k, v] of fd.entries()) {
      if (v instanceof File && v.size > 0) {
        files[k] = v
      } else if (typeof v === 'string') {
        fields[k] = v
      }
    }
    return { fields, files }
  }
  const json = await req.json().catch(() => ({}))
  return { fields: (json || {}) as Record<string, unknown>, files: {} }
}

export function formatSpeakerNamesList(row: WebinarManagementItem): string {
  return row.speakers
    .map((s) => `${s.alias} ${s.name}`.trim())
    .filter(Boolean)
    .join(', ')
}
