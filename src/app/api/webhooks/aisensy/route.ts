import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: NextRequest) {
  const raw = await req.text()
  let payload: Record<string, unknown> = {}
  try {
    payload = JSON.parse(raw)
  } catch {
    return NextResponse.json({ status: 0, message: 'Invalid JSON' }, { status: 400 })
  }

  const eventType = String(payload.event || payload.event_type || 'status')

  const log = await prisma.wp_aisensy_webhook_logs
    .create({
      data: {
        event_type: eventType.slice(0, 50),
        payload: payload as object,
        processed: false,
        created_at: new Date(),
      },
    })
    .catch(() => null)

  try {
    // Handle AiSensy Message.clicked events
    if (eventType === 'Message.clicked' && Array.isArray(payload.data)) {
      for (const click of payload.data as Array<Record<string, unknown>>) {
        const messageId = click.message_id ? String(click.message_id) : null
        const phone = click.from ? String(click.from).replace(/\D/g, '').slice(-10) : null
        const btn = String(click.button_text || click.title || click.button_id || 'Clicked')

        const whereClause = messageId
          ? { message_id: messageId }
          : phone
            ? { wp_no: { contains: phone } }
            : null

        if (whereClause) {
          const aud = await prisma.campaign_audiences_wp_data.findFirst({
            where: whereClause,
            orderBy: { id: 'desc' },
          })
          if (aud) {
            await prisma.campaign_audiences_wp_data.update({
              where: { id: aud.id },
              data: {
                event_type: 'clicked',
                clicked_button: btn,
                interacted_at: new Date(),
                last_webhook_response: click as object,
                updated_at: new Date(),
              },
            })
            await prisma.wp_campaigns.update({
              where: { id: aud.wp_campaign_id },
              data: { click_count: { increment: 1 }, updated_at: new Date() },
            })
          }
        }
      }
    }

    // Handle WhatsApp Business API entry[].changes[].value.{statuses,messages}
    if (Array.isArray(payload.entry)) {
      for (const entry of payload.entry as Array<Record<string, unknown>>) {
        const changes = (entry.changes as Array<Record<string, unknown>>) || []
        for (const ch of changes) {
          const val = (ch.value as Record<string, unknown>) || {}
          const statuses = (val.statuses as Array<Record<string, unknown>>) || []
          for (const st of statuses) {
            const msgId = st.id ? String(st.id) : null
            const statusStr = String(st.status || '').toLowerCase()
            if (!msgId || !statusStr) continue
            const aud = await prisma.campaign_audiences_wp_data.findFirst({
              where: { message_id: msgId },
              orderBy: { id: 'desc' },
            })
            if (aud) {
              await prisma.campaign_audiences_wp_data.update({
                where: { id: aud.id },
                data: {
                  message_status: statusStr,
                  ...(statusStr === 'delivered' ? { delivered_at: new Date() } : {}),
                  ...(statusStr === 'read' ? { read_at: new Date() } : {}),
                  last_webhook_response: st as object,
                  updated_at: new Date(),
                },
              })
            }
          }

          const messages = (val.messages as Array<Record<string, unknown>>) || []
          for (const msg of messages) {
            const from = msg.from ? String(msg.from).replace(/\D/g, '').slice(-10) : null
            const textObj = (msg.text as Record<string, unknown>) || {}
            const replyText = textObj.body ? String(textObj.body) : JSON.stringify(msg)
            if (from) {
              const aud = await prisma.campaign_audiences_wp_data.findFirst({
                where: { wp_no: { contains: from } },
                orderBy: { id: 'desc' },
              })
              if (aud) {
                await prisma.campaign_audiences_wp_data.update({
                  where: { id: aud.id },
                  data: {
                    event_type: 'replied',
                    last_reply_text: replyText.slice(0, 500),
                    interacted_at: new Date(),
                    last_webhook_response: msg as object,
                    updated_at: new Date(),
                  },
                })
              }
            }
          }
        }
      }
    }

    if (log) {
      await prisma.wp_aisensy_webhook_logs.update({
        where: { id: log.id },
        data: { processed: true, processed_at: new Date() },
      })
    }
  } catch (err) {
    console.error('AiSensy webhook processing error:', err)
  }

  return NextResponse.json({ status: 1, message: 'OK' })
}
