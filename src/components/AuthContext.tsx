'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { UserRole } from '@/lib/auth'

export interface DivisionOption {
  id: number
  cluster_id?: number
  cluster_name?: string
  division_name: string
  division_code: string
  abbreviation: string | null
}

export interface AuthUser {
  id: number
  userName: string
  empName: string
  email: string | null
  role: UserRole
  divisionId: number
  divisionIds: number[]
  teamTag: string
  positionCode: string | null
}

interface AuthContextValue {
  user: AuthUser | null
  divisions: DivisionOption[]
  permissions: string[]
  loading: boolean
  refresh: () => Promise<void>
  switchDivision: (divisionId: number | number[]) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  divisions: [],
  permissions: [],
  loading: true,
  refresh: async () => {},
  switchDivision: async () => {},
  logout: async () => {},
})

const PUBLIC_CLIENT_PREFIXES = [
  '/login',
  '/forgot-password',
  '/vendor/login',
  '/consent',
  '/webinar/attendee',
  '/webinar/moderator',
]

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [divisions, setDivisions] = useState<DivisionOption[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' })
      if (!res.ok) {
        setUser(null)
        setDivisions([])
        setPermissions([])
        return
      }
      const data = await res.json()
      setUser(data.user || null)
      setDivisions(data.divisions || [])
      setPermissions(data.permissions || [])
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (PUBLIC_CLIENT_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      setLoading(false)
      return
    }
    refresh()
  }, [pathname, refresh])

  const switchDivision = useCallback(
    async (divisionIdOrIds: number | number[]) => {
      const divisionIds = Array.isArray(divisionIdOrIds)
        ? divisionIdOrIds
        : divisionIdOrIds > 0
          ? [divisionIdOrIds]
          : []
      await fetch('/api/auth/set-division', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ divisionIds }),
      })
      await refresh()
      router.refresh()
    },
    [refresh, router]
  )

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
    router.push('/login')
  }, [router])

  return (
    <AuthContext.Provider
      value={{ user, divisions, permissions, loading, refresh, switchDivision, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
