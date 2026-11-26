import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const userId = Number(body.userId)
  const otp = String(body.otp || '').trim()
  const newPassword = String(body.newPassword || '')

  if (!userId || !otp) {
    return NextResponse.json({ status: 0, message: 'User ID and OTP are required.' }, { status: 400 })
  }

  const record = await prisma.user_otps.findFirst({
    where: {
      user_id: userId,
      otp,
      expires_at: { gte: new Date() },
    },
    orderBy: { id: 'desc' },
  })

  if (!record) {
    return NextResponse.json({ status: 0, message: 'Invalid or expired OTP.' }, { status: 400 })
  }

  if (newPassword) {
    if (newPassword.length < 6) {
      return NextResponse.json({ status: 0, message: 'Password must be at least 6 characters.' }, { status: 400 })
    }
    const hashed = await hashPassword(newPassword)
    await prisma.users.update({
      where: { id: userId },
      data: { password: hashed, is_password_change_required: 1, password_change_at: new Date() },
    })
  }

  return NextResponse.json({ status: 1, message: 'OTP verified successfully.' })
}
