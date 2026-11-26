import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword, requireApiAuth, verifyLaravelBcrypt } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const body = await req.json()
  const currentPassword = String(body.currentPassword || '')
  const newPassword = String(body.newPassword || '')

  if (newPassword.length < 6) {
    return NextResponse.json(
      { status: 0, message: 'New password must be at least 6 characters.' },
      { status: 400 }
    )
  }

  const user = await prisma.users.findFirst({
    where: { id: session.userId, deleted_at: null },
  })
  if (!user) {
    return NextResponse.json({ status: 0, message: 'User not found' }, { status: 404 })
  }

  if (currentPassword) {
    const valid = await verifyLaravelBcrypt(currentPassword, user.password)
    if (!valid) {
      return NextResponse.json({ status: 0, message: 'Current password is incorrect.' }, { status: 400 })
    }
  }

  const hashed = await hashPassword(newPassword)
  await prisma.users.update({
    where: { id: user.id },
    data: {
      password: hashed,
      is_password_change_required: 1,
      password_change_at: new Date(),
      updated_at: new Date(),
    },
  })

  return NextResponse.json({ status: 1, message: 'Password updated successfully.' })
}
