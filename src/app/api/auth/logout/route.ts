import { NextResponse } from 'next/server'
import { clearSessionCookies } from '@/lib/auth'

export async function POST() {
  const res = NextResponse.json({ status: 1, message: 'Logged out successfully' })
  return clearSessionCookies(res)
}
