import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const email = String(body.email || '').trim()
  if (!email) {
    return NextResponse.json({ status: 0, message: 'Email is required.' }, { status: 400 })
  }

  const user = await prisma.users.findFirst({
    where: { deleted_at: null, OR: [{ user_name: email }, { email }] },
    select: { id: true, email: true, user_name: true },
  })

  if (!user) {
    return NextResponse.json({ status: 0, message: 'No active user found with that email.' }, { status: 404 })
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000))
  await prisma.user_otps.create({
    data: {
      user_id: user.id,
      email: user.email || user.user_name || email,
      otp,
      type: 'Forgot',
      expires_at: new Date(Date.now() + 3 * 60 * 1000),
      created_at: new Date(),
    },
  })

  return NextResponse.json({
    status: 1,
    message: 'OTP generated. Configure SMTP/SES in .env to dispatch externally.',
    userId: user.id,
  })
}
