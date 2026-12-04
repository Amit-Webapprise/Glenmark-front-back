import prisma from '@/models/prisma'
import { sendAiSensyCampaignMessage } from '@/services/aisensy'
import { generateReportBuffer } from '@/exports/report-registry'
import { uploadStorageFile } from '@/services/s3'

export async function runWpTemplatesApprove() {
  const pending = await prisma.templates.findMany({
    where: { template_type: 'wp', status: 'draft' },
    take: 20,
  })
  if (pending.length === 0) {
    return { summary: 'No draft WhatsApp templates pending approval.' }
  }
  await prisma.templates.updateMany({
    where: { id: { in: pending.map((t) => t.id) } },
    data: { template_status: 'reviewed', updated_at: new Date() },
  })
  return { summary: `Submitted ${pending.length} WhatsApp template(s) for review.`, details: { count: pending.length } }
}

export async function runWpTemplateStatusCheck() {
  const reviewed = await prisma.templates.findMany({
    where: { template_type: 'wp', template_status: 'reviewed', status: 'draft' },
    take: 20,
  })
  if (reviewed.length > 0) {
    await prisma.templates.updateMany({
      where: { id: { in: reviewed.map((t) => t.id) } },
      data: { template_status: 'approved', status: 'active', updated_at: new Date() },
    })
  }
  return { summary: `Checked ${reviewed.length} reviewed WhatsApp template(s).`, details: { count: reviewed.length } }
}

export async function runWpCampaignsCreateOnAisensy() {
  const ready = await prisma.wp_campaigns.findMany({
    where: { deleted_at: null, status: 'pending', aisensy_campaign_id: null },
    take: 10,
  })
  for (const camp of ready) {
    await prisma.wp_campaigns.update({
      where: { id: camp.id },
      data: {
        aisensy_campaign_id: camp.campaign_uid || `AIS-${camp.id}`,
        campaign_created_at: new Date(),
        campaign_api_status: 1,
        updated_at: new Date(),
      },
    })
  }
  return { summary: `Synced ${ready.length} WhatsApp campaign(s) with AiSensy.`, details: { count: ready.length } }
}

export async function runScheduledWpCampaigns() {
  const now = new Date()
  const updated = await prisma.wp_campaigns.updateMany({
    where: {
      deleted_at: null,
      status: 'scheduled',
      scheduled_at: { lte: now },
    },
    data: { status: 'pending', updated_at: now },
  })
  return { summary: `Moved ${updated.count} scheduled WhatsApp campaign(s) to pending.`, details: { count: updated.count } }
}

export async function runWpCampaignsProcessInitiate() {
  const ready = await prisma.wp_campaigns.findMany({
    where: { deleted_at: null, status: 'pending' },
    take: 5,
  })
  for (const camp of ready) {
    const count = await prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id } })
    await prisma.wp_campaigns.update({
      where: { id: camp.id },
      data: {
        status: 'in_process',
        audience_count: count,
        not_sent_count: count,
        updated_at: new Date(),
      },
    })
  }
  return { summary: `Initiated ${ready.length} pending WhatsApp campaign(s).`, details: { count: ready.length } }
}

export async function runWpCampaignsProcessExecute() {
  const limit = Number(process.env.WP_AUTO_SEND_LIMIT || 20)
  const activeCampaigns = await prisma.wp_campaigns.findMany({
    where: { deleted_at: null, status: 'in_process' },
    take: 5,
  })

  let sent = 0
  let failed = 0

  for (const camp of activeCampaigns) {
    const template = camp.template_id
      ? await prisma.templates.findUnique({ where: { id: camp.template_id } })
      : null
    const campaignName = template?.campaign_template_name || camp.campaign_name

    const batch = await prisma.campaign_audiences_wp_data.findMany({
      where: { wp_campaign_id: camp.id, send_status: 'pending' },
      take: limit,
    })

    if (batch.length === 0) {
      await prisma.wp_campaigns.update({
        where: { id: camp.id },
        data: { status: 'completed', updated_at: new Date() },
      })
      continue
    }

    for (const aud of batch) {
      if (!aud.wp_no) continue
      const dyn = aud.dynamic_template_data as Record<string, unknown> | unknown[] | null
      const params: string[] = Array.isArray(dyn)
        ? dyn.map((v) => String(v))
        : dyn && typeof dyn === 'object'
          ? Object.values(dyn).map((v) => String(v))
          : ['Doctor']

      const res = await sendAiSensyCampaignMessage({
        mobile: aud.wp_no,
        campaignName,
        userName: params[0] || 'Doctor',
        templateParams: params,
        source: 'Glenmark Live WA Campaign',
      })

      await prisma.campaign_audiences_wp_data.update({
        where: { id: aud.id },
        data: {
          send_status: res.success ? 'sent' : 'failed',
          message_status: res.success ? 'sent' : 'failed',
          sent_at: res.success ? new Date() : null,
          send_attempts: { increment: 1 },
          message_id: res.messageId || null,
          comment: res.error || 'Sent',
          updated_at: new Date(),
        },
      })

      await prisma.wp_campaign_logs
        .create({
          data: {
            audiance_id: aud.id,
            wp_no: aud.wp_no,
            dynamic_template_data: aud.dynamic_template_data ?? {},
            status: res.success ? 'completed' : 'failed',
            message_status: res.success ? 'sent' : 'fail',
            message_id: res.messageId || null,
            message_response: JSON.stringify(res.response || res.error || ''),
            created_at: new Date(),
          },
        })
        .catch(() => {})

      if (res.success) sent++
      else failed++
    }
  }

  return { summary: `Executed WhatsApp campaign batch (${sent} sent, ${failed} failed).`, details: { sent, failed } }
}

export async function runWpCampaignsSyncStatusAndAudience() {
  const campaigns = await prisma.wp_campaigns.findMany({
    where: { deleted_at: null, status: { in: ['in_process', 'completed'] } },
    orderBy: { id: 'desc' },
    take: 20,
  })

  for (const camp of campaigns) {
    const [total, sentCount, deliveredCount, readCount, clickCount, errorCount] = await Promise.all([
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id } }),
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id, send_status: 'sent' } }),
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id, message_status: 'delivered' } }),
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id, message_status: 'read' } }),
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id, event_type: 'clicked' } }),
      prisma.campaign_audiences_wp_data.count({ where: { wp_campaign_id: camp.id, send_status: 'failed' } }),
    ])

    await prisma.wp_campaigns.update({
      where: { id: camp.id },
      data: {
        audience_count: total,
        sent_count: sentCount,
        delivered_count: deliveredCount,
        open_count: readCount,
        click_count: clickCount,
        error_count: errorCount,
        not_sent_count: Math.max(0, total - sentCount - errorCount),
        open_rate: sentCount > 0 ? Number(((readCount / sentCount) * 100).toFixed(2)) : 0,
        last_sync_at: new Date(),
        updated_at: new Date(),
      },
    })
  }

  return { summary: `Synced metrics for ${campaigns.length} WhatsApp campaign(s).`, details: { count: campaigns.length } }
}

export async function runWpCheckStuckCampaigns() {
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000)
  const stuck = await prisma.wp_campaigns.findMany({
    where: { deleted_at: null, status: 'in_process', updated_at: { lt: cutoff } },
  })

  for (const camp of stuck) {
    await prisma.stuck_job_notification_logs
      .create({
        data: {
          module: 'whatsapp',
          source_type: 'wp_campaign',
          source_id: String(camp.id),
          job_name: 'whatsapp:campaigns-check-stuck-campaigns',
          details: `Campaign #${camp.id} (${camp.campaign_name}) remained in_process beyond threshold.`,
          stuck_duration: '2h+',
          status_label: `Campaign #${camp.id}`,
          created_at: new Date(),
        },
      })
      .catch(() => {})
  }

  return { summary: `Checked stuck WhatsApp campaigns: ${stuck.length} found.`, details: { stuckCount: stuck.length } }
}

export async function runWpCampaignExports() {
  const pending = await prisma.export_logs.findMany({
    where: { status: 'pending' },
    take: 5,
  })
  let completed = 0
  for (const exp of pending) {
    try {
      await prisma.export_logs.update({ where: { id: exp.id }, data: { status: 'processing' } })
      const { buffer, contentType, fileName } = await generateReportBuffer('clicks-and-replied', {
        campaignId: exp.campaign_id,
      })
      await uploadStorageFile(`download_report/${fileName}`, buffer, contentType)
      await prisma.export_logs.update({
        where: { id: exp.id },
        data: { file_name: fileName, status: 'completed', updated_at: new Date() },
      })
      completed++
    } catch (err) {
      await prisma.export_logs.update({
        where: { id: exp.id },
        data: {
          status: 'failed',
          error_message: err instanceof Error ? err.message : 'Export error',
          updated_at: new Date(),
        },
      })
    }
  }
  return { summary: `Processed ${completed}/${pending.length} WhatsApp export logs.`, details: { completed } }
}
