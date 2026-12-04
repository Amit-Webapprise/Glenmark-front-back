import prisma from '@/models/prisma'

export interface BouncifyResult {
  success: boolean
  deliverable: boolean
  result: string
  message: string
  data?: Record<string, unknown>
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function verifySingleEmail(email: string): Promise<BouncifyResult> {
  const normalized = email.trim().toLowerCase()
  if (!EMAIL_RE.test(normalized)) {
    return {
      success: false,
      deliverable: false,
      result: 'invalid',
      message: 'Invalid email format.',
    }
  }

  // Check verified_email_master cache first
  const cached = await prisma.verified_email_master.findFirst({
    where: { email: normalized },
    orderBy: { id: 'desc' },
  })
  if (cached && cached.reverify_date && cached.reverify_date >= new Date()) {
    const deliverable = cached.is_verify === 'Y'
    return {
      success: true,
      deliverable,
      result: deliverable ? 'deliverable' : 'undeliverable',
      message: deliverable ? 'Email verified from cache.' : 'Cached as undeliverable.',
    }
  }

  const vendor = await prisma.email_verification_service_vendor.findFirst({
    where: { platform: 'bouncify', status: 1 },
    orderBy: { id: 'desc' },
  })

  if (!vendor || !vendor.api_key) {
    return {
      success: false,
      deliverable: false,
      result: 'error',
      message: 'No active Bouncify vendor found.',
    }
  }

  try {
    const url = new URL('https://api.bouncify.io/v1/verify')
    url.searchParams.set('apikey', vendor.api_key)
    url.searchParams.set('email', normalized)

    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(30000),
    })
    const json = (await res.json()) as Record<string, unknown>

    if (!res.ok || !json.success) {
      return {
        success: false,
        deliverable: false,
        result: String(json.result || 'error'),
        message: String(json.message || 'Verification failed.'),
      }
    }

    const resultStr = String(json.result || '').toLowerCase()
    const deliverable = resultStr === 'deliverable'
    const reverify = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

    await prisma.verified_email_master
      .create({
        data: {
          verify_account_id: vendor.id,
          email: normalized,
          is_verify: deliverable ? 'Y' : 'N',
          last_verified_date: new Date(),
          reverify_date: reverify,
          created_at: new Date(),
        },
      })
      .catch(() => {})

    return {
      success: true,
      deliverable,
      result: resultStr || 'unknown',
      message: deliverable ? 'Email is deliverable.' : 'Email is not deliverable.',
      data: json,
    }
  } catch (err) {
    return {
      success: false,
      deliverable: false,
      result: 'error',
      message: err instanceof Error ? err.message : 'Bouncify request failed.',
    }
  }
}
