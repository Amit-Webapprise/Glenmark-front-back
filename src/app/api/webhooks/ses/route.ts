import { NextRequest, NextResponse } from 'next/server'
import {
  campaign_audiences_email_data_event_type,
  campaign_audiences_email_data_mail_status,
  email_campaign_logs_mail_status,
} from '@prisma/client'
import prisma from '@/lib/prisma'

export async function POST(req: NextRequest) {
  const rawContent = await req.text()
  const headersObj = Object.fromEntries(req.headers.entries())

  await prisma.webhook_logs
    .create({
      data: {
        type: 'raw_received',
        raw_content: rawContent,
        headers: headersObj,
        created_at: new Date(),
      },
    })
    .catch(() => {})

  let snsMsg: Record<string, unknown> = {}
  try {
    snsMsg = JSON.parse(rawContent)
  } catch {
    return NextResponse.json({ status: 0, message: 'Invalid JSON' }, { status: 400 })
  }

  const msgType = String(snsMsg.Type || '')

  if (msgType === 'SubscriptionConfirmation' && snsMsg.SubscribeURL) {
    try {
      await fetch(String(snsMsg.SubscribeURL), { signal: AbortSignal.timeout(15000) })
      return NextResponse.json({ message: 'Subscription confirmed' })
    } catch {
      return NextResponse.json({ error: 'Subscription confirmation failed' }, { status: 400 })
    }
  }

  const sesPayload: Record<string, unknown> =
    typeof snsMsg.Message === 'string'
      ? JSON.parse(snsMsg.Message)
      : (snsMsg as Record<string, unknown>)

  const notificationType = String(sesPayload.notificationType || sesPayload.eventType || '')
  const mailObj = (sesPayload.mail as Record<string, unknown>) || {}
  const messageId = mailObj.messageId ? String(mailObj.messageId) : null

  if (!notificationType || !messageId) {
    return NextResponse.json({ message: 'OK' })
  }

  const log = await prisma.email_campaign_logs.findFirst({
    where: { message_id: messageId },
    orderBy: { id: 'desc' },
  })
  if (!log || !log.audiance_id) return NextResponse.json({ message: 'OK' })

  const aud = await prisma.campaign_audiences_email_data.findUnique({ where: { id: log.audiance_id } })
  if (!aud) return NextResponse.json({ message: 'OK' })

  const lower = notificationType.toLowerCase()
  let nextMailStatus: campaign_audiences_email_data_mail_status = aud.mail_status
  let nextLogStatus: email_campaign_logs_mail_status = log.mail_status
  let eventEnum: campaign_audiences_email_data_event_type | undefined
  const campUpdate: Record<string, unknown> = { updated_at: new Date() }

  if (lower === 'delivery') {
    nextMailStatus = 'sent'
    nextLogStatus = 'sent'
    eventEnum = 'delivery'
    campUpdate.delivered_count = { increment: 1 }
  } else if (lower === 'open') {
    eventEnum = 'open'
    campUpdate.open_count = { increment: 1 }
  } else if (lower === 'click') {
    eventEnum = 'click'
    campUpdate.click_count = { increment: 1 }
  } else if (lower === 'bounce') {
    nextMailStatus = 'failed'
    nextLogStatus = 'fail'
    eventEnum = 'bounce'
    campUpdate.bounce_count = { increment: 1 }
    await prisma.suppressions
      .create({
        data: {
          email: log.email,
          reason: 'bounce',
          suppressed_at: new Date(),
          created_by: 1,
          created_at: new Date(),
        },
      })
      .catch(() => {})
  } else if (lower === 'complaint') {
    nextMailStatus = 'failed'
    nextLogStatus = 'fail'
    eventEnum = 'complaint'
    campUpdate.complaint_count = { increment: 1 }
    await prisma.suppressions
      .create({
        data: {
          email: log.email,
          reason: 'complaint',
          suppressed_at: new Date(),
          created_by: 1,
          created_at: new Date(),
        },
      })
      .catch(() => {})
  }

  await prisma.$transaction([
    prisma.campaign_audiences_email_data.update({
      where: { id: aud.id },
      data: {
        mail_status: nextMailStatus,
        ...(eventEnum ? { event_type: eventEnum } : {}),
        updated_at: new Date(),
      },
    }),
    prisma.email_campaign_logs.update({
      where: { id: log.id },
      data: {
        mail_status: nextLogStatus,
        ses_response: JSON.stringify(sesPayload),
        updated_at: new Date(),
      },
    }),
    prisma.email_campaigns.update({
      where: { id: aud.campaign_id },
      data: campUpdate,
    }),
  ])

  return NextResponse.json({ message: 'OK' })
}
