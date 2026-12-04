import prisma from '@/models/prisma'
import { verifySingleEmail } from '@/services/bouncify'
import { dispatchTransactionalEmail, sendTemplatedViaSes } from '@/services/email'

export async function runProcessEmailSendQueue() {
  const limit = Number(process.env.EMAIL_SEND_PROCESS_LIMIT || 10)
  const pending = await prisma.email_send.findMany({
    where: { process_status: 0, email_send_status: 0, deleted_at: null },
    orderBy: { id: 'asc' },
    take: limit,
  })

  if (pending.length === 0) {
    return { summary: 'No pending email_send records.', details: { processed: 0 } }
  }

  await prisma.email_send.updateMany({
    where: { id: { in: pending.map((p) => p.id) } },
    data: { process_status: 1, updated_at: new Date() },
  })

  let sent = 0
  let failed = 0

  for (const row of pending) {
    const verification = await verifySingleEmail(row.to_email)
    if (!verification.deliverable && verification.result !== 'error') {
      const errResp = JSON.stringify({ status: false, error: 'Undeliverable email', details: verification })
      await prisma.email_send.update({
        where: { id: row.id },
        data: { email_send_status: 3, process_status: 3, response: errResp, updated_at: new Date() },
      })
      failed++
      continue
    }

    let emailData: Record<string, unknown> = {}
    try {
      emailData = JSON.parse(row.email_data || '{}')
    } catch {
      emailData = { html: row.email_data }
    }

    const htmlBody = String(
      emailData.html ||
        emailData.body ||
        `<div style="font-family:Arial,sans-serif;padding:20px;border-top:4px solid #ed1c24;">
          <h3>${row.subject}</h3>
          <p>${JSON.stringify(emailData)}</p>
        </div>`
    )

    const ccList = row.cc_email ? row.cc_email.split(',').map((s) => s.trim()).filter(Boolean) : undefined
    const res = await dispatchTransactionalEmail({
      to: row.to_email,
      cc: ccList,
      subject: row.subject,
      htmlBody,
    })

    await prisma.email_send.update({
      where: { id: row.id },
      data: {
        email_send_status: res.success ? 2 : 3,
        process_status: res.success ? 2 : 3,
        email_send_time: res.success ? new Date() : null,
        response: JSON.stringify(res),
        updated_at: new Date(),
      },
    })

    await prisma.fb_mail_log
      .create({
        data: {
          division_id: row.division_id,
          request_model_id: row.request_model_id,
          request_model_type: row.request_model_type,
          service_vendor_id: res.vendorId,
          to_email: row.to_email,
          cc_email: row.cc_email,
          subject: row.subject,
          event_type: 'fb_video_request',
          send_status: res.success ? 'Y' : 'F',
          j_data: row.email_data,
          response: JSON.stringify(res),
          sent_time: res.success ? new Date() : null,
          created_at: new Date(),
        },
      })
      .catch(() => {})

    if (res.success) sent++
    else failed++
  }

  return { summary: `Processed ${pending.length} email_send records (${sent} sent, ${failed} failed).`, details: { sent, failed } }
}

export async function runTransferEmailsToTemp() {
  const readyCampaigns = await prisma.email_campaigns.findMany({
    where: { deleted_at: null, status: 'pending' },
    take: 5,
  })
  let transferred = 0

  for (const camp of readyCampaigns) {
    const audiences = await prisma.campaign_audiences_email_data.findMany({
      where: { campaign_id: camp.id, mail_status: 'pending' },
      take: 200,
    })
    for (const aud of audiences) {
      const exists = await prisma.email_campaign_temp.findFirst({ where: { audiance_id: aud.id } })
      if (!exists) {
        await prisma.email_campaign_temp.create({
          data: {
            audiance_id: aud.id,
            email: aud.email,
            dynamic_template_data: aud.dynamic_template_data ?? {},
            status: 'pending',
            mail_status: 'not_sent',
            created_at: new Date(),
          },
        })
        transferred++
      }
    }
    if (audiences.length > 0) {
      await prisma.email_campaigns.update({
        where: { id: camp.id },
        data: { status: 'in_process', updated_at: new Date() },
      })
    }
  }

  return { summary: `Transferred ${transferred} campaign emails to temp queue.`, details: { transferred } }
}

export async function runVerifyEmailsFromTemp() {
  const unverified = await prisma.campaign_audiences_email_data.findMany({
    where: { verification_status: 'pending' },
    take: 20,
  })
  let verified = 0
  let invalid = 0

  for (const aud of unverified) {
    const res = await verifySingleEmail(aud.email)
    await prisma.campaign_audiences_email_data.update({
      where: { id: aud.id },
      data: {
        verification_status: res.deliverable ? 'verified' : 'not_verified',
        comment: res.message,
        updated_at: new Date(),
      },
    })
    if (res.deliverable) verified++
    else invalid++
  }

  return { summary: `Verified ${unverified.length} audience emails (${verified} valid, ${invalid} invalid).`, details: { verified, invalid } }
}

export async function runPrepareMailTemp() {
  const suppressed = await prisma.suppressions.findMany({ select: { email: true } })
  const suppressedSet = new Set(suppressed.map((s) => s.email.toLowerCase()))

  const tempRows = await prisma.email_campaign_temp.findMany({
    where: { status: 'pending', mail_status: 'not_sent' },
    take: 200,
  })

  let blocked = 0
  for (const row of tempRows) {
    if (suppressedSet.has(row.email.toLowerCase())) {
      await prisma.email_campaign_temp.update({
        where: { id: row.id },
        data: { status: 'failed', mail_status: 'fail', updated_at: new Date() },
      })
      blocked++
    }
  }

  return { summary: `Prepared ${tempRows.length} temp mail rows (${blocked} suppressed).`, details: { checked: tempRows.length, blocked } }
}

export async function runSendCampaignEmails() {
  const batchSize = Number(process.env.EMAIL_SEND_CHUNK_SIZE || 25)
  const pending = await prisma.email_campaign_temp.findMany({
    where: { status: 'pending', mail_status: 'not_sent' },
    orderBy: { id: 'asc' },
    take: batchSize,
  })

  if (pending.length === 0) {
    return { summary: 'No pending campaign temp emails.', details: { sent: 0 } }
  }

  await prisma.email_campaign_temp.updateMany({
    where: { id: { in: pending.map((p) => p.id) } },
    data: { status: 'in_queue', updated_at: new Date() },
  })

  let sent = 0
  let failed = 0

  for (const temp of pending) {
    const aud = await prisma.campaign_audiences_email_data.findUnique({ where: { id: temp.audiance_id } })
    if (!aud) continue
    const campaign = await prisma.email_campaigns.findUnique({ where: { id: aud.campaign_id } })
    const template = campaign?.template_id
      ? await prisma.templates.findUnique({ where: { id: campaign.template_id } })
      : null

    const dynData = (temp.dynamic_template_data || {}) as Record<string, unknown>
    const result = template?.template_uid
      ? await sendTemplatedViaSes({
          to: temp.email,
          templateName: template.template_uid,
          templateData: dynData,
          sourceEmail: campaign?.source_email || undefined,
        })
      : await dispatchTransactionalEmail({
          to: temp.email,
          subject: template?.subject_line || campaign?.campaign_name || 'Glenmark Live',
          htmlBody: template?.content_text || '<p>Glenmark Live Notification</p>',
        })

    await prisma.email_campaign_temp.update({
      where: { id: temp.id },
      data: {
        status: result.success ? 'completed' : 'failed',
        mail_status: result.success ? 'sent' : 'fail',
        updated_at: new Date(),
      },
    })

    await prisma.campaign_audiences_email_data.update({
      where: { id: aud.id },
      data: {
        mail_status: result.success ? 'sent' : 'failed',
        send_attempts: { increment: 1 },
        comment: result.error || 'Sent',
        updated_at: new Date(),
      },
    })

    await prisma.email_campaign_logs
      .create({
        data: {
          audiance_id: aud.id,
          email: temp.email,
          dynamic_template_data: temp.dynamic_template_data ?? {},
          status: result.success ? 'completed' : 'failed',
          mail_status: result.success ? 'sent' : 'fail',
          message_id: result.messageId || null,
          ses_response: (result.response || { error: result.error || 'failed' }) as object,
          created_at: new Date(),
        },
      })
      .catch(() => {})

    if (campaign) {
      await prisma.email_campaigns.update({
        where: { id: campaign.id },
        data: result.success ? { actual_send_count: { increment: 1 } } : { error_count: { increment: 1 } },
      })
    }

    if (result.success) sent++
    else failed++
  }

  return { summary: `Dispatched ${pending.length} campaign emails (${sent} sent, ${failed} failed).`, details: { sent, failed } }
}
