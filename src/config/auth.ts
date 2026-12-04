import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import prisma from '@/models/prisma'

export const SESSION_COOKIE_NAME = 'gl_session'
export const DIVISION_COOKIE_NAME = 'gl_division_id'

export type UserRole = 'Admin' | 'Division' | 'Field' | 'Support' | 'Vendor'

export interface SessionPayload {
  userId: number
  userName: string
  empName: string
  email: string | null
  role: UserRole
  divisionId: number
  divisionIds?: number[]
  teamTag: string
  positionCode: string | null
  exp?: number
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'glenmark-live-2-next-dev-secret-2026'
  return new TextEncoder().encode(secret)
}

/**
 * Laravel hashes passwords with PHP `$2y$` prefix; bcryptjs uses `$2a$` / `$2b$`.
 */
export async function verifyLaravelBcrypt(plain: string, hashed: string | null): Promise<boolean> {
  if (!hashed) return false
  const normalized = hashed.startsWith('$2y$') ? `$2a$${hashed.slice(4)}` : hashed
  try {
    return await bcrypt.compare(plain, normalized)
  } catch {
    return false
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12)
}

export async function signSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getJwtSecret())
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret())
    return payload as unknown as SessionPayload
  } catch {
    return null
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null
  const session = await verifySessionToken(token)
  if (!session) return null

  const divisionOverride = cookieStore.get(DIVISION_COOKIE_NAME)?.value
  if (divisionOverride !== undefined) {
    if (divisionOverride === '0') {
      session.divisionIds = []
      session.divisionId = 0
    } else {
      const parsedIds = divisionOverride
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
      if (parsedIds.length > 0) {
        session.divisionIds = parsedIds
        session.divisionId = parsedIds[0]
      }
    }
  }
  return session
}

export async function getSessionWithPermissions() {
  const session = await getSession()
  if (!session) return null

  if (session.role === 'Vendor') {
    const vendor = await prisma.vendors.findFirst({
      where: { id: session.userId, deleted_at: null },
      select: { id: true, name: true, email: true, status: true },
    })
    if (!vendor) return null
    return {
      user: {
        id: vendor.id,
        userName: vendor.email || '',
        empName: vendor.name || 'Vendor',
        email: vendor.email,
        role: 'Vendor' as UserRole,
        divisionId: 0,
        teamTag: 'Vendor',
        positionCode: null,
      },
      divisions: [],
      permissions: ['vendor_portal'],
    }
  }

  const user = await prisma.users.findFirst({
    where: { id: session.userId, deleted_at: null },
    select: {
      id: true,
      user_name: true,
      emp_name: true,
      email: true,
      role: true,
      division_id: true,
      team_tag: true,
      position_code: true,
      status: true,
    },
  })

  if (!user || user.status !== 1) return null

  const userDivisions = await prisma.user_has_divisions.findMany({
    where: { user_id: user.id },
    select: { division_id: true },
  })
  const divisionIds = Array.from(
    new Set(
      [user.division_id, ...userDivisions.map((d) => d.division_id)].filter((id) => id > 0)
    )
  )

  const [divisionsRaw, clustersRaw] = await Promise.all([
    user.role === 'Admin'
      ? prisma.divisions.findMany({
          where: { deleted_at: null, status: 1 },
          select: { id: true, cluster_id: true, division_name: true, division_code: true, abbreviation: true },
          orderBy: { division_name: 'asc' },
        })
      : divisionIds.length > 0
        ? prisma.divisions.findMany({
            where: { id: { in: divisionIds }, deleted_at: null },
            select: { id: true, cluster_id: true, division_name: true, division_code: true, abbreviation: true },
            orderBy: { division_name: 'asc' },
          })
        : Promise.resolve([]),
    prisma.clusters.findMany({
      where: { deleted_at: null, status: 1 },
      select: { id: true, cluster_name: true },
    }),
  ])

  const clusterMap = new Map(clustersRaw.map((c) => [c.id, c.cluster_name]))
  const divisions = divisionsRaw.map((d) => ({
    ...d,
    cluster_name: clusterMap.get(d.cluster_id) || 'Other',
  }))

  // Resolve spatie permissions (direct + via roles)
  const modelTypes = ['App\\Models\\User', 'App\\\\Models\\\\User']
  const [directPerms, roleRows] = await Promise.all([
    prisma.model_has_permissions.findMany({
      where: { model_id: BigInt(user.id), model_type: { in: modelTypes } },
      select: { permission_id: true },
    }),
    prisma.model_has_roles.findMany({
      where: { model_id: BigInt(user.id), model_type: { in: modelTypes } },
      select: { role_id: true },
    }),
  ])

  const roleIds = roleRows.map((r) => r.role_id)
  const rolePerms =
    roleIds.length > 0
      ? await prisma.role_has_permissions.findMany({
          where: { role_id: { in: roleIds } },
          select: { permission_id: true },
        })
      : []

  const permIds = Array.from(
    new Set([...directPerms.map((p) => p.permission_id), ...rolePerms.map((p) => p.permission_id)])
  )

  const permissionRecords =
    permIds.length > 0
      ? await prisma.permissions.findMany({
          where: { id: { in: permIds } },
          select: { name: true },
        })
      : []

  const allowedDivSet = new Set(divisions.map((d) => d.id))
  const sessionDivIds = (session.divisionIds || []).filter(
    (id) => user.role === 'Admin' || allowedDivSet.has(id)
  )

  let activeDivisionIds: number[] = []
  if (sessionDivIds.length > 0) {
    activeDivisionIds = sessionDivIds
  } else if (session.divisionIds && session.divisionIds.length === 0 && user.role === 'Admin') {
    activeDivisionIds = []
  } else if (session.divisionId && (user.role === 'Admin' || allowedDivSet.has(session.divisionId))) {
    activeDivisionIds = [session.divisionId]
  } else if (user.role !== 'Admin' && divisions.length > 0) {
    activeDivisionIds = [divisions[0].id]
  }

  const activeDivisionId = activeDivisionIds[0] ?? (user.role === 'Admin' ? 0 : user.division_id)

  return {
    user: {
      id: user.id,
      userName: user.user_name || '',
      empName: user.emp_name || user.user_name || 'User',
      email: user.email,
      role: (user.role || 'Field') as UserRole,
      divisionId: activeDivisionId,
      divisionIds: activeDivisionIds,
      teamTag: String(user.team_tag || 'Virinchi'),
      positionCode: user.position_code,
    },
    divisions,
    permissions: permissionRecords.map((p) => p.name),
  }
}

export async function requireApiAuth(allowedRoles?: UserRole[]) {
  const session = await getSession()
  if (!session) {
    return {
      error: NextResponse.json({ status: 0, message: 'Unauthorized' }, { status: 401 }),
      session: null,
    }
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      error: NextResponse.json({ status: 0, message: 'Forbidden' }, { status: 403 }),
      session: null,
    }
  }
  return { error: null, session }
}

export function attachSessionCookie(res: NextResponse, token: string, divisionId?: number) {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  })
  if (divisionId !== undefined) {
    res.cookies.set(DIVISION_COOKIE_NAME, String(divisionId), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    })
  }
  return res
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE_NAME)
  res.cookies.delete(DIVISION_COOKIE_NAME)
  return res
}
