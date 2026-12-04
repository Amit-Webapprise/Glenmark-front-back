import prisma from '@/models/prisma'
import {
  sendFbLiveConsentWhatsapp,
  sendWebinarRegistrationWhatsapp,
  sendWebinarSpeakerConsentWhatsapp,
} from '@/services/aisensy'
import { dispatchTransactionalEmail } from '@/services/email'
import {
  fetchFacebookVideoViews,
  loadFacebookConfig,
  postReelToInstagram,
  postVideoToFacebook,
  refreshFacebookTokens,
} from '@/services/facebook'

export async function runFbConsentSendMail() {
  const pending = await prisma.fb_video_requests.findMany({
    where: {
      deleted_at: null,
      mail_consent_send_status: 0,
      doctor_concent_status: 0,
      current_status: { notIn: ['Deleted', 'HORequestRejected', 'RequestSHRejected', 'RequestSupportRejected'] },
    },
    take: 10,
  })

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  let sent = 0

  for (const reqRow of pending) {
    const details = (reqRow.doctor_details || {}) as Record<string, unknown>
    const email = String(details.email || '')
    const mobile = String(details.mobile_no || details.mobile || '')
    const doctorName = String(details.doctor_name || details.name || 'Doctor')
    const consentUrl = `${baseUrl}/consent/${reqRow.fb_request_id || reqRow.id}`

    if (email) {
      await dispatchTransactionalEmail({
        to: email,
        toName: doctorName,
        subject: `Meta Live Digital Consent Request - ${reqRow.fb_request_id || reqRow.id}`,
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:640px;border-top:5px solid #ed1c24;padding:24px;background:#fff;">
            <h2 style="color:#ed1c24;margin-top:0;">Glenmark Live — Digital Consent</h2>
            <p>Dear Dr. ${doctorName},</p>
            <p>Please provide your digital consent for your Meta Live video request (${reqRow.fb_request_id || reqRow.id}):</p>
            <p><a href="${consentUrl}" style="background:#ed1c24;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">Submit Consent</a></p>
          </div>
        `,
      })
    }

    if (mobile) {
      await sendFbLiveConsentWhatsapp(mobile, doctorName, consentUrl)
    }

    await prisma.fb_video_requests.update({
      where: { id: reqRow.id },
      data: {
        mail_consent_send_status: email ? 1 : reqRow.mail_consent_send_status,
        mail_consent_send_at: email ? new Date() : reqRow.mail_consent_send_at,
        wp_consent_send_status: mobile ? 1 : reqRow.wp_consent_send_status,
        wp_consent_send_at: mobile ? new Date() : reqRow.wp_consent_send_at,
        consent_send_status: 1,
        updated_at: new Date(),
      },
    })
    sent++
  }

  return { summary: `Dispatched FB Live consent notifications for ${sent} request(s).`, details: { sent } }
}

export async function runWebinarSendConsent() {
  const pendingSpeakers = await prisma.webinar_request_speaker.findMany({
    where: {
      deleted_at: null,
      concent_status: 0,
      consent_mail_send_status: 0,
    },
    take: 10,
  })

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  let sent = 0

  for (const spk of pendingSpeakers) {
    const sd = (spk.speaker_data || {}) as Record<string, unknown>
    const email = String(sd.email || '')
    const mobile = String(sd.mobile_no || sd.mobile || '')
    const name = String(sd.name || sd.doctor_name || 'Speaker')
    const honorariumPaid = Boolean(sd.honorarium_paid || sd.is_honorarium)
    const consentUrl = `${baseUrl}/consent/speaker-${spk.id}`

    if (email) {
      await dispatchTransactionalEmail({
        to: email,
        toName: name,
        subject: 'Glenmark eCME Speaker Digital Consent',
        htmlBody: `
          <div style="font-family:Arial,sans-serif;max-width:640px;border-top:5px solid #ed1c24;padding:24px;background:#fff;">
            <h2 style="color:#ed1c24;margin-top:0;">eCME Speaker Consent</h2>
            <p>Dear Dr. ${name},</p>
            <p>Please review and submit your speaker consent using the link below:</p>
            <p><a href="${consentUrl}" style="background:#ed1c24;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">Provide Consent</a></p>
          </div>
        `,
      })
    }

    if (mobile) {
      await sendWebinarSpeakerConsentWhatsapp({
        mobile,
        doctorName: name,
        consentUrl,
        honorariumPaid,
      })
    }

    await prisma.webinar_request_speaker.update({
      where: { id: spk.id },
      data: {
        consent_mail_send_status: email ? 1 : 0,
        consent_mail_send_at: email ? new Date() : null,
        consent_whatsapp_send_status: mobile ? 1 : 0,
        consent_whatsapp_send_at: mobile ? new Date() : null,
        updated_at: new Date(),
      },
    })
    sent++
  }

  return { summary: `Processed webinar speaker consent for ${sent} speaker(s).`, details: { sent } }
}

export async function runWebinarRegistrationWpNotifications() {
  const pending = await prisma.webinar_request_attendees.findMany({
    where: { deleted_at: null, wp_sent_status: 0 },
    take: 15,
  })
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  let sent = 0

  for (const att of pending) {
    const webinar = await prisma.webinar_request.findUnique({ where: { id: att.webinar_id } })
    const topic = webinar?.topic_id
      ? await prisma.webinar_topic.findUnique({ where: { id: webinar.topic_id } })
      : null

    const res = await sendWebinarRegistrationWhatsapp({
      mobile: att.mobile_no,
      attendeeName: att.attendee_name,
      webinarTopic: topic?.webinar_topic_name || 'CME Webinar',
      webinarDate: webinar?.webinar_date ? new Date(webinar.webinar_date).toLocaleDateString() : 'Upcoming',
      joinUrl: webinar?.live_video_link || `${baseUrl}/webinar/attendee/${webinar?.webinar_id || att.webinar_id}`,
    })

    await prisma.webinar_request_attendees.update({
      where: { id: att.id },
      data: { wp_sent_status: res.success ? 1 : 2, updated_at: new Date() },
    })
    if (res.success) sent++
  }

  return { summary: `Sent webinar registration WhatsApp notifications to ${sent}/${pending.length} attendees.`, details: { sent } }
}

export async function runWebinarApprovalAndScheduleMails() {
  const scheduled = await prisma.webinar_request.findMany({
    where: { deleted_at: null, webinar_step_status: 'Scheduled' },
    take: Number(process.env.WEBINAR_SCHEDULE_MAIL_LIMIT || 10),
  })
  return { summary: `Checked ${scheduled.length} scheduled webinar(s) for mail dispatch.`, details: { count: scheduled.length } }
}

export async function runFacebookAutoPostScheduler() {
  const pending = await prisma.fb_video_requests.findMany({
    where: {
      deleted_at: null,
      current_status: 'FBPostPending',
      fb_post_status: 0,
      document_name: { not: null },
      page_id: { not: null },
    },
    take: 5,
  })

  let posted = 0
  for (const reqRow of pending) {
    if (!reqRow.page_id || !reqRow.document_name) continue
    const topic = reqRow.topic_id ? await prisma.fb_topics.findUnique({ where: { id: reqRow.topic_id } }) : null
    const videoUrl = reqRow.document_name.startsWith('http')
      ? reqRow.document_name
      : `${process.env.AWS_URL || ''}/${reqRow.document_name}`.replace(/\/+/g, '/')

    const res = await postVideoToFacebook({
      pageMasterId: reqRow.page_id,
      videoUrl,
      description: topic?.topic_name || 'Glenmark Live Educational Video',
      title: topic?.topic_name || reqRow.fb_request_id || undefined,
      videoRequestId: reqRow.id,
      fbRequestCode: reqRow.fb_request_id || undefined,
    })

    await prisma.fb_video_requests.update({
      where: { id: reqRow.id },
      data: {
        fb_post_status: res.success ? 2 : 3,
        fb_post_attempts: { increment: 1 },
        fb_media_id: res.postId || reqRow.fb_media_id,
        fb_link: res.permalinkUrl || reqRow.fb_link,
        fb_post_failure_reason: res.error || null,
        updated_at: new Date(),
      },
    })
    if (res.success) posted++
  }

  return { summary: `Facebook auto-post processed ${pending.length} request(s), ${posted} posted.`, details: { posted } }
}

export async function runInstagramAutoPostScheduler() {
  const pending = await prisma.fb_video_requests.findMany({
    where: {
      deleted_at: null,
      current_status: 'FBPostPending',
      ig_post_status: 0,
      document_name: { not: null },
      page_id: { not: null },
    },
    take: 5,
  })

  let posted = 0
  for (const reqRow of pending) {
    if (!reqRow.page_id || !reqRow.document_name) continue
    const topic = reqRow.topic_id ? await prisma.fb_topics.findUnique({ where: { id: reqRow.topic_id } }) : null
    const videoUrl = reqRow.document_name.startsWith('http')
      ? reqRow.document_name
      : `${process.env.AWS_URL || ''}/${reqRow.document_name}`.replace(/\/+/g, '/')

    const res = await postReelToInstagram({
      pageMasterId: reqRow.page_id,
      videoUrl,
      caption: topic?.topic_name || 'Glenmark Live',
      videoRequestId: reqRow.id,
      fbRequestCode: reqRow.fb_request_id || undefined,
    })

    await prisma.fb_video_requests.update({
      where: { id: reqRow.id },
      data: {
        ig_post_status: res.success ? 2 : 3,
        ig_post_attempts: { increment: 1 },
        ig_media_id: res.mediaId || reqRow.ig_media_id,
        ig_post_failure_reason: res.error || null,
        updated_at: new Date(),
      },
    })
    if (res.success) posted++
  }

  return { summary: `Instagram auto-post processed ${pending.length} request(s), ${posted} posted.`, details: { posted } }
}

export async function runFacebookSyncInsightsAndViews() {
  const videos = await prisma.fb_video_requests.findMany({
    where: { deleted_at: null, fb_media_id: { not: null } },
    orderBy: { last_sync_at: 'asc' },
    take: 15,
  })

  let updated = 0
  for (const v of videos) {
    if (!v.fb_media_id) continue
    const views = await fetchFacebookVideoViews(v.fb_media_id)
    if (views !== null) {
      await prisma.fb_video_requests.update({
        where: { id: v.id },
        data: { video_views: views, last_sync_at: new Date(), updated_at: new Date() },
      })
      updated++
    }
  }

  return { summary: `Synced Facebook video views for ${updated}/${videos.length} video(s).`, details: { updated } }
}

export async function runFacebookRefreshToken() {
  const res = await refreshFacebookTokens()
  return { summary: `Refreshed ${res.refreshed} FB token(s) (${res.errors.length} error(s)).`, details: res }
}

export async function runFacebookHighSpendAdsCheck() {
  const cfg = await loadFacebookConfig()
  const threshold = Number(process.env.FACEBOOK_ADS_SPEND_THRESHOLD || 5000)
  const disableEnabled = process.env.IS_DISPATCH_ADS_DISABLE_JOB === 'true'

  const accounts = await prisma.facebook_account_token_master.findMany({
    where: { deleted_at: null, ads_status: 1 },
    take: 10,
  })

  const run = await prisma.facebook_ads_disable_runs.create({
    data: {
      started_at: new Date(),
      scanned_count: 0,
      under_condition_count: 0,
      disabled_count: 0,
      status: 'running',
      created_at: new Date(),
    },
  })

  let checked = 0
  let highSpend = 0
  let disabled = 0

  for (const acc of accounts) {
    try {
      const url = `${cfg.graphApiUrl}/act_${acc.fb_account_id}/insights?fields=ad_id,ad_name,campaign_id,campaign_name,adset_id,adset_name,spend&level=ad&date_preset=lifetime&access_token=${encodeURIComponent(acc.account_access_token)}`
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
      const json = (await res.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> }
      const ads = json.data || []
      checked += ads.length

      for (const ad of ads) {
        const spend = Number(ad.spend || 0)
        if (spend >= threshold) {
          highSpend++
          let adDisabled = false
          if (disableEnabled && ad.ad_id) {
            const pauseRes = await fetch(`${cfg.graphApiUrl}/${ad.ad_id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({
                status: 'PAUSED',
                access_token: acc.account_access_token,
              }).toString(),
            })
            adDisabled = pauseRes.ok
            if (adDisabled) disabled++
          }

          await prisma.facebook_ads_disable_log.create({
            data: {
              run_id: run.id,
              fb_account_id: Number(acc.fb_account_id) || 0,
              account_name: acc.account_name,
              fb_ad_id: BigInt(String(ad.ad_id || '0').replace(/\D/g, '') || '0'),
              ad_name: String(ad.ad_name || ''),
              fb_campaign_id: ad.campaign_id ? BigInt(String(ad.campaign_id).replace(/\D/g, '') || '0') : null,
              campaign_name: ad.campaign_name ? String(ad.campaign_name) : null,
              fb_adset_id: ad.adset_id ? String(ad.adset_id) : null,
              adset_name: ad.adset_name ? String(ad.adset_name) : null,
              total_spend: spend,
              status: adDisabled ? 'completed' : 'pending',
              comment: adDisabled ? 'Paused by threshold rule' : 'Detected above threshold',
              processed_at: new Date(),
              created_at: new Date(),
            },
          })
        }
      }
    } catch {
      // continue scanning other accounts
    }
  }

  await prisma.facebook_ads_disable_runs.update({
    where: { id: run.id },
    data: {
      completed_at: new Date(),
      scanned_count: checked,
      under_condition_count: highSpend,
      disabled_count: disabled,
      status: 'completed',
      updated_at: new Date(),
    },
  })

  return {
    summary: `Checked ${accounts.length} ad account(s), ${checked} ads, ${highSpend} high-spend, ${disabled} paused.`,
    details: { accounts: accounts.length, checked, highSpend, disabled },
  }
}
