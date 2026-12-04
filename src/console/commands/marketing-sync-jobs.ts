import prisma from '@/models/prisma'
import { generateQrCodePng } from '@/services/qrcode'
import { dispatchTransactionalEmail } from '@/services/email'

export async function runGenerateTemplateQr() {
  const limit = Number(process.env.QR_GENERATE_BATCH_LIMIT || 10)
  const doctors = await prisma.doctor_landing_page_uid.findMany({
    where: { qr_generate_status: 0, status: 1, deleted_at: null },
    take: limit,
  })

  if (doctors.length === 0) {
    return { summary: 'No pending QR generation records.' }
  }

  const baseDomain = (process.env.QR_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  let generated = 0

  for (const doc of doctors) {
    try {
      await prisma.doctor_landing_page_uid.update({
        where: { id: doc.id },
        data: { qr_generate_status: 1, updated_at: new Date() },
      })

      const slug = (doc.doctor_name || doc.uid).toLowerCase().replace(/[^a-z0-9]+/g, '') || doc.uid.toLowerCase()
      const suffix = Math.floor(100000 + Math.random() * 900000)
      const fileName = `qr${doc.uid}${suffix}.png`
      const qrSlug = fileName.replace(/\.png$/i, '').toLowerCase()
      const landingUrl = `${baseDomain}/${slug}/${qrSlug}`

      await generateQrCodePng(landingUrl, fileName)

      await prisma.doctor_landing_page_uid.update({
        where: { id: doc.id },
        data: {
          qr_image: fileName,
          qr_generate_status: 3,
          updated_at: new Date(),
        },
      })
      generated++
    } catch {
      await prisma.doctor_landing_page_uid.update({
        where: { id: doc.id },
        data: { qr_generate_status: 4, updated_at: new Date() },
      })
    }
  }

  return { summary: `Generated ${generated}/${doctors.length} QR codes.`, details: { generated } }
}

export async function runFinancialYearSync() {
  const now = new Date()
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  const label = `FY ${year}-${String(year + 1).slice(-2)}`
  const startDate = new Date(Date.UTC(year, 3, 1))
  const endDate = new Date(Date.UTC(year + 1, 2, 31))

  const existing = await prisma.financial_year_master.findFirst({ where: { display_label: label } })
  if (!existing) {
    await prisma.financial_year_master.updateMany({ data: { is_active: false } })
    await prisma.financial_year_master.create({
      data: {
        display_label: label,
        start_date: startDate,
        end_date: endDate,
        is_active: true,
        created_at: new Date(),
      },
    })
  }
  return { summary: `Financial year synced (${label}).`, details: { label } }
}

export async function runPruneExpiredSessions() {
  const cutoff = Math.floor(Date.now() / 1000) - 86400 * 7
  const deleted = await prisma.sessions.deleteMany({
    where: { last_activity: { lt: cutoff } },
  })
  return { summary: `Pruned ${deleted.count} expired session(s).`, details: { count: deleted.count } }
}

export async function runGenerateMarketingConfigurations() {
  const now = new Date()
  const monthId = now.getMonth() + 1
  const year = now.getFullYear()

  const exists = await prisma.marketing_activity_configurations.findFirst({
    where: { month_id: monthId, year, deleted_at: null },
  })

  if (!exists) {
    const start = new Date(Date.UTC(year, monthId - 1, 1))
    const end = new Date(Date.UTC(year, monthId, 0, 23, 59, 59))
    await prisma.marketing_activity_configurations.create({
      data: {
        month_id: monthId,
        year,
        planning_start_date_time: start,
        planning_end_date_time: end,
        execution_date_time: end,
        status: 1,
        created_at: new Date(),
      },
    })
    return { summary: `Created marketing configuration for ${monthId}/${year}.` }
  }
  return { summary: `Marketing configuration already exists for ${monthId}/${year}.` }
}

export async function runMarketingAutoApproveActivities() {
  const limit = Number(process.env.MARKETING_ACTIVITY_AUTO_APPROVE_LIMIT || 20)
  const autoRule = await prisma.module_automation_times.findFirst({
    where: { module_name: 'marketing_activity', status: 1, deleted_at: null },
  })
  const days = autoRule?.automation_days || 7
  const cutoff = new Date(Date.now() - days * 86400 * 1000)

  const candidates = await prisma.marketing_activity_assign.findMany({
    where: {
      deleted_at: null,
      activity_status: { in: ['PreHOApprovalPending', 'PostHOApprovalPending'] },
      updated_at: { lte: cutoff },
    },
    take: limit,
  })

  let approved = 0
  for (const act of candidates) {
    const nextStatus =
      act.activity_status === 'PreHOApprovalPending' ? 'PostAllocationPending' : 'Completed'
    await prisma.marketing_activity_assign.update({
      where: { id: act.id },
      data: { activity_status: nextStatus, updated_at: new Date() },
    })
    await prisma.marketing_activity_assign_timeline
      .create({
        data: {
          activity_assign_id: act.id,
          user_id: act.created_by || 1,
          user_name: 'System Scheduler',
          user_role: 'Admin',
          remarks: `Auto-approved after ${days} day(s)`,
          created_at: new Date(),
        },
      })
      .catch(() => {})
    approved++
  }

  return { summary: `Auto-approved ${approved} marketing activity record(s).`, details: { approved } }
}

export async function runConnectLiveFbToOma() {
  const limit = Number(process.env.FB_CONNECT_OMA_LIMIT || 20)
  const videos = await prisma.fb_video_requests.findMany({
    where: {
      deleted_at: null,
      oma_connect_fb: 0,
      fb_link: { not: null },
    },
    take: limit,
  })

  let connected = 0
  for (const v of videos) {
    const assign = await prisma.marketing_activity_assign.findFirst({
      where: { fb_video_request_id: v.id, deleted_at: null },
    })
    if (assign) {
      await prisma.fb_video_requests.update({
        where: { id: v.id },
        data: { oma_connect_fb: 1, updated_at: new Date() },
      })
      connected++
    }
  }

  return { summary: `Checked ${videos.length} FB Live video(s), connected ${connected} to OMA.`, details: { connected } }
}

export async function runMarketingDailyReminders() {
  const pending = await prisma.marketing_activity_assign.findMany({
    where: {
      deleted_at: null,
      activity_status: { in: ['PreAllocationPending', 'PreReviewPending', 'PostAllocationPending'] },
    },
    take: 50,
  })

  const userIds = Array.from(new Set(pending.map((p) => p.created_by).filter((id): id is number => Boolean(id))))
  const users =
    userIds.length > 0
      ? await prisma.users.findMany({
          where: { id: { in: userIds }, deleted_at: null },
          select: { id: true, email: true, emp_name: true },
        })
      : []

  let queued = 0
  for (const u of users) {
    if (!u.email) continue
    const count = pending.filter((p) => p.created_by === u.id).length
    await dispatchTransactionalEmail({
      to: u.email,
      toName: u.emp_name || 'User',
      subject: `Glenmark Live: ${count} Pending Marketing Activity Task(s)`,
      htmlBody: `<div style="font-family:Arial,sans-serif;border-top:4px solid #ed1c24;padding:20px;">
        <h3 style="color:#ed1c24;">Marketing Activity Daily Reminder</h3>
        <p>Dear ${u.emp_name || 'Team Member'},</p>
        <p>You currently have <strong>${count}</strong> pending marketing activity task(s) requiring attention.</p>
      </div>`,
    })
    queued++
  }

  return { summary: `Dispatched ${queued} marketing daily reminder email(s).`, details: { pending: pending.length, queued } }
}

export async function runProcessPendingViewsImport() {
  const pending = await prisma.import_views_logs.findMany({
    where: { status: 'pending' },
    take: 25,
  })
  let processed = 0
  for (const row of pending) {
    if (row.video_url && row.views !== null) {
      await prisma.fb_video_requests.updateMany({
        where: { fb_link: row.video_url, deleted_at: null },
        data: { video_views: Number(row.views), last_sync_at: new Date() },
      })
    }
    await prisma.import_views_logs.update({
      where: { id: row.id },
      data: { status: 'completed', updated_at: new Date() },
    })
    processed++
  }
  return { summary: `Processed ${processed} views import log entry(ies).`, details: { processed } }
}

export async function runVideoGenerationQueue() {
  const limit = Number(process.env.VIDEO_GENERATION_LIMIT || 10)
  const pending = await prisma.activity_analytics.findMany({
    where: { deleted_at: null, media_generation_status: 'pending' },
    take: limit,
  })
  return { summary: `Checked ${pending.length} pending poster/video generation record(s).`, details: { pending: pending.length } }
}
