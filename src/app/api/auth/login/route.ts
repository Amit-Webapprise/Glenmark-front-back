import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  attachSessionCookie,
  signSessionToken,
  UserRole,
  verifyLaravelBcrypt,
} from '@/lib/auth'
import { serializeData } from '@/lib/serialize'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const username = String(body.username || '').trim()
    const password = String(body.password || '')
    const portal = body.portal === 'vendor' ? 'vendor' : 'web'

    if (!username || !password) {
      return NextResponse.json(
        { status: 0, message: 'Username and password are required.' },
        { status: 400 }
      )
    }

    if (portal === 'vendor') {
      const vendor = await prisma.vendors.findFirst({
        where: {
          deleted_at: null,
          OR: [{ user_name: username }, { email: username }],
        },
      })
      if (!vendor) {
        return NextResponse.json({ status: 0, message: 'Vendor account does not exist.' }, { status: 401 })
      }
      const valid = await verifyLaravelBcrypt(password, vendor.password)
      if (!valid) {
        return NextResponse.json({ status: 0, message: 'Password is wrong.' }, { status: 401 })
      }
      if (vendor.status !== 1) {
        return NextResponse.json({ status: 403, message: 'Vendor account is inactive.' }, { status: 403 })
      }
      const token = await signSessionToken({
        userId: vendor.id,
        userName: vendor.user_name,
        empName: vendor.name,
        email: vendor.email,
        role: 'Vendor',
        divisionId: 0,
        teamTag: 'Vendor',
        positionCode: null,
      })
      const res = NextResponse.json({ status: 1, message: 'Login successfully!', role: 'Vendor' })
      return attachSessionCookie(res, token, 0)
    }

    const user = await prisma.users.findFirst({
      where: {
        deleted_at: null,
        OR: [{ user_name: username }, { email: username }],
      },
    })

    if (!user) {
      return NextResponse.json({ status: 0, message: 'Email does not exist.' }, { status: 401 })
    }

    const isValid = await verifyLaravelBcrypt(password, user.password)
    if (!isValid) {
      return NextResponse.json({ status: 0, message: 'Password is wrong.' }, { status: 401 })
    }

    const role = (user.role || 'Field') as UserRole
    if (!['Admin', 'Division', 'Field', 'Support'].includes(role)) {
      return NextResponse.json(
        { status: 0, message: 'The provided credentials do not match any active roles.' },
        { status: 403 }
      )
    }

    if (user.status !== 1) {
      return NextResponse.json(
        { status: 403, message: 'Your account is inactive. Please contact support.' },
        { status: 403 }
      )
    }

    // Resolve default active division
    let divisionId = user.division_id || 0
    if (role === 'Division' && divisionId === 0) {
      const userDiv = await prisma.user_has_divisions.findFirst({
        where: { user_id: user.id },
        orderBy: { id: 'asc' },
      })
      if (userDiv) divisionId = userDiv.division_id
    } else if (role === 'Admin' && divisionId === 0) {
      const firstDiv = await prisma.divisions.findFirst({
        where: { deleted_at: null, status: 1 },
        orderBy: { division_name: 'asc' },
      })
      if (firstDiv) divisionId = firstDiv.id
    }

    // Optional Admin 2FA check if configured & not yet bypassed
    if (role === 'Admin' && !body.otpVerified) {
      const twoFaEmails = await prisma.master_two_factor_emails.findMany({
        where: { status: 1, deleted_at: null },
        select: { id: true, email: true },
      })
      if (twoFaEmails.length > 0 && body.require2fa === true) {
        return NextResponse.json(
          serializeData({
            status: 3,
            user_id: user.id,
            emails: twoFaEmails.map((item) => {
              const [local, domain] = item.email.split('@')
              const masked = local
                ? `${local.split('.')[0]}**************${item.email.slice(-4)}`
                : item.email
              return { id: item.id, email: masked, rawDomain: domain }
            }),
          })
        )
      }
    }

    const token = await signSessionToken({
      userId: user.id,
      userName: user.user_name || '',
      empName: user.emp_name || user.user_name || 'User',
      email: user.email,
      role,
      divisionId,
      teamTag: String(user.team_tag || 'Virinchi'),
      positionCode: user.position_code,
    })

    // Record login audit entry (non-blocking)
    prisma.portal_login_logs
      .create({
        data: {
          guard: 'web',
          login_type: 1,
          user_id: BigInt(user.id),
          user_type: role,
          name: user.emp_name,
          username: user.user_name,
          email: user.email,
          ip_address: req.headers.get('x-forwarded-for') || '127.0.0.1',
          user_agent: req.headers.get('user-agent') || 'Next.js',
          event: 'login',
          login_at: new Date(),
          status: 'success',
          created_at: new Date(),
        },
      })
      .catch(() => {})

    const res = NextResponse.json({
      status: 1,
      message: 'Login successfully!',
      role,
      isPasswordChangeRequired: user.is_password_change_required === 0,
    })
    return attachSessionCookie(res, token, divisionId)
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { status: 0, message: 'Unable to authenticate right now.' },
      { status: 500 }
    )
  }
}
