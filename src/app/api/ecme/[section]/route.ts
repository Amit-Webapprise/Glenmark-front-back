import { NextRequest } from 'next/server'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'
import { sendWebinarSpeakerConsentWhatsapp } from '@/lib/services/aisensy'
import { dispatchTransactionalEmail } from '@/lib/services/email'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { section } = await params
  const { page, limit, skip, search, divisionId } = parseQuery(req, session)
  const { searchParams } = new URL(req.url)

  switch (section) {
    case 'meta': {
      const [divisions, allBrands, types, meetingTypes, channels, topics, templates, restrictedDates, fieldUsers] =
        await Promise.all([
          prisma.divisions.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { division_name: 'asc' } }),
          prisma.brand_master.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { brand_name: 'asc' } }),
          prisma.webinar_type_master.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { id: 'asc' } }),
          prisma.webinar_meeting_type.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { id: 'asc' } }),
          prisma.youtube_channels.findMany({ where: { deleted_at: null, status: 1 } }),
          prisma.webinar_topic.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { webinar_topic_name: 'asc' } }),
          prisma.webinar_template_master.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { id: 'asc' } }),
          prisma.webinar_date_restrictions.findMany({
            where: { deleted_at: null },
            select: { restricted_date: true, reason: true },
          }),
          prisma.users.findMany({
            where: {
              deleted_at: null,
              role: 'Field',
              ...(divisionId > 0 ? { division_id: divisionId } : {}),
            },
            select: { zone: true, position_code: true },
          }),
        ])

      const brands =
        divisionId > 0
          ? allBrands.filter((b) => {
              const raw = b.division_id
              const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
              return list.some((x) => String(x) === String(divisionId))
            })
          : allBrands

      const zones = Array.from(
        new Set(fieldUsers.map((u) => (u.zone || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b))

      const territories = Array.from(
        new Set(fieldUsers.map((u) => (u.position_code || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b))

      return jsonOk({
        divisions,
        brands,
        types,
        meetingTypes,
        channels,
        topics,
        templates,
        zones,
        territories,
        restrictedDates: restrictedDates.map((d) => d.restricted_date.toISOString().slice(0, 10)),
      })
    }
    case 'doctors': {
      const q = (searchParams.get('q') || '').trim()
      if (q.length < 2) {
        return jsonOk({ items: [] })
      }
      const targetDivId = Number(searchParams.get('divisionId') || divisionId || 0)
      const items = await prisma.doctors.findMany({
        where: {
          deleted_at: null,
          status: 1,
          ...(targetDivId > 0 ? { division_id: targetDivId } : {}),
          OR: [{ sbu_code: { contains: q } }, { doctor_name: { contains: q } }],
        },
        select: {
          id: true,
          division_id: true,
          sbu_code: true,
          doctor_name: true,
          doctor_image: true,
          qualification: true,
          speciality: true,
          mobile_no: true,
          email: true,
          position_code: true,
        },
        take: 20,
        orderBy: { doctor_name: 'asc' },
      })
      return jsonOk({ items })
    }
    case 'speakers': {
      const [items, total] = await Promise.all([
        prisma.webinar_request_speaker.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_request_speaker.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'participants': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.doctor_division_id = divisionId
      if (search) {
        where.OR = [
          { attendee_name: { contains: search } },
          { email: { contains: search } },
          { mobile_no: { contains: search } },
        ]
      }
      const [items, total] = await Promise.all([
        prisma.webinar_request_attendees.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.webinar_request_attendees.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'surveys': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.survey_title = { contains: search }
      const [items, total, masterSurveys] = await Promise.all([
        prisma.webinar_request_survey.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.webinar_request_survey.count({ where }),
        prisma.webinar_survey_master.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          take: 50,
        }),
      ])
      return jsonOk({
        items,
        masterSurveys,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'polls': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.poll_question = { contains: search }
      const [items, total] = await Promise.all([
        prisma.webinar_request_poll.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.webinar_request_poll.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'ratings': {
      const [items, total] = await Promise.all([
        prisma.webinar_ratings.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_ratings.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'topics': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.webinar_topic_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.webinar_topic.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.webinar_topic.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown eCME section: ${section}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const { section } = await params

  if (section === 'upload-speaker-image') {
    const contentType = req.headers.get('content-type') || ''
    let buffer: Buffer | null = null
    let ext = 'png'

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const file = formData.get('image') as File | null
      if (!file) return jsonErr('No image provided', 400)
      buffer = Buffer.from(await file.arrayBuffer())
      ext = (file.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png'
    } else {
      const body = await req.json()
      const dataUrl = String(body.image || '')
      const commaIdx = dataUrl.indexOf(',')
      if (commaIdx === -1) return jsonErr('Invalid image data', 400)
      buffer = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64')
    }

    const dir = path.join(process.cwd(), 'public', 'storage', 'webinar_speaker_image')
    await mkdir(dir, { recursive: true })
    const filename = `${Math.floor(Date.now() / 1000)}${Math.floor(1000 + Math.random() * 9000)}_webinar_speaker.${ext}`
    await writeFile(path.join(dir, filename), buffer)
    return jsonOk({ image: filename, message: 'Image uploaded' })
  }

  if (section === 'webinar-finalize') {
    const formData = await req.formData()
    const webinarId = Number(formData.get('webinar_id'))
    const webinarTypeId = Number(formData.get('webinar_type_id') || 1)
    const isDraft = Number(formData.get('is_draft') || 0) === 1
    const designRequirements = String(formData.get('design_requirements') || '').trim()
    const templateIdRaw = formData.get('template_id')
    const templateId = templateIdRaw ? BigInt(String(templateIdRaw)) : null
    const complianceCode = formData.get('compliance_code') ? String(formData.get('compliance_code')).trim() : null

    if (!webinarId) return jsonErr('webinar_id is required', 400)

    const webinar = await prisma.webinar_request.findFirst({
      where: { id: webinarId, deleted_at: null },
    })
    if (!webinar) return jsonErr('Webinar not found', 404)

    const existingTemplateData = await prisma.webinar_template_data.findFirst({
      where: { webinar_id: webinarId, deleted_at: null },
    })

    let imageFilename = existingTemplateData?.refferance_template_image || null
    const designDir = path.join(process.cwd(), 'public', 'storage', 'webinar_final_design')
    await mkdir(designDir, { recursive: true })

    if (webinarTypeId === 2) {
      const finalImage = formData.get('final_image') as File | null
      if (finalImage && finalImage.size > 0) {
        const rand = Math.floor(10000 + Math.random() * 89999)
        const suffix = Math.random().toString(36).slice(2, 12)
        imageFilename = `${rand}${suffix}.png`
        const buf = Buffer.from(await finalImage.arrayBuffer())
        await writeFile(path.join(designDir, imageFilename), buf)
      }
      if (!isDraft && !templateId && !existingTemplateData?.template_id) {
        return jsonErr('Please select a template first.', 422)
      }
    } else {
      const refFile = formData.get('design_reference_file') as File | null
      if (refFile && refFile.size > 0) {
        const ext = (refFile.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png'
        const suffix = Math.random().toString(36).slice(2, 12)
        imageFilename = `design_ref_${webinarId}_${suffix}.${ext}`
        const buf = Buffer.from(await refFile.arrayBuffer())
        await writeFile(path.join(designDir, imageFilename), buf)
      }
      if (!isDraft) {
        if (!designRequirements && !existingTemplateData?.design_requirenment_description) {
          return jsonErr('Please enter design requirements', 422)
        }
        if (!imageFilename) {
          return jsonErr('Please upload a design reference image', 422)
        }
      }
    }

    const existingWebinarData =
      webinar.webinar_data && typeof webinar.webinar_data === 'object' && !Array.isArray(webinar.webinar_data)
        ? { ...(webinar.webinar_data as Record<string, unknown>) }
        : {}
    if (complianceCode !== null && complianceCode !== '') {
      existingWebinarData.compliance_code = complianceCode
    }

    let nextStatus = webinar.webinar_step_status || 'Draft'
    if (!isDraft) {
      if (session.role === 'Field') {
        nextStatus = 'ApprovalPending'
      } else {
        nextStatus = webinarTypeId === 1 ? 'UnderDesign' : 'UnderProcess'
      }
    }

    await prisma.webinar_request.update({
      where: { id: webinarId },
      data: {
        webinar_step_status: nextStatus,
        webinar_data: existingWebinarData as object,
        updated_at: new Date(),
      },
    })

    if (existingTemplateData) {
      await prisma.webinar_template_data.update({
        where: { id: existingTemplateData.id },
        data: {
          template_id: webinarTypeId === 2 ? templateId : null,
          refferance_template_image: imageFilename,
          design_requirenment_description: designRequirements || existingTemplateData.design_requirenment_description,
          is_draft: isDraft ? 1 : 0,
          updated_at: new Date(),
        },
      })
    } else {
      await prisma.webinar_template_data.create({
        data: {
          webinar_id: webinarId,
          template_id: webinarTypeId === 2 ? templateId : null,
          refferance_template_image: imageFilename,
          design_requirenment_description: designRequirements || null,
          is_draft: isDraft ? 1 : 0,
          created_at: new Date(),
          updated_at: new Date(),
        },
      })
    }

    if (!isDraft) {
      await prisma.webinar_request_timeline.create({
        data: {
          webinar_id: webinarId,
          user_id: session.userId,
          user_name: session.empName,
          user_role: session.role,
          user_by_type: 'User',
          type: 'Initiated',
          remarks: 'Webinar initiated',
          created_at: new Date(),
        },
      })
    }

    return jsonOk({
      message: isDraft ? 'Webinar saved as draft successfully!' : 'Webinar has been created successfully!',
      redirectUrl: isDraft ? '/ecme/drafts' : '/ecme/webinars',
    })
  }

  const body = await req.json()

  if (section === 'topics') {
    if (!body.webinar_topic_name || !body.brand_id) {
      return jsonErr('Topic name and brand_id are required')
    }
    const item = await prisma.webinar_topic.create({
      data: {
        brand_id: Number(body.brand_id),
        webinar_topic_name: String(body.webinar_topic_name).trim(),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Webinar topic added' }, 201)
  }

  if (section === 'speakers') {
    if (body.action === 'send-consent' && body.id) {
      const spk = await prisma.webinar_request_speaker.findUnique({ where: { id: Number(body.id) } })
      if (!spk) return jsonErr('Speaker not found', 404)
      const sd = (spk.speaker_data || {}) as Record<string, unknown>
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
      const consentUrl = `${baseUrl}/consent/speaker-${spk.id}`
      const name = String(sd.name || sd.doctor_name || 'Speaker')
      const email = String(sd.email || '')
      const mobile = String(sd.mobile_no || sd.mobile || '')

      if (email) {
        await dispatchTransactionalEmail({
          to: email,
          toName: name,
          subject: 'Glenmark eCME Speaker Consent',
          htmlBody: `<p>Dear Dr. ${name},</p><p>Please submit your consent: <a href="${consentUrl}">${consentUrl}</a></p>`,
        })
      }
      if (mobile) {
        await sendWebinarSpeakerConsentWhatsapp({
          mobile,
          doctorName: name,
          consentUrl,
          honorariumPaid: Boolean(sd.honorarium_paid),
        })
      }
      await prisma.webinar_request_speaker.update({
        where: { id: spk.id },
        data: {
          consent_mail_send_status: email ? 1 : spk.consent_mail_send_status,
          consent_whatsapp_send_status: mobile ? 1 : spk.consent_whatsapp_send_status,
          updated_at: new Date(),
        },
      })
      return jsonOk({ message: 'Speaker consent dispatched' })
    }

    if (!body.webinar_id) return jsonErr('webinar_id is required')
    const webinarId = Number(body.webinar_id)
    const doctorId = body.doctor_id ? Number(body.doctor_id) : null

    if (doctorId) {
      const existing = await prisma.webinar_request_speaker.findFirst({
        where: { webinar_id: webinarId, doctor_id: doctorId, deleted_at: null },
      })
      if (existing) {
        return jsonErr('This speaker is already added to the webinar.', 422)
      }
    }

    const webinar = await prisma.webinar_request.findUnique({
      where: { id: webinarId },
      select: { id: true, webinar_type_id: true },
    })
    if (webinar?.webinar_type_id === 2) {
      const count = await prisma.webinar_request_speaker.count({
        where: { webinar_id: webinarId, deleted_at: null },
      })
      if (count >= 6) {
        return jsonErr('Maximum 6 speakers are allowed for this webinar.', 422)
      }
    }

    const speakerData = body.speaker_data || {
      alias: body.alias || '',
      sbu_code: body.sbu_code || '',
      name: body.name || '',
      contact: body.contact || body.mobile_no || '',
      email: body.email || '',
      qualification: body.qualification || '',
      speciality: body.speciality || '',
      honorarium_paid: body.honorarium_paid ?? '0',
      speaker_photo: body.speaker_photo || null,
    }

    const item = await prisma.webinar_request_speaker.create({
      data: {
        webinar_id: webinarId,
        doctor_id: doctorId,
        speaker_data: speakerData,
        concent_status: 0,
        created_at: new Date(),
      },
    })

    if (doctorId && speakerData.speaker_photo) {
      await prisma.doctors.update({
        where: { id: doctorId },
        data: { doctor_image: String(speakerData.speaker_photo) },
      })
    }

    return jsonOk({ item, message: 'Speaker added successfully!' }, 201)
  }

  if (section === 'polls') {
    if (!body.webinar_id || !body.poll_question) {
      return jsonErr('webinar_id and poll_question are required')
    }
    const item = await prisma.webinar_request_poll.create({
      data: {
        webinar_id: Number(body.webinar_id),
        poll_title: body.poll_title || null,
        poll_question: String(body.poll_question),
        answer_type: body.answer_type === 'multiple' ? 'multiple' : 'single',
        poll_data: body.poll_data || [],
        status: Number(body.status ?? 1),
        created_by: session.userId,
        creator_by_type: session.role,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Poll created' }, 201)
  }

  if (section === 'surveys') {
    if (!body.webinar_id || !body.survey_title) {
      return jsonErr('webinar_id and survey_title are required')
    }
    const item = await prisma.webinar_request_survey.create({
      data: {
        webinar_id: Number(body.webinar_id),
        division_id: Number(body.division_id || session.divisionId || 1),
        survey_title: String(body.survey_title),
        survey_questions: body.survey_questions || [],
        status: 1,
        created_by: session.userId,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Survey created' }, 201)
  }

  return jsonErr(`POST not supported for section: ${section}`, 405)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error) return error

  const { section } = await params
  const body = await req.json()
  const id = Number(body.id)
  if (!id) return jsonErr('id is required')

  if (section === 'topics') {
    const item = await prisma.webinar_topic.update({
      where: { id },
      data: {
        ...(body.webinar_topic_name !== undefined && { webinar_topic_name: String(body.webinar_topic_name) }),
        ...(body.status !== undefined && { status: Number(body.status) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Topic updated' })
  }

  if (section === 'polls') {
    const item = await prisma.webinar_request_poll.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: Number(body.status) }),
        ...(body.poll_question !== undefined && { poll_question: String(body.poll_question) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Poll updated' })
  }

  if (section === 'surveys') {
    const item = await prisma.webinar_request_survey.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: Number(body.status) }),
        ...(body.survey_title !== undefined && { survey_title: String(body.survey_title) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Survey updated' })
  }

  if (section === 'speakers') {
    const existing = await prisma.webinar_request_speaker.findUnique({ where: { id } })
    if (!existing) return jsonErr('Speaker not found', 404)
    const oldData =
      existing.speaker_data && typeof existing.speaker_data === 'object' && !Array.isArray(existing.speaker_data)
        ? (existing.speaker_data as Record<string, unknown>)
        : {}
    const nextData = {
      ...oldData,
      ...(body.speaker_data || {}),
    }
    const item = await prisma.webinar_request_speaker.update({
      where: { id },
      data: {
        ...(body.doctor_id !== undefined && { doctor_id: body.doctor_id ? Number(body.doctor_id) : null }),
        speaker_data: nextData as object,
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Speaker updated successfully!' })
  }

  return jsonErr(`PATCH not supported for section: ${section}`, 405)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error) return error

  const { section } = await params
  const { searchParams } = new URL(req.url)
  const id = Number(searchParams.get('id'))
  if (!id) return jsonErr('id query parameter is required')

  const now = new Date()
  if (section === 'topics') {
    await prisma.webinar_topic.update({ where: { id }, data: { deleted_at: now } })
  } else if (section === 'speakers') {
    await prisma.webinar_request_speaker.update({ where: { id }, data: { deleted_at: now } })
  } else if (section === 'polls') {
    await prisma.webinar_request_poll.update({ where: { id }, data: { deleted_at: now } })
  } else if (section === 'surveys') {
    await prisma.webinar_request_survey.update({ where: { id }, data: { deleted_at: now } })
  } else {
    return jsonErr(`DELETE not supported for section: ${section}`, 405)
  }

  return jsonOk({ message: 'Record deleted' })
}
