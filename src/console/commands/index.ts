import { executeJobWithLock, getLastJobResults, JobDefinition, JobRunResult } from '@/console/commands/runner'
import {
  runPrepareMailTemp,
  runProcessEmailSendQueue,
  runSendCampaignEmails,
  runTransferEmailsToTemp,
  runVerifyEmailsFromTemp,
} from '@/console/commands/email-jobs'
import {
  runScheduledWpCampaigns,
  runWpCampaignExports,
  runWpCampaignsCreateOnAisensy,
  runWpCampaignsProcessExecute,
  runWpCampaignsProcessInitiate,
  runWpCampaignsSyncStatusAndAudience,
  runWpCheckStuckCampaigns,
  runWpTemplatesApprove,
  runWpTemplateStatusCheck,
} from '@/console/commands/whatsapp-jobs'
import {
  runFacebookAutoPostScheduler,
  runFacebookHighSpendAdsCheck,
  runFacebookRefreshToken,
  runFacebookSyncInsightsAndViews,
  runFbConsentSendMail,
  runInstagramAutoPostScheduler,
  runWebinarApprovalAndScheduleMails,
  runWebinarRegistrationWpNotifications,
  runWebinarSendConsent,
} from '@/console/commands/meta-social-jobs'
import {
  runConnectLiveFbToOma,
  runFinancialYearSync,
  runGenerateMarketingConfigurations,
  runGenerateTemplateQr,
  runMarketingAutoApproveActivities,
  runMarketingDailyReminders,
  runProcessPendingViewsImport,
  runPruneExpiredSessions,
  runVideoGenerationQueue,
} from '@/console/commands/marketing-sync-jobs'
import { processPendingReportExportsJob } from '@/exports/report-registry'

export const JOB_REGISTRY: JobDefinition[] = [
  {
    name: 'reports:process-pending-export',
    cron: '* * * * *',
    category: 'Reports & QR',
    description: 'Process pending export_data report jobs (XLSX & PDF) and store to S3/local storage.',
    run: async () => {
      const out = await processPendingReportExportsJob()
      return { summary: `Picked ${out.picked}, processed ${out.processed.length} export(s).`, details: out }
    },
  },
  {
    name: 'app:generate-template-qr',
    cron: '* * * * *',
    category: 'Reports & QR',
    description: 'Generate 300px PNG QR codes for pending doctor landing page records.',
    run: runGenerateTemplateQr,
  },
  {
    name: 'videos:generate',
    cron: '* * * * *',
    category: 'Reports & QR',
    description: 'Check and process pending poster/video generation analytics entries.',
    run: runVideoGenerationQueue,
  },
  {
    name: 'email:process-send',
    cron: '* * * * *',
    category: 'Email',
    description: 'Verify email_send queue recipients via Bouncify and dispatch via ZeptoMail/AWS SES.',
    run: runProcessEmailSendQueue,
  },
  {
    name: 'mail:transfer-emails',
    cron: '* * * * *',
    category: 'Email',
    description: 'Transfer pending email campaign audiences to email_campaign_temp.',
    run: runTransferEmailsToTemp,
  },
  {
    name: 'mail:verify-emails',
    cron: '* * * * *',
    category: 'Email',
    description: 'Verify pending email campaign audience addresses via Bouncify.',
    run: runVerifyEmailsFromTemp,
  },
  {
    name: 'mail:prepare-temp',
    cron: '* * * * *',
    category: 'Email',
    description: 'Filter suppressed addresses from email_campaign_temp before dispatch.',
    run: runPrepareMailTemp,
  },
  {
    name: 'mail:send-emails',
    cron: '* * * * *',
    category: 'Email',
    description: 'Send pending campaign emails in batches via AWS SES / ZeptoMail.',
    run: runSendCampaignEmails,
  },
  {
    name: 'whatsapp:template-approve',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Submit draft WhatsApp templates for approval.',
    run: runWpTemplatesApprove,
  },
  {
    name: 'whatsapp:template-status-check',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Check & sync WhatsApp template approval statuses.',
    run: runWpTemplateStatusCheck,
  },
  {
    name: 'whatsapp:campaigns-create-on-aisensy',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Create pending WhatsApp campaigns on AiSensy.',
    run: runWpCampaignsCreateOnAisensy,
  },
  {
    name: 'whatsapp:run-scheduled-campaigns',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Move scheduled WhatsApp campaigns whose scheduled_at has arrived to pending.',
    run: runScheduledWpCampaigns,
  },
  {
    name: 'whatsapp:campaigns-process-initiate',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Initiate pending WhatsApp campaigns and compute audience counts.',
    run: runWpCampaignsProcessInitiate,
  },
  {
    name: 'whatsapp:campaigns-process-execute',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Dispatch WhatsApp campaign messages via AiSensy API.',
    run: runWpCampaignsProcessExecute,
  },
  {
    name: 'whatsapp:campaigns-sync-message-status',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Reconcile sent/delivered/read/click counts across active WhatsApp campaigns.',
    run: runWpCampaignsSyncStatusAndAudience,
  },
  {
    name: 'whatsapp:campaigns-check-stuck-campaigns',
    cron: '*/10 * * * *',
    category: 'WhatsApp',
    description: 'Detect in_process WhatsApp campaigns stuck longer than 2 hours.',
    run: runWpCheckStuckCampaigns,
  },
  {
    name: 'whatsapp:campaign-export',
    cron: '* * * * *',
    category: 'WhatsApp',
    description: 'Process pending WhatsApp campaign export_logs.',
    run: runWpCampaignExports,
  },
  {
    name: 'fbconsent:send-mail',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Dispatch FB Live doctor consent emails & WhatsApp notifications.',
    run: runFbConsentSendMail,
  },
  {
    name: 'webinar:send-consent',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Dispatch eCME webinar speaker consent emails & WhatsApp notifications.',
    run: runWebinarSendConsent,
  },
  {
    name: 'webinar:registration-wp-notifications',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Send WhatsApp confirmation messages to newly registered webinar attendees.',
    run: runWebinarRegistrationWpNotifications,
  },
  {
    name: 'webinar:schedule-mail',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Check scheduled webinars for schedule & approval mail dispatch.',
    run: runWebinarApprovalAndScheduleMails,
  },
  {
    name: 'app:facebook-auto-post-scheduler',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Auto-post pending FB Live videos to Facebook Pages via Graph API.',
    run: runFacebookAutoPostScheduler,
  },
  {
    name: 'instagram:auto-post',
    cron: '* * * * *',
    category: 'Meta / Social',
    description: 'Auto-publish pending videos as Instagram Reels via Graph API.',
    run: runInstagramAutoPostScheduler,
  },
  {
    name: 'facebook:sync-insights',
    cron: '*/10 * * * *',
    category: 'Meta / Social',
    description: 'Sync Facebook video view counts via Graph API.',
    run: runFacebookSyncInsightsAndViews,
  },
  {
    name: 'facebook:refresh-token',
    cron: '0 0 1 * *',
    category: 'Meta / Social',
    description: 'Refresh long-lived Facebook Graph API access tokens.',
    run: runFacebookRefreshToken,
  },
  {
    name: 'ads:facebook-high-spend-ads-fetch',
    cron: '*/5 * * * *',
    category: 'Meta / Social',
    description: 'Scan Meta Ads accounts for spend exceeding threshold and optionally pause.',
    run: runFacebookHighSpendAdsCheck,
  },
  {
    name: 'marketing:auto-approve-activities',
    cron: '*/5 * * * *',
    category: 'Marketing',
    description: 'Auto-approve stale OMA marketing activities per module_automation_times rules.',
    run: runMarketingAutoApproveActivities,
  },
  {
    name: 'marketing:generate-configurations',
    cron: '0 0 1 * *',
    category: 'Marketing',
    description: 'Ensure monthly marketing_activity_configurations entry exists.',
    run: runGenerateMarketingConfigurations,
  },
  {
    name: 'marketing:connect-live-fb-oma',
    cron: '* * * * *',
    category: 'Marketing',
    description: 'Link live FB video requests with matching OMA marketing activities.',
    run: runConnectLiveFbToOma,
  },
  {
    name: 'marketing:dispatch-daily-reminders',
    cron: '0 6 * * *',
    category: 'Marketing',
    description: 'Send daily pending marketing task reminder emails.',
    run: runMarketingDailyReminders,
  },
  {
    name: 'import:views-process-log-entries',
    cron: '* * * * *',
    category: 'System & Sync',
    description: 'Process pending import_views_logs entries and update FB video view counts.',
    run: runProcessPendingViewsImport,
  },
  {
    name: 'fy:sync',
    cron: '1 0 * * *',
    category: 'System & Sync',
    description: 'Ensure active financial_year_master record is aligned with current FY.',
    run: runFinancialYearSync,
  },
  {
    name: 'sessions:prune',
    cron: '0 * * * *',
    category: 'System & Sync',
    description: 'Delete expired rows from sessions table.',
    run: runPruneExpiredSessions,
  },
]

export async function runJobByName(name: string): Promise<JobRunResult> {
  const def = JOB_REGISTRY.find((j) => j.name === name)
  if (!def) {
    return {
      job: name,
      status: 'failed',
      durationMs: 0,
      summary: `Unknown job: ${name}`,
      error: `Unknown job: ${name}`,
      ranAt: new Date().toISOString(),
    }
  }
  return executeJobWithLock(def)
}

export function listJobsWithStatus() {
  const last = getLastJobResults()
  return JOB_REGISTRY.map((j) => ({
    name: j.name,
    cron: j.cron,
    category: j.category,
    description: j.description,
    lastRun: last[j.name] || null,
  }))
}
