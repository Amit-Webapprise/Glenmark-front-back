import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { dispatchTransactionalEmail } from '@/lib/services/email'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const email = String(body.email || '').trim()
  if (!email) {
    return NextResponse.json({ status: 0, message: 'Email is required.' }, { status: 400 })
  }

  const user = await prisma.users.findFirst({
    where: { deleted_at: null, OR: [{ user_name: email }, { email }] },
    select: { id: true, email: true, user_name: true, emp_name: true },
  })

  if (!user) {
    return NextResponse.json({ status: 0, message: 'No active user found with that email.' }, { status: 404 })
  }

  const targetEmail = user.email || user.user_name || email
  const otp = String(Math.floor(100000 + Math.random() * 900000))
  await prisma.user_otps.create({
    data: {
      user_id: user.id,
      email: targetEmail,
      otp,
      type: 'Forgot',
      expires_at: new Date(Date.now() + 3 * 60 * 1000),
      created_at: new Date(),
    },
  })

  const mailRes = await dispatchTransactionalEmail({
    to: targetEmail,
    toName: user.emp_name || user.user_name || 'User',
    subject: 'Glenmark Live — Password Reset OTP',
    htmlBody: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border-top:5px solid #ed1c24;padding:24px;background:#ffffff;border:1px solid #eaebed;">
        <h2 style="color:#ed1c24;margin-top:0;">Password Reset Verification</h2>
        <p>Hello ${user.emp_name || user.user_name || 'User'},</p>
        <p>Use the following 6-digit OTP to reset your Glenmark Live password. It expires in 3 minutes:</p>
        <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#ed1c24;border:1px dashed #ed1c24;padding:12px 20px;text-align:center;margin:16px 0;">
          ${otp}
        </div>
        <p style="color:#5a6a85;font-size:12px;">If you did not request this, please ignore this email.</p>
      </div>
    `,
  })

  return NextResponse.json({
    status: 1,
    message: mailRes.success
      ? `OTP sent to ${targetEmail} via ${mailRes.provider === 'zepto' ? 'ZeptoMail' : 'AWS SES'}.`
      : `OTP generated in database (mail dispatch warning: ${mailRes.error || 'unconfigured'}).`,
    userId: user.id,
    dispatched: mailRes.success,
  })
}
