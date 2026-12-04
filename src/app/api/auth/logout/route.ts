import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { clearSessionCookies, getSession } from '@/lib/auth'

export async function POST() {
  const session = await getSession()
  if (session) {
    await prisma.portal_login_logs
      .create({
        data: {
          guard: session.role === 'Vendor' ? 'vendor' : 'web',
          login_type: 1,
          user_id: BigInt(session.userId),
          user_type: session.role,
          name: session.empName,
          username: session.userName,
          email: session.email,
          event: 'logout',
          logout_at: new Date(),
          status: 'success',
          created_at: new Date(),
        },
      })
      .catch(() => {})
  }
  const res = NextResponse.json({ status: 1, message: 'Logged out' })
  return clearSessionCookies(res)
}
