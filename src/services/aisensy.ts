export interface AiSensySendResult {
  success: boolean
  messageId?: string | null
  error?: string
  response?: unknown
}

const AISENSY_ENDPOINT = 'https://backend.aisensy.com/campaign/t1/api/v2'

export function normalizeIndianMobile(mobile: string): string | null {
  const digits = mobile.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return digits
  if (digits.length >= 10 && digits.length <= 15) return digits
  return null
}

export async function sendAiSensyCampaignMessage(params: {
  mobile: string
  campaignName: string
  userName: string
  templateParams: string[]
  source?: string
  apiKey?: string
}): Promise<AiSensySendResult> {
  const apiKey = params.apiKey || process.env.AISENSY_API_KEY || ''
  if (!apiKey) {
    return { success: false, error: 'AISENSY_API_KEY is missing.' }
  }

  const destination = normalizeIndianMobile(params.mobile)
  if (!destination) {
    return { success: false, error: 'Invalid mobile number format.' }
  }

  try {
    const res = await fetch(AISENSY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        apiKey,
        campaignName: params.campaignName,
        destination,
        userName: params.userName || 'Doctor',
        templateParams: params.templateParams,
        source: params.source || 'Glenmark Live',
      }),
      signal: AbortSignal.timeout(30000),
    })

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      const msg = String(data.message || data.error || `HTTP ${res.status}`)
      return { success: false, error: `AiSensy API Error (${res.status}): ${msg}`, response: data }
    }

    return {
      success: true,
      messageId: (data.requestId || data.request_id || data.id || null) as string | null,
      response: data,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'AiSensy request failed',
    }
  }
}

export function getWebinarConsentTemplateName(honorariumPaid: boolean | number | string): string {
  const paid = honorariumPaid === true || honorariumPaid === 1 || honorariumPaid === '1' || honorariumPaid === 'true'
  return paid
    ? 'Glenmark Live Consentt With Honorarium New 2026'
    : 'Glenmark Live Consentt Without Honorarium New 2026'
}

export async function sendFbLiveConsentWhatsapp(
  mobile: string,
  doctorName: string,
  consentUrl: string
): Promise<AiSensySendResult> {
  return sendAiSensyCampaignMessage({
    mobile,
    campaignName: 'Glenmark Live Social Connect New 2026',
    userName: doctorName,
    templateParams: [doctorName, consentUrl],
    source: 'Glenmark Live',
  })
}

export async function sendFbLiveViewsWhatsapp(
  mobile: string,
  doctorName: string,
  fbLink: string
): Promise<AiSensySendResult> {
  return sendAiSensyCampaignMessage({
    mobile,
    campaignName: 'Fb Live Views Whatsapp 2500 New 2026',
    userName: doctorName,
    templateParams: [doctorName, fbLink],
    source: 'Glenmark Live',
  })
}

export async function sendWebinarSpeakerConsentWhatsapp(params: {
  mobile: string
  doctorName: string
  consentUrl: string
  honorariumPaid: boolean | number | string
  extraParams?: string[]
}): Promise<AiSensySendResult> {
  return sendAiSensyCampaignMessage({
    mobile: params.mobile,
    campaignName: getWebinarConsentTemplateName(params.honorariumPaid),
    userName: params.doctorName,
    templateParams: [params.doctorName, params.consentUrl, ...(params.extraParams || [])],
    source: 'Glenmark Webinar Speaker Consent',
  })
}

export async function sendWebinarRegistrationWhatsapp(params: {
  mobile: string
  attendeeName: string
  webinarTopic: string
  webinarDate: string
  joinUrl: string
}): Promise<AiSensySendResult> {
  return sendAiSensyCampaignMessage({
    mobile: params.mobile,
    campaignName: 'Webinar Registration Confirmation 2026',
    userName: params.attendeeName,
    templateParams: [params.attendeeName, params.webinarTopic, params.webinarDate, params.joinUrl],
    source: 'Glenmark Webinar Registration',
    apiKey: process.env.AISENSY_API_KEY_WEBINAR_REGISTRATION || process.env.AISENSY_API_KEY,
  })
}
