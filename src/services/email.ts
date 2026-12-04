import {
  CreateTemplateCommand,
  DeleteTemplateCommand,
  SESClient,
  SendEmailCommand,
  SendTemplatedEmailCommand,
  UpdateTemplateCommand,
} from '@aws-sdk/client-ses'
import prisma from '@/models/prisma'

export interface SendEmailResult {
  success: boolean
  provider: 'zepto' | 'ses' | 'none'
  messageId?: string
  error?: string
  response?: unknown
}

interface ZeptoCredential {
  api_key?: string
  host?: string
  from_address?: string
  from_name?: string
}

interface SesCredential {
  access_key?: string
  secret_key?: string
  region?: string
  from_address?: string
  from_name?: string
}

function parseCred<T>(raw: unknown): T {
  if (!raw) return {} as T
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T
    } catch {
      return {} as T
    }
  }
  return raw as T
}

export async function sendViaZeptoMail(params: {
  to: string
  toName?: string
  subject: string
  htmlBody: string
  apiKey?: string
  fromAddress?: string
  fromName?: string
  host?: string
}): Promise<SendEmailResult> {
  const apiKey = params.apiKey || process.env.ZEPTOMAIL_API_KEY || ''
  const fromAddress = params.fromAddress || process.env.ZEPTOMAIL_FROM_ADDRESS || ''
  const fromName = params.fromName || process.env.ZEPTOMAIL_FROM_NAME || 'Glenmark Live'
  const host = (params.host || 'api.zeptomail.in').replace(/^https?:\/\//, '').replace(/\/+$/, '')

  if (!apiKey || !fromAddress) {
    return {
      success: false,
      provider: 'zepto',
      error: 'ZeptoMail configuration missing (API key or from address).',
    }
  }

  try {
    const res = await fetch(`https://${host}/v1.1/email`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authorization: `Zoho-enczapikey ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: { address: fromAddress, name: fromName },
        to: [{ email_address: { address: params.to, name: params.toName || params.to } }],
        subject: params.subject,
        htmlbody: params.htmlBody,
      }),
      signal: AbortSignal.timeout(30000),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return {
        success: false,
        provider: 'zepto',
        error: String((data as Record<string, unknown>).message || `ZeptoMail HTTP ${res.status}`),
        response: data,
      }
    }

    return {
      success: true,
      provider: 'zepto',
      messageId: String((data as Record<string, unknown>).request_id || ''),
      response: data,
    }
  } catch (err) {
    return {
      success: false,
      provider: 'zepto',
      error: err instanceof Error ? err.message : 'ZeptoMail request failed',
    }
  }
}

export async function getActiveSesClient(): Promise<{
  client: SESClient
  vendorId: number
  fromAddress: string
  fromName: string
}> {
  const vendor = await prisma.service_vendor.findFirst({
    where: { type: 'mail', platform: 'AWS SES', status: 1, deleted_at: null },
    orderBy: { id: 'desc' },
  })

  const cred = parseCred<SesCredential>(vendor?.credential)
  const accessKeyId = cred.access_key || process.env.AWS_ACCESS_KEY_ID || ''
  const secretAccessKey = cred.secret_key || process.env.AWS_SECRET_ACCESS_KEY || ''
  const region = cred.region || process.env.AWS_DEFAULT_REGION || 'ap-south-1'
  const fromAddress =
    cred.from_address || process.env.SES_MAIL_FROM_ADDRESS || 'noreply@glenmarklive.com'
  const fromName = cred.from_name || process.env.SES_MAIL_FROM_NAME || 'Glenmark Live'

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('No active AWS SES credentials configured in service_vendor or env.')
  }

  return {
    client: new SESClient({
      region,
      credentials: { accessKeyId, secretAccessKey },
    }),
    vendorId: vendor?.id ?? 1,
    fromAddress,
    fromName,
  }
}

export async function sendViaSes(params: {
  to: string
  cc?: string[]
  subject: string
  htmlBody: string
  textBody?: string
  fromAddress?: string
}): Promise<SendEmailResult> {
  try {
    const { client, fromAddress, fromName } = await getActiveSesClient()
    const source = params.fromAddress || `${fromName} <${fromAddress}>`
    const out = await client.send(
      new SendEmailCommand({
        Source: source,
        Destination: {
          ToAddresses: [params.to],
          ...(params.cc && params.cc.length > 0 ? { CcAddresses: params.cc } : {}),
        },
        Message: {
          Subject: { Data: params.subject, Charset: 'UTF-8' },
          Body: {
            Html: { Data: params.htmlBody, Charset: 'UTF-8' },
            ...(params.textBody ? { Text: { Data: params.textBody, Charset: 'UTF-8' } } : {}),
          },
        },
      })
    )
    return {
      success: true,
      provider: 'ses',
      messageId: out.MessageId,
      response: out,
    }
  } catch (err) {
    return {
      success: false,
      provider: 'ses',
      error: err instanceof Error ? err.message : 'AWS SES send failed',
    }
  }
}

export async function sendTemplatedViaSes(params: {
  to: string
  templateName: string
  templateData: Record<string, unknown>
  sourceEmail?: string
}): Promise<SendEmailResult> {
  try {
    const { client, fromAddress } = await getActiveSesClient()
    const out = await client.send(
      new SendTemplatedEmailCommand({
        Source: params.sourceEmail || fromAddress,
        Destination: { ToAddresses: [params.to] },
        Template: params.templateName,
        TemplateData: JSON.stringify(params.templateData),
      })
    )
    return {
      success: true,
      provider: 'ses',
      messageId: out.MessageId,
      response: out,
    }
  } catch (err) {
    return {
      success: false,
      provider: 'ses',
      error: err instanceof Error ? err.message : 'AWS SES templated send failed',
    }
  }
}

export async function syncSesTemplate(params: {
  action: 'create' | 'update' | 'delete'
  templateId: number
  templateUid: string
  subjectLine: string
  htmlPart: string
  userId?: number
  userName?: string
  userRole?: string
}): Promise<{ success: boolean; message: string; templateUid: string }> {
  try {
    const { client } = await getActiveSesClient()
    let resp: unknown = {}

    if (params.action === 'create') {
      resp = await client.send(
        new CreateTemplateCommand({
          Template: {
            TemplateName: params.templateUid,
            SubjectPart: params.subjectLine,
            HtmlPart: params.htmlPart,
          },
        })
      )
    } else if (params.action === 'update') {
      resp = await client.send(
        new UpdateTemplateCommand({
          Template: {
            TemplateName: params.templateUid,
            SubjectPart: params.subjectLine,
            HtmlPart: params.htmlPart,
          },
        })
      )
    } else {
      resp = await client.send(new DeleteTemplateCommand({ TemplateName: params.templateUid }))
    }

    await prisma.template_logs
      .create({
        data: {
          template_id: params.templateId,
          template_type: 'mail',
          request_type: params.action,
          request_json: { templateUid: params.templateUid, subject: params.subjectLine },
          responce_json: JSON.parse(JSON.stringify(resp || {})),
          user_id: params.userId ?? 1,
          user_name: params.userName || 'System',
          user_role: params.userRole || 'Admin',
          created_at: new Date(),
        },
      })
      .catch(() => {})

    return {
      success: true,
      message: `Template ${params.action}d on AWS SES successfully.`,
      templateUid: params.templateUid,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AWS SES template sync failed'
    await prisma.template_logs
      .create({
        data: {
          template_id: params.templateId,
          template_type: 'mail',
          request_type: params.action,
          request_json: { templateUid: params.templateUid },
          responce_json: { error: msg },
          user_id: params.userId ?? 1,
          user_name: params.userName || 'System',
          user_role: params.userRole || 'Admin',
          created_at: new Date(),
        },
      })
      .catch(() => {})

    return { success: false, message: msg, templateUid: params.templateUid }
  }
}

export async function dispatchTransactionalEmail(params: {
  to: string
  toName?: string
  cc?: string[]
  subject: string
  htmlBody: string
  preferZepto?: boolean
}): Promise<SendEmailResult & { vendorId: number }> {
  const zeptoEnabled =
    params.preferZepto ??
    (process.env.ZEPTO_OTP_ENABLED === 'true' || process.env.ZEPTO_SERVICE_ENABLED === 'true')

  if (zeptoEnabled) {
    const zeptoVendor = await prisma.service_vendor.findFirst({
      where: { type: 'mail zepto', platform: 'Zoho ZeptoMail', status: 1, deleted_at: null },
      orderBy: { id: 'desc' },
    })
    const cred = parseCred<ZeptoCredential>(zeptoVendor?.credential)
    const res = await sendViaZeptoMail({
      to: params.to,
      toName: params.toName,
      subject: params.subject,
      htmlBody: params.htmlBody,
      apiKey: cred.api_key,
      fromAddress: cred.from_address,
      fromName: cred.from_name,
      host: cred.host,
    })
    if (res.success) {
      return { ...res, vendorId: zeptoVendor?.id ?? 1 }
    }
  }

  const sesVendor = await prisma.service_vendor.findFirst({
    where: { type: 'mail', platform: 'AWS SES', status: 1, deleted_at: null },
    orderBy: { id: 'desc' },
  })
  const sesRes = await sendViaSes({
    to: params.to,
    cc: params.cc,
    subject: params.subject,
    htmlBody: params.htmlBody,
  })
  return { ...sesRes, vendorId: sesVendor?.id ?? 1 }
}
