'use client'

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'
import { useAuth } from '@/components/AuthContext'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import Select2Field from '@/components/Select2Field'
import MultiSelectField from '@/components/webinar/MultiSelectField'
import { WebinarDateInput, WebinarTimeInput } from '@/components/webinar/DateTimePickers'
import LiteTemplateCanvas, {
  renderLiteTemplateToBlob,
  type CanvasSpeakerInput,
  type TemplateRecord,
} from '@/components/webinar/LiteTemplateCanvas'
import {
  loadJQueryValidate,
  type JQueryValidatePlugin,
  type JQueryValidatorInstance,
} from '@/lib/jquery-validate'

interface WebinarTypeItem {
  id: number
  type_name: string
}

interface MeetingTypeItem {
  id: number
  meeting_type_name: string
}

interface BrandItem {
  id: number
  brand_name: string | null
}

interface TopicItem {
  id: number
  brand_id: number
  webinar_topic_name: string
}

interface DoctorMatch {
  id: number
  sbu_code: string
  doctor_name: string
  doctor_image: string | null
  qualification: string | null
  speciality: string | null
  mobile_no: string | null
  email: string | null
}

interface SpeakerRow {
  id: number
  doctor_id: number | null
  speaker_data: {
    alias?: string
    sbu_code?: string
    name?: string
    contact?: string
    email?: string
    qualification?: string
    speciality?: string
    honorarium_paid?: string | number
    speaker_photo?: string | null
  }
}

function formatLongDate(dateStr: string): string {
  if (!dateStr) return 'Date not specified'
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return 'Date not specified'
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatTime12(time24: string): string {
  if (!time24) return 'Time not specified'
  const [hStr, mStr] = time24.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return 'Time not specified'
  const ampm = h >= 12 ? 'PM' : 'AM'
  const disp = h % 12 || 12
  return `${disp}:${String(m).padStart(2, '0')} ${ampm} Onwards`
}

function parseUtcTimeToInput(rawTime: unknown): string {
  if (!rawTime) return ''
  const d = new Date(String(rawTime))
  if (Number.isNaN(d.getTime())) return ''
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

function CreateWebinarWizard() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryWebinarId = searchParams.get('id')

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [webinarId, setWebinarId] = useState<number | null>(
    queryWebinarId ? Number(queryWebinarId) : null
  )
  const [showTypeModal, setShowTypeModal] = useState(!queryWebinarId)
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null)
  const [typeError, setTypeError] = useState('')

  // Meta
  const [types, setTypes] = useState<WebinarTypeItem[]>([])
  const [meetingTypes, setMeetingTypes] = useState<MeetingTypeItem[]>([])
  const [brands, setBrands] = useState<BrandItem[]>([])
  const [topics, setTopics] = useState<TopicItem[]>([])
  const [zones, setZones] = useState<string[]>([])
  const [territories, setTerritories] = useState<string[]>([])
  const [restrictedDates, setRestrictedDates] = useState<string[]>([])
  const [templates, setTemplates] = useState<TemplateRecord[]>([])

  // Step 1 fields
  const [meetingTypeId, setMeetingTypeId] = useState('')
  const [meetingDate, setMeetingDate] = useState('')
  const [meetingTime, setMeetingTime] = useState('')
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([])
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [newTopicName, setNewTopicName] = useState('')
  const [selectedZones, setSelectedZones] = useState<string[]>([])
  const [selectedTerritories, setSelectedTerritories] = useState<string[]>([])
  const [complianceCode, setComplianceCode] = useState('')

  // Step 2: Speakers
  const [speakers, setSpeakers] = useState<SpeakerRow[]>([])
  const [sbuSearch, setSbuSearch] = useState('')
  const [doctorMatches, setDoctorMatches] = useState<DoctorMatch[]>([])
  const [doctorId, setDoctorId] = useState<number | null>(null)
  const [speakerAlias, setSpeakerAlias] = useState('')
  const [speakerName, setSpeakerName] = useState('')
  const [speakerContact, setSpeakerContact] = useState('')
  const [speakerEmail, setSpeakerEmail] = useState('')
  const [speakerPhoto, setSpeakerPhoto] = useState('')
  const [speakerQual, setSpeakerQual] = useState('')
  const [speakerSpec, setSpeakerSpec] = useState('')
  const [speakerPaid, setSpeakerPaid] = useState<'0' | '1' | ''>('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  // Edit speaker modal
  const [editingSpeaker, setEditingSpeaker] = useState<SpeakerRow | null>(null)
  const [editContact, setEditContact] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editQual, setEditQual] = useState('')
  const [editSpec, setEditSpec] = useState('')
  const [editPaid, setEditPaid] = useState<'0' | '1'>('0')
  const [editPhoto, setEditPhoto] = useState('')

  // Compliance modal (Step 2 -> Step 3)
  const [showComplianceModal, setShowComplianceModal] = useState(false)
  const [complianceInput, setComplianceInput] = useState('')

  // Step 3: Template
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null)
  const [designRequirements, setDesignRequirements] = useState('')
  const [designRefFile, setDesignRefFile] = useState<File | null>(null)
  const [designPreviewUrl, setDesignPreviewUrl] = useState('')
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  // Status feedback
  const [saving, setSaving] = useState(false)

  // jQuery Validate refs
  const jqRef = useRef<JQueryStatic | null>(null)
  const step1FormRef = useRef<HTMLFormElement>(null)
  const step2FormRef = useRef<HTMLFormElement>(null)
  const editSpeakerFormRef = useRef<HTMLFormElement>(null)
  const complianceFormRef = useRef<HTMLFormElement>(null)
  const templateFormRef = useRef<HTMLFormElement>(null)
  const step1ValidatorRef = useRef<JQueryValidatorInstance | null>(null)
  const step2ValidatorRef = useRef<JQueryValidatorInstance | null>(null)
  const editSpeakerValidatorRef = useRef<JQueryValidatorInstance | null>(null)
  const complianceValidatorRef = useRef<JQueryValidatorInstance | null>(null)
  const templateValidatorRef = useRef<JQueryValidatorInstance | null>(null)
  const step1SubmittedRef = useRef(false)
  const step2SubmittedRef = useRef(false)
  const step3SubmittedRef = useRef(false)

  const latestStateRef = useRef({
    selectedTypeId,
    isLite: false,
    meetingDate,
    meetingTime,
    selectedTopicId,
    restrictedDates,
    designPreviewUrl,
  })
  latestStateRef.current = {
    selectedTypeId,
    isLite: (types.find((t) => Number(t.id) === Number(selectedTypeId))?.type_name?.toLowerCase() === 'lite') || selectedTypeId === 2,
    meetingDate,
    meetingTime,
    selectedTopicId,
    restrictedDates,
    designPreviewUrl,
  }

  const activeDivisionIds = useMemo(() => {
    if (user?.divisionIds && user.divisionIds.length > 0) return user.divisionIds
    return user?.divisionId ? [user.divisionId] : []
  }, [user])

  const multipleDivisionsWarning = !webinarId && activeDivisionIds.length > 1

  const loadMeta = useCallback(async (divId: number) => {
    const res = await fetch(`/api/ecme/meta?divisionId=${divId}`, { cache: 'no-store' })
    const d = await res.json()
    if (d.status === 1) {
      setTypes(d.types || [])
      setMeetingTypes(d.meetingTypes || [])
      setBrands(d.brands || [])
      setTopics(d.topics || [])
      setZones(d.zones || [])
      setTerritories(d.territories || [])
      setRestrictedDates(d.restrictedDates || [])
      const tplList: TemplateRecord[] = d.templates || []
      setTemplates(tplList)
      if (tplList.length > 0) {
        setSelectedTemplateId((prev) => prev ?? Number(tplList[0].id))
      }
    }
  }, [])

  const loadExistingWebinar = useCallback(
    async (id: number) => {
      const res = await fetch(`/api/webinars/${id}`, { cache: 'no-store' })
      const json = await res.json()
      if (json.status === 1 && json.webinar) {
        const w = json.webinar
        if (w.division_id) {
          await loadMeta(Number(w.division_id))
        }
        const wd = (w.webinar_data || {}) as Record<string, unknown>
        const normalizeIdList = (raw: unknown): string[] => {
          if (Array.isArray(raw)) {
            return raw
              .flatMap((v) => String(v).split(','))
              .map((s) => s.trim())
              .filter(Boolean)
          }
          if (typeof raw === 'string') {
            return raw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          }
          return []
        }

        setSelectedTypeId(Number(w.webinar_type_id || 1))
        setShowTypeModal(false)
        setMeetingTypeId(w.meeting_type_id ? String(w.meeting_type_id) : '')
        if (w.webinar_date) setMeetingDate(String(w.webinar_date).slice(0, 10))
        if (w.webinar_time) setMeetingTime(parseUtcTimeToInput(w.webinar_time))

        const bIds = normalizeIdList(wd.brand_id)
        const zIds = normalizeIdList(wd.zone_id)
        const tIds = normalizeIdList(wd.territory_id)
        setSelectedBrandIds(bIds)
        setSelectedZones(zIds)
        setSelectedTerritories(tIds)

        if (wd.topic_type === 'add_new') {
          setSelectedTopicId('add_new')
          setNewTopicName(String(wd.new_topic_name || ''))
        } else if (w.topic_id) {
          setSelectedTopicId(String(w.topic_id))
        }
        if (wd.compliance_code) {
          setComplianceCode(String(wd.compliance_code))
          setComplianceInput(String(wd.compliance_code))
        }

        setSpeakers(json.speakers || [])

        if (json.templateData) {
          const td = json.templateData
          if (td.template_id) setSelectedTemplateId(Number(td.template_id))
          if (td.design_requirenment_description) {
            setDesignRequirements(String(td.design_requirenment_description))
          }
          if (td.refferance_template_image) {
            setDesignPreviewUrl(`/storage/webinar_final_design/${td.refferance_template_image}`)
          }
        }
      }
    },
    [loadMeta]
  )

  useEffect(() => {
    if (authLoading || !user) return
    const divId = activeDivisionIds[0] || user.divisionId || 0
    loadMeta(divId)
  }, [authLoading, user, activeDivisionIds, loadMeta])

  useEffect(() => {
    if (queryWebinarId) {
      const idNum = Number(queryWebinarId)
      if (idNum > 0) {
        setWebinarId(idNum)
        loadExistingWebinar(idNum)
      }
    }
  }, [queryWebinarId, loadExistingWebinar])

  // Filtered topics for selected brands
  const filteredTopics = useMemo(() => {
    if (selectedBrandIds.length === 0) return topics
    const bSet = new Set(selectedBrandIds)
    return topics.filter((t) => bSet.has(String(t.brand_id)))
  }, [topics, selectedBrandIds])

  const selectedTypeObj = useMemo(
    () => types.find((t) => Number(t.id) === Number(selectedTypeId)) || null,
    [types, selectedTypeId]
  )
  const isLite = selectedTypeObj?.type_name?.toLowerCase() === 'lite' || selectedTypeId === 2
  const pageTitle = selectedTypeObj
    ? `Create ${selectedTypeObj.type_name} Webinar`
    : 'Create Webinar'

  // Live SBU / Doctor search
  useEffect(() => {
    const q = sbuSearch.trim()
    if (q.length < 2 || doctorId !== null) {
      setDoctorMatches([])
      return
    }
    const timer = setTimeout(async () => {
      const divId = activeDivisionIds[0] || user?.divisionId || 0
      const res = await fetch(`/api/ecme/doctors?q=${encodeURIComponent(q)}&divisionId=${divId}`)
      const d = await res.json()
      if (d.status === 1) {
        setDoctorMatches(d.items || [])
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [sbuSearch, doctorId, activeDivisionIds, user?.divisionId])

  const selectDoctor = (doc: DoctorMatch) => {
    setDoctorId(doc.id)
    setSbuSearch(doc.sbu_code)
    setSpeakerName(doc.doctor_name)
    setSpeakerContact(doc.mobile_no || '')
    setSpeakerEmail(doc.email || '')
    setSpeakerQual(doc.qualification || '')
    setSpeakerSpec(doc.speciality || '')
    setSpeakerPhoto(doc.doctor_image || '')
    setDoctorMatches([])
  }

  const resetSpeakerForm = () => {
    setDoctorId(null)
    setSbuSearch('')
    setSpeakerAlias('')
    setSpeakerName('')
    setSpeakerContact('')
    setSpeakerEmail('')
    setSpeakerQual('')
    setSpeakerSpec('')
    setSpeakerPhoto('')
    setSpeakerPaid('')
    setDoctorMatches([])
    step2SubmittedRef.current = false
    step2ValidatorRef.current?.resetForm()
    if (jqRef.current && step2FormRef.current) {
      jqRef.current(step2FormRef.current).find('.error').removeClass('error')
    }
  }

  const handlePhotoUpload = async (file: File, target: 'add' | 'edit') => {
    setUploadingPhoto(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/ecme/upload-speaker-image', { method: 'POST', body: fd })
      const d = await res.json()
      if (d.status === 1 && d.image) {
        if (target === 'add') setSpeakerPhoto(d.image)
        else setEditPhoto(d.image)
        toast.success('Photo uploaded successfully')
      } else {
        toast.error(d.message || 'Photo upload failed')
      }
    } catch {
      toast.error('Photo upload failed')
    } finally {
      setUploadingPhoto(false)
    }
  }

  // Initialize jQuery Validation + custom methods for active wizard step
  useEffect(() => {
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled) return
      jqRef.current = $
      const jqv = ($ as unknown as { validator: JQueryValidatePlugin['validator'] }).validator

      jqv.addMethod(
        'restrictedDateCheck',
        function (_val: string, element: HTMLElement) {
          const ymd = latestStateRef.current.meetingDate
          return this.optional(element) || !latestStateRef.current.restrictedDates.includes(ymd)
        },
        'Selected meeting date is restricted.'
      )

      jqv.addMethod(
        'validWebinarTime',
        function (_val: string, element: HTMLElement) {
          const hhmm = latestStateRef.current.meetingTime
          if (!hhmm) return this.optional(element)
          const [h, m] = hhmm.split(':').map(Number)
          if (Number.isNaN(h) || Number.isNaN(m)) return false
          const mins = h * 60 + m
          return mins >= 9 * 60 && mins < 21 * 60
        },
        'Webinars can be scheduled only between 9:00 AM and 9:00 PM.'
      )

      jqv.addMethod(
        'validAdvancePlanning',
        function () {
          const { meetingDate: md, meetingTime: mt, isLite: liteMode } = latestStateRef.current
          if (!md || !mt) return true
          const dt = new Date(`${md}T${mt}:00`)
          if (Number.isNaN(dt.getTime())) return false
          const now = new Date()
          if (liteMode) {
            const minLite = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 0, 0, 0)
            return dt >= minLite
          }
          const minPrime = new Date(now.getTime() + 12 * 60 * 60 * 1000)
          return dt >= minPrime
        },
        () =>
          latestStateRef.current.isLite
            ? 'Lite webinars must be planned at least 2 days in advance.'
            : 'Prime webinars must be planned at least 12 hours in advance.'
      )

      const defaultPlacement = (error: JQuery<HTMLElement>, element: JQuery<HTMLElement>) => {
        if (element.attr('name') === 'paid' || element.attr('name') === 'honorarium') {
          const target = element.closest('.mb-3, .col-12').find('.honorarium-error')
          if (target.length) {
            target.html('').append(error)
            return
          }
        }
        if (element.closest('.multiselect-error').length) {
          error.insertAfter(element.closest('.multiselect-error'))
          return
        }
        if (element.is('select') && element.next('.select2-container').length) {
          error.insertAfter(element.next('.select2-container'))
          return
        }
        error.insertAfter(element)
      }

      if (step === 1 && step1FormRef.current) {
        const $form = $(step1FormRef.current) as JQuery<HTMLFormElement> & {
          validate: JQueryValidatePlugin
        }
        if (step1ValidatorRef.current) {
          try {
            step1ValidatorRef.current.destroy()
          } catch {
            // ignore
          }
        }
        step1ValidatorRef.current = $form.validate({
          ignore: [],
          rules: {
            selectMeetingType: { required: true },
            meetingDate: { required: true, restrictedDateCheck: true },
            meetingTime: { required: true, validWebinarTime: true, validAdvancePlanning: true },
            'brandName[]': { required: true },
            selectTopic: { required: true },
            new_topic_name: {
              required: () => latestStateRef.current.selectedTopicId === 'add_new',
              noHtmlTags: true,
              noSpaces: true,
            },
            'selectZone[]': { required: true },
            'selectTerritories[]': { required: true },
          },
          messages: {
            selectMeetingType: { required: 'Please select Meeting Type.' },
            meetingDate: { required: 'Please select Meeting Date.' },
            meetingTime: { required: 'Please select Meeting Time.' },
            'brandName[]': { required: 'Please select at least one Brand.' },
            selectTopic: { required: 'Please select Topic.' },
            new_topic_name: { required: 'Please enter New Topic Name.' },
            'selectZone[]': { required: 'Please select at least one Zone.' },
            'selectTerritories[]': { required: 'Please select at least one Territory.' },
          },
          errorPlacement: defaultPlacement,
        })
      }

      if (step === 2 && step2FormRef.current) {
        const $form = $(step2FormRef.current) as JQuery<HTMLFormElement> & {
          validate: JQueryValidatePlugin
        }
        if (step2ValidatorRef.current) {
          try {
            step2ValidatorRef.current.destroy()
          } catch {
            // ignore
          }
        }
        step2ValidatorRef.current = $form.validate({
          ignore: [],
          rules: {
            sbu_code: { required: true, noSpaces: true },
            speaker_alias: { required: true },
            speaker_name: { required: true, noSpaces: true, noHtmlTags: true },
            speaker_contact: {
              required: true,
              noSpaces: true,
              minlength: 10,
              maxlength: 15,
              numberWithPlus: true,
            },
            speaker_email: { required: true, noSpaces: true, strictEmail: true },
            uploadPhoto: { required: true },
            speaker_qualification: { required: true, noSpaces: true },
            speaker_speciality: { required: true, noSpaces: true },
            paid: { required: true },
          },
          messages: {
            uploadPhoto: { required: 'Please upload speaker photo.' },
          },
          errorPlacement: defaultPlacement,
        })
      }

      if (step === 3 && templateFormRef.current) {
        const $form = $(templateFormRef.current) as JQuery<HTMLFormElement> & {
          validate: JQueryValidatePlugin
        }
        if (templateValidatorRef.current) {
          try {
            templateValidatorRef.current.destroy()
          } catch {
            // ignore
          }
        }
        templateValidatorRef.current = $form.validate({
          ignore: [],
          rules: {
            template_id: {
              required: () => latestStateRef.current.isLite,
            },
            design_requirements: {
              required: () => !latestStateRef.current.isLite,
              noSpaces: true,
              maxlength: 550,
            },
            design_reference_file: {
              required: () => !latestStateRef.current.isLite && !latestStateRef.current.designPreviewUrl,
              extension: 'jpg|jpeg|png|gif',
              maxsize: 5242880,
            },
          },
          errorPlacement: defaultPlacement,
        })
      }
    })
    return () => {
      cancelled = true
    }
  }, [step])

  // Re-validate controlled Step 1 fields once user attempts submission
  useEffect(() => {
    if (step !== 1 || !step1SubmittedRef.current) return
    const timer = setTimeout(() => {
      if (step1ValidatorRef.current && step1FormRef.current) {
        step1ValidatorRef.current.form()
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [
    step,
    meetingTypeId,
    meetingDate,
    meetingTime,
    selectedBrandIds,
    selectedTopicId,
    newTopicName,
    selectedZones,
    selectedTerritories,
    selectedTypeId,
  ])

  // Re-validate controlled Step 2 fields once user attempts adding speaker
  useEffect(() => {
    if (step !== 2 || !step2SubmittedRef.current) return
    const timer = setTimeout(() => {
      if (step2ValidatorRef.current && step2FormRef.current) {
        step2ValidatorRef.current.form()
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [step, sbuSearch, speakerAlias, speakerName, speakerContact, speakerEmail, speakerPhoto, speakerQual, speakerSpec, speakerPaid])

  // Re-validate Step 3 fields once user attempts submission
  useEffect(() => {
    if (step !== 3 || !step3SubmittedRef.current) return
    const timer = setTimeout(() => {
      if (templateValidatorRef.current && templateFormRef.current) {
        templateValidatorRef.current.form()
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [step, selectedTemplateId, designRequirements, designRefFile, designPreviewUrl])

  // Edit Speaker modal validator
  useEffect(() => {
    if (!editingSpeaker) {
      if (editSpeakerValidatorRef.current) {
        try {
          editSpeakerValidatorRef.current.destroy()
        } catch {
          // ignore
        }
        editSpeakerValidatorRef.current = null
      }
      return
    }
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !editSpeakerFormRef.current) return
      const $form = $(editSpeakerFormRef.current) as JQuery<HTMLFormElement> & {
        validate: JQueryValidatePlugin
      }
      editSpeakerValidatorRef.current = $form.validate({
        ignore: [],
        rules: {
          whatsappNo: {
            required: true,
            noSpaces: true,
            minlength: 10,
            maxlength: 13,
            numberWithPlus: true,
          },
          emailId: { required: true, noSpaces: true, strictEmail: true },
          qualification: { required: true, noSpaces: true },
          speciality: { required: true, noSpaces: true },
          honorarium: { required: true },
        },
        errorPlacement: (error: JQuery<HTMLElement>, element: JQuery<HTMLElement>) => {
          if (element.attr('name') === 'honorarium') {
            element.closest('.col-md-6').find('.honorarium-error').html('').append(error)
            return
          }
          error.insertAfter(element)
        },
      })
    })
    return () => {
      cancelled = true
    }
  }, [editingSpeaker])

  // Compliance modal validator
  useEffect(() => {
    if (!showComplianceModal) {
      if (complianceValidatorRef.current) {
        try {
          complianceValidatorRef.current.destroy()
        } catch {
          // ignore
        }
        complianceValidatorRef.current = null
      }
      return
    }
    let cancelled = false
    loadJQueryValidate().then(($) => {
      if (cancelled || !complianceFormRef.current) return
      const $form = $(complianceFormRef.current) as JQuery<HTMLFormElement> & {
        validate: JQueryValidatePlugin
      }
      complianceValidatorRef.current = $form.validate({
        rules: {
          enter_compliance_code: { required: true, noSpaces: true },
        },
      })
    })
    return () => {
      cancelled = true
    }
  }, [showComplianceModal])

  const validateStep1 = (isDraft: boolean): { ok: boolean; error?: string } => {
    if (!selectedTypeId) return { ok: false, error: 'Please select a webinar type.' }
    if (multipleDivisionsWarning) {
      return { ok: false, error: 'Webinar can be created for only one division at a time.' }
    }
    if (!isDraft) {
      step1SubmittedRef.current = true
      if (step1ValidatorRef.current && !step1ValidatorRef.current.form()) {
        return { ok: false }
      }
      if (!meetingTypeId) return { ok: false, error: 'Please select Meeting Type.' }
      if (!meetingDate) return { ok: false, error: 'Please select Meeting Date.' }
      if (restrictedDates.includes(meetingDate)) {
        return { ok: false, error: 'Selected meeting date is restricted.' }
      }
      if (!meetingTime) return { ok: false, error: 'Please select Meeting Time.' }
      const [h, m] = meetingTime.split(':').map(Number)
      const mins = h * 60 + m
      if (mins < 9 * 60 || mins >= 21 * 60) {
        return { ok: false, error: 'Webinars can be scheduled only between 9:00 AM and 9:00 PM.' }
      }
      if (selectedBrandIds.length === 0) return { ok: false, error: 'Please select at least one Brand.' }
      if (!selectedTopicId) return { ok: false, error: 'Please select Topic.' }
      if (selectedTopicId === 'add_new' && !newTopicName.trim()) {
        return { ok: false, error: 'Please enter New Topic Name.' }
      }
      if (selectedZones.length === 0) return { ok: false, error: 'Please select at least one Zone.' }
      if (selectedTerritories.length === 0) return { ok: false, error: 'Please select at least one Territory.' }
    } else if (meetingDate && restrictedDates.includes(meetingDate)) {
      return { ok: false, error: 'Selected meeting date is restricted.' }
    }
    return { ok: true }
  }

  const saveStep1 = async (isDraft: boolean) => {
    const check = validateStep1(isDraft)
    if (!check.ok) {
      if (check.error) toast.error(check.error)
      return
    }

    setSaving(true)
    try {
      const payload = {
        division_id: activeDivisionIds[0] || user?.divisionId,
        webinar_type_id: selectedTypeId,
        meeting_type_id: meetingTypeId || null,
        topic_id: selectedTopicId && selectedTopicId !== 'add_new' ? Number(selectedTopicId) : null,
        webinar_date: meetingDate || null,
        webinar_time: meetingTime || null,
        webinar_step_status: 'Draft',
        webinar_data: {
          brand_id: selectedBrandIds,
          zone_id: selectedZones,
          territory_id: selectedTerritories,
          topic_type: selectedTopicId || '',
          new_topic_name: selectedTopicId === 'add_new' ? newTopicName.trim() : null,
        },
      }

      const url = webinarId ? `/api/webinars/${webinarId}` : '/api/webinars'
      const method = webinarId ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data.status !== 1) {
        toast.error(data.message || 'Failed to save webinar details')
        return
      }

      const nextId = data.item?.id || webinarId
      setWebinarId(nextId)

      if (isDraft) {
        toast.success('Webinar saved as draft successfully!')
        router.push('/ecme/drafts')
      } else {
        toast.success('Data saved successfully!')
        setStep(2)
      }
    } catch {
      toast.error('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleAddSpeaker = async () => {
    if (!webinarId) return
    step2SubmittedRef.current = true
    if (step2ValidatorRef.current && !step2ValidatorRef.current.form()) {
      return
    }
    if (!sbuSearch.trim() || !speakerAlias || !speakerName.trim() || !speakerContact.trim() || !speakerEmail.trim() || !speakerQual.trim() || !speakerSpec.trim() || !speakerPaid) {
      toast.error('Please fill all required speaker fields.')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/ecme/speakers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webinar_id: webinarId,
          doctor_id: doctorId,
          speaker_data: {
            alias: speakerAlias,
            sbu_code: sbuSearch.trim(),
            name: speakerName.trim(),
            contact: speakerContact.trim(),
            email: speakerEmail.trim(),
            qualification: speakerQual.trim(),
            speciality: speakerSpec.trim(),
            honorarium_paid: speakerPaid,
            speaker_photo: speakerPhoto || null,
          },
        }),
      })
      const d = await res.json()
      if (!res.ok || d.status !== 1) {
        toast.error(d.message || 'Failed to add speaker')
        return
      }
      resetSpeakerForm()
      toast.success('Speaker added successfully!')
      await loadExistingWebinar(webinarId)
    } catch {
      toast.error('Failed to add speaker')
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateSpeaker = async () => {
    if (!editingSpeaker || !webinarId) return
    if (editSpeakerValidatorRef.current && !editSpeakerValidatorRef.current.form()) {
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/ecme/speakers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingSpeaker.id,
          speaker_data: {
            contact: editContact,
            email: editEmail,
            qualification: editQual,
            speciality: editSpec,
            honorarium_paid: editPaid,
            speaker_photo: editPhoto || editingSpeaker.speaker_data?.speaker_photo || null,
          },
        }),
      })
      const d = await res.json()
      if (d.status === 1) {
        setEditingSpeaker(null)
        toast.success('Speaker updated successfully!')
        await loadExistingWebinar(webinarId)
      } else {
        toast.error(d.message || 'Failed to update speaker')
      }
    } catch {
      toast.error('Failed to update speaker')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSpeaker = async (spkId: number) => {
    if (!webinarId) return
    try {
      const res = await fetch(`/api/ecme/speakers?id=${spkId}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Speaker deleted successfully!')
        await loadExistingWebinar(webinarId)
      } else {
        toast.error('Failed to delete speaker')
      }
    } catch {
      toast.error('Failed to delete speaker')
    }
  }

  const handleStep2Next = () => {
    if (speakers.length === 0) {
      toast.error('Please add at least one speaker before continuing.')
      return
    }
    const hasHonorarium = speakers.some((s) => String(s.speaker_data?.honorarium_paid) === '1')
    if (hasHonorarium && !complianceCode.trim()) {
      setShowComplianceModal(true)
      return
    }
    setStep(3)
  }

  const saveComplianceAndProceed = async (e: React.FormEvent) => {
    e.preventDefault()
    if (complianceValidatorRef.current && !complianceValidatorRef.current.form()) {
      return
    }
    if (!complianceInput.trim() || !webinarId) {
      toast.error('Please enter compliance code.')
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/webinars/${webinarId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ compliance_code: complianceInput.trim() }),
      })
      const d = await res.json()
      if (d.status === 1) {
        setComplianceCode(complianceInput.trim())
        setShowComplianceModal(false)
        toast.success('Compliance code saved!')
        setStep(3)
      } else {
        toast.error(d.message || 'Failed to save compliance code')
      }
    } catch {
      toast.error('Failed to save compliance code')
    } finally {
      setSaving(false)
    }
  }

  const activeTemplate = useMemo(
    () => templates.find((t) => Number(t.id) === Number(selectedTemplateId)) || templates[0] || null,
    [templates, selectedTemplateId]
  )

  const resolvedTopicLabel = useMemo(() => {
    if (selectedTopicId === 'add_new') return newTopicName.trim() || 'Topic not available'
    return (
      topics.find((t) => String(t.id) === String(selectedTopicId))?.webinar_topic_name ||
      'Topic not available'
    )
  }, [selectedTopicId, newTopicName, topics])

  const canvasSpeakers: CanvasSpeakerInput[] = useMemo(
    () =>
      speakers.map((s) => {
        const sd = s.speaker_data || {}
        return {
          name: `${sd.alias || 'Dr.'} ${sd.name || ''}`.trim(),
          qualification: sd.qualification || '',
          speciality: sd.speciality || '',
          photo: sd.speaker_photo ? `/storage/webinar_speaker_image/${sd.speaker_photo}` : '',
        }
      }),
    [speakers]
  )

  const finalizeWebinar = async (isDraft: boolean) => {
    if (!webinarId) return

    if (!isDraft) {
      if (!isLite) {
        if (!designRequirements.trim()) {
          toast.error('Please enter design requirements.')
          return
        }
        if (!designRefFile && !designPreviewUrl) {
          toast.error('Please upload a design reference image.')
          return
        }
      } else if (!activeTemplate) {
        toast.error('Please select a template first.')
        return
      }
    }

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('webinar_id', String(webinarId))
      fd.append('webinar_type_id', String(selectedTypeId || 1))
      fd.append('is_draft', isDraft ? '1' : '0')
      if (complianceCode) fd.append('compliance_code', complianceCode)

      if (isLite && activeTemplate) {
        fd.append('template_id', String(activeTemplate.id))
        const blob = await renderLiteTemplateToBlob(
          activeTemplate,
          resolvedTopicLabel,
          formatLongDate(meetingDate),
          formatTime12(meetingTime),
          canvasSpeakers,
          false
        )
        if (blob) {
          fd.append('final_image', blob, 'overlay.png')
        }
      } else {
        fd.append('design_requirements', designRequirements.trim())
        if (designRefFile) {
          fd.append('design_reference_file', designRefFile)
        }
      }

      const res = await fetch('/api/ecme/webinar-finalize', { method: 'POST', body: fd })
      const d = await res.json()
      if (!res.ok || d.status !== 1) {
        toast.error(d.message || 'Failed to submit webinar')
        return
      }

      setShowConfirmModal(false)
      toast.success(d.message || (isDraft ? 'Webinar saved as draft successfully!' : 'Webinar submitted successfully!'))
      router.push(d.redirectUrl || (isDraft ? '/ecme/drafts' : '/ecme/webinars'))
    } catch {
      toast.error('Failed to submit webinar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="rs_white_shadow mb-3">
        <div className="row">
          <div className="col-lg-auto col-md-auto col-sm-auto col-auto my-auto me-auto">
            <h2 className="main_title m-0" id="webinarTitle">
              {pageTitle}
              <a
                href="#"
                onClick={(e) => e.preventDefault()}
                className="text-dark ms-1"
                title="Choose the webinar type and enter required compliance details."
              >
                <i className="fa-solid fa-circle-info"></i>
              </a>
            </h2>
          </div>
        </div>

        {multipleDivisionsWarning && (
          <div className="alert alert-warning py-2 small mt-2">
            Webinar can be created for only one division at a time. Please select a single division in the top header.
          </div>
        )}

        <div className="row">
          <div className="col-12">
            <div className="white_table">
              <div className="rs_acti_step_form">
                <div className="row">
                  <div className="col-12">
                    <div className="rs_step_from">
                      {/* 3-Step Progress Stepper */}
                      <div className="step_rs">
                        <div className={`rs_step_nav ${step === 1 ? 'active' : step > 1 ? 'rs_active' : ''}`}>
                          <span>
                            <p>1</p>
                            <i className="fa-solid fa-circle-check"></i>
                          </span>
                          Webinar Detail
                        </div>
                        <div className={`rs_step_nav ${step === 2 ? 'active' : step > 2 ? 'rs_active' : ''}`}>
                          <span>
                            <p>2</p>
                            <i className="fa-solid fa-circle-check"></i>
                          </span>
                          Speaker Detail
                        </div>
                        <div className={`rs_step_nav ${step === 3 ? 'active' : ''}`}>
                          <span>
                            <p>3</p>
                            <i className="fa-solid fa-circle-check"></i>
                          </span>
                          Template
                        </div>
                      </div>

                      {/* STEP 1: Webinar Detail */}
                      {step === 1 && (
                        <form id="step1Form" ref={step1FormRef} noValidate onSubmit={(e) => e.preventDefault()}>
                          <div className="row">
                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Meeting Type <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <Select2Field
                                    id="selectMeetingType"
                                    name="selectMeetingType"
                                    placeholder="Select Meeting Type"
                                    value={meetingTypeId}
                                    onChange={setMeetingTypeId}
                                    options={meetingTypes.map((m) => ({
                                      value: String(m.id),
                                      label: m.meeting_type_name,
                                    }))}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Meeting Date <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <WebinarDateInput
                                    id="meetingDate"
                                    name="meetingDate"
                                    value={meetingDate}
                                    onChange={setMeetingDate}
                                    restrictedDates={restrictedDates}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Meeting Time <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <WebinarTimeInput
                                    id="meetingTime"
                                    name="meetingTime"
                                    value={meetingTime}
                                    onChange={setMeetingTime}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Select Brand <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <input type="hidden" name="brandName[]" value={selectedBrandIds.join(',')} />
                                  <MultiSelectField
                                    placeholder="Select Brand"
                                    options={brands.map((b) => ({
                                      value: String(b.id),
                                      label: b.brand_name || `Brand #${b.id}`,
                                    }))}
                                    selected={selectedBrandIds}
                                    onChange={(ids) => {
                                      setSelectedBrandIds(ids)
                                      setSelectedTopicId('')
                                    }}
                                    showSelectAll={false}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Select Topic <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <Select2Field
                                    id="selectTopic"
                                    name="selectTopic"
                                    placeholder="Select Topic"
                                    value={selectedTopicId}
                                    onChange={setSelectedTopicId}
                                    options={[
                                      ...filteredTopics.map((t) => ({
                                        value: String(t.id),
                                        label: t.webinar_topic_name,
                                      })),
                                      ...(user?.role === 'Division' || user?.role === 'Admin'
                                        ? [{ value: 'add_new', label: 'Add New Topic' }]
                                        : []),
                                    ]}
                                  />
                                </div>
                              </div>
                            </div>

                            {selectedTopicId === 'add_new' && (
                              <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                                <div className="mb-3">
                                  <label className="form-label">
                                    New Topic Name <span className="text-danger">*</span>
                                  </label>
                                  <div className="multiselect-error">
                                    <input
                                      type="text"
                                      id="new_topic_name"
                                      name="new_topic_name"
                                      className="form-control"
                                      placeholder="Enter here"
                                      value={newTopicName}
                                      onChange={(e) =>
                                        setNewTopicName(e.target.value.replace(/[^a-zA-Z0-9 ]/g, ''))
                                      }
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Select Zone <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <input type="hidden" name="selectZone[]" value={selectedZones.join(',')} />
                                  <MultiSelectField
                                    placeholder="Select Zone"
                                    options={zones.map((z) => ({ value: z, label: z }))}
                                    selected={selectedZones}
                                    onChange={setSelectedZones}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
                              <div className="mb-3">
                                <label className="form-label">
                                  Select Territory <span className="text-danger">*</span>
                                </label>
                                <div className="multiselect-error">
                                  <input type="hidden" name="selectTerritories[]" value={selectedTerritories.join(',')} />
                                  <MultiSelectField
                                    placeholder="Select Territory"
                                    options={territories.map((t) => ({ value: t, label: t }))}
                                    selected={selectedTerritories}
                                    onChange={setSelectedTerritories}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="step_rs_buttons mt-3">
                            <div className="step_rs_btn">
                              <button
                                type="button"
                                className="btn btn-yellow save_as_draft"
                                disabled={saving}
                                onClick={() => saveStep1(true)}
                              >
                                <i className="fa-regular fa-file me-1"></i>
                                Save As Draft
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary"
                                disabled={saving}
                                onClick={() => saveStep1(false)}
                              >
                                {saving ? 'Processing...' : 'Next Step'}
                                <i className="fa-solid fa-angle-right ms-2"></i>
                              </button>
                            </div>
                          </div>
                        </form>
                      )}

            {/* STEP 2: Speaker Detail */}
            {step === 2 && (
              <div>
                <form id="step2Form" ref={step2FormRef} noValidate onSubmit={(e) => e.preventDefault()}>
                <div className="row">
                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3 position-relative">
                      <label className="form-label">
                        Enter SBU/P Code <span className="text-danger">*</span>
                      </label>
                      <div className="multiselect-error">
                        <input
                          type="text"
                          id="sbu_code"
                          name="sbu_code"
                          className="form-control"
                          placeholder="Enter SBU Code/P"
                          value={sbuSearch}
                          onChange={(e) => {
                            setDoctorId(null)
                            setSbuSearch(e.target.value)
                          }}
                        />
                      </div>
                      {doctorMatches.length > 0 && (
                        <div
                          className="list-group position-absolute w-100 shadow-sm"
                          style={{ zIndex: 1050, maxHeight: 210, overflowY: 'auto' }}
                        >
                          {doctorMatches.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              className="list-group-item list-group-item-action py-1 px-2 small"
                              onClick={() => selectDoctor(doc)}
                            >
                              <div className="fw-semibold">{doc.doctor_name}</div>
                              <div className="text-muted" style={{ fontSize: 11 }}>
                                {doc.sbu_code} {doc.speciality ? `• ${doc.speciality}` : ''}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Speaker Alias <span className="text-danger">*</span>
                      </label>
                      <div className="multiselect-error">
                        <Select2Field
                          id="speaker_alias"
                          name="speaker_alias"
                          placeholder="Select Alias"
                          value={speakerAlias}
                          onChange={setSpeakerAlias}
                          options={[
                            { value: 'Mr.', label: 'Mr.' },
                            { value: 'Mrs.', label: 'Mrs.' },
                            { value: 'Dr.', label: 'Dr.' },
                            { value: 'Prof.', label: 'Prof.' },
                          ]}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Speaker Name <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        id="speaker_name"
                        name="speaker_name"
                        className="form-control"
                        placeholder="Enter Speaker Name"
                        value={speakerName}
                        onChange={(e) => setSpeakerName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        WhatsApp No <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        id="speaker_contact"
                        name="speaker_contact"
                        className="form-control"
                        placeholder="Enter here"
                        value={speakerContact}
                        onChange={(e) => setSpeakerContact(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Email ID <span className="text-danger">*</span>
                      </label>
                      <input
                        type="email"
                        id="speaker_email"
                        name="speaker_email"
                        className="form-control"
                        placeholder="Enter Email ID"
                        value={speakerEmail}
                        onChange={(e) => setSpeakerEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Upload Photo <span className="text-danger">*</span>
                      </label>
                      <div className="multiselect-error">
                        <input type="hidden" id="uploadPhoto_add" name="uploadPhoto" value={speakerPhoto} />
                        <div className="d-flex align-items-center gap-2">
                          <input
                            type="file"
                            id="imageProfile_add"
                            className="form-control"
                            accept="image/*"
                            disabled={uploadingPhoto}
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) handlePhotoUpload(f, 'add')
                            }}
                          />
                          {speakerPhoto && (
                            <img
                              src={`/storage/webinar_speaker_image/${speakerPhoto}`}
                              alt="Speaker"
                              style={{ width: 38, height: 35, objectFit: 'cover', borderRadius: 4, border: '1px solid #ccc' }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Qualification <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        id="speaker_qualification"
                        name="speaker_qualification"
                        className="form-control"
                        placeholder="Enter Qualification"
                        value={speakerQual}
                        onChange={(e) => setSpeakerQual(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-lg-3 col-md-3 col-sm-4 col-12">
                    <div className="mb-3">
                      <label className="form-label">
                        Speciality <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        id="speaker_speciality"
                        name="speaker_speciality"
                        className="form-control"
                        placeholder="Enter Speciality"
                        value={speakerSpec}
                        onChange={(e) => setSpeakerSpec(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-12">
                    <h3 style={{ fontSize: 14, fontWeight: 600 }}>
                      Honorarium paid to doctor? <span className="text-danger">*</span>
                    </h3>
                    <div className="d-flex align-items-center gap-4 mt-1">
                      <label className="form-check-label d-flex align-items-center gap-2" style={{ cursor: 'pointer' }}>
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          name="paid"
                          value="1"
                          checked={speakerPaid === '1'}
                          onChange={() => setSpeakerPaid('1')}
                        />
                        Yes
                      </label>
                      <label className="form-check-label d-flex align-items-center gap-2" style={{ cursor: 'pointer' }}>
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          name="paid"
                          value="0"
                          checked={speakerPaid === '0'}
                          onChange={() => setSpeakerPaid('0')}
                        />
                        No
                      </label>
                    </div>
                    <div className="honorarium-error"></div>
                  </div>

                  <div className="col-12 text-end mt-2">
                    <button
                      type="button"
                      className="btn btn-primary me-2"
                      disabled={saving}
                      onClick={handleAddSpeaker}
                    >
                      <i className="fa fa-plus me-2"></i> Add Speaker
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={resetSpeakerForm}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                </form>

                <hr />

                <h2 className="main_title m-0 mb-3">Speakers List</h2>
                <div className="tab_table">
                  <div className="table-responsive">
                    <table className="table table-sm table-bordered align-middle">
                      <thead>
                        <tr>
                          <th>Sr No</th>
                          <th>Name</th>
                          <th>WhatsApp No</th>
                          <th>Email</th>
                          <th>Qualification</th>
                          <th>Speciality</th>
                          <th>Photo</th>
                          <th>Honorarium</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {speakers.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="text-center text-muted py-3">
                              No data available
                            </td>
                          </tr>
                        ) : (
                          speakers.map((s, idx) => {
                            const sd = s.speaker_data || {}
                            return (
                              <tr key={s.id}>
                                <td>{idx + 1}</td>
                                <td>{`${sd.alias || ''} ${sd.name || '-'}`.trim()}</td>
                                <td>{sd.contact || '-'}</td>
                                <td>{sd.email || '-'}</td>
                                <td>{sd.qualification || '-'}</td>
                                <td>{sd.speciality || '-'}</td>
                                <td>
                                  {sd.speaker_photo ? (
                                    <img
                                      src={`/storage/webinar_speaker_image/${sd.speaker_photo}`}
                                      alt={sd.name || 'Speaker'}
                                      style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 4 }}
                                    />
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td>{String(sd.honorarium_paid) === '1' ? 'Yes' : 'No'}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 me-2"
                                    title="Edit"
                                    onClick={() => {
                                      setEditingSpeaker(s)
                                      setEditContact(sd.contact || '')
                                      setEditEmail(sd.email || '')
                                      setEditQual(sd.qualification || '')
                                      setEditSpec(sd.speciality || '')
                                      setEditPaid(String(sd.honorarium_paid) === '1' ? '1' : '0')
                                      setEditPhoto(sd.speaker_photo || '')
                                    }}
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="15.98" height="15.98" viewBox="0 0 15.98 15.98">
                                      <g transform="translate(101.407 5174.617)">
                                        <g transform="translate(-131.813 -5175)">
                                          <path d="M18.418,5.972,17.007,4.562a1.921,1.921,0,0,0-2.715,0L11.927,6.934,4.942,13.912A3.191,3.191,0,0,0,4,16.19v2.166a.626.626,0,0,0,.624.624H6.79a3.217,3.217,0,0,0,2.278-.942l6.984-6.978,2.366-2.372a1.914,1.914,0,0,0,0-2.709ZM8.182,17.151a1.955,1.955,0,0,1-1.392.58H5.248V16.19a1.945,1.945,0,0,1,.58-1.392L12.37,8.263l2.359,2.359L8.188,17.164ZM17.538,7.8,15.616,9.73,13.256,7.37l1.922-1.929a.671.671,0,0,1,.949,0l1.411,1.411a.665.665,0,0,1,.193.474.676.676,0,0,1-.193.474Zm.193,9.93H11.49a.624.624,0,1,0,0,1.248h6.242a.624.624,0,0,0,0-1.248Z" transform="translate(26.906 -3.117)" fill="#535353" />
                                        </g>
                                      </g>
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0"
                                    title="Delete"
                                    onClick={() => handleDeleteSpeaker(s.id)}
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18.98" height="18.98" viewBox="0 0 24 24">
                                      <g fill="#F53F3F">
                                        <path fillRule="evenodd" d="M10.31 2.25h3.38c.217 0 .406 0 .584.028a2.25 2.25 0 0 1 1.64 1.183c.084.16.143.339.212.544l.111.335a1.25 1.25 0 0 0 1.263.91h3a.75.75 0 0 1 0 1.5h-17a.75.75 0 0 1 0-1.5h3.09a1.25 1.25 0 0 0 1.173-.91l.112-.335c.068-.205.127-.384.21-.544a2.25 2.25 0 0 1 1.641-1.183c.178-.028.367-.028.583-.028zm-1.302 3a2.757 2.757 0 0 0 .175-.428l.1-.3c.091-.273.112-.328.133-.368a.75.75 0 0 1 .547-.395c.045-.007.104-.009.392-.009h3.29c.288 0 .348.002.392.01a.75.75 0 0 1 .547.394c.021.04.042.095.133.369l.1.3.039.112c.039.109.085.214.136.315z" clipRule="evenodd" />
                                        <path d="M5.915 8.45a.75.75 0 1 0-1.497.1l.464 6.952c.085 1.282.154 2.318.316 3.132.169.845.455 1.551 1.047 2.104.591.554 1.315.793 2.17.905.822.107 1.86.107 3.146.107h.879c1.285 0 2.324 0 3.146-.107.854-.112 1.578-.351 2.17-.905.591-.553.877-1.26 1.046-2.104.162-.813.23-1.85.316-3.132l.464-6.952a.75.75 0 0 0-1.497-.1l-.46 6.9c-.09 1.347-.154 2.285-.294 2.99-.137.685-.327 1.047-.6 1.303-.274.256-.648.422-1.34.512-.713.093-1.653.095-3.004.095h-.774c-1.35 0-2.29-.002-3.004-.095-.692-.09-1.066-.256-1.34-.512-.273-.256-.463-.618-.6-1.303-.14-.705-.204-1.643-.294-2.99z" />
                                        <path d="M9.425 10.254a.75.75 0 0 1 .821.671l.5 5a.75.75 0 0 1-1.492.15l-.5-5a.75.75 0 0 1 .671-.821zM14.575 10.254a.75.75 0 0 1 .671.82l-.5 5a.75.75 0 0 1-1.492-.149l.5-5a.75.75 0 0 1 .82-.671z" />
                                      </g>
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="step_rs_buttons mt-3">
                  <div className="step_rs_btn">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setStep(1)}
                    >
                      <i className="fa-solid fa-angle-left me-2"></i>
                      Back Step
                    </button>
                    <button
                      type="button"
                      className="btn btn-yellow save_as_draft"
                      onClick={() => {
                        toast.success('Webinar saved as draft successfully!')
                        router.push('/ecme/drafts')
                      }}
                    >
                      <i className="fa-regular fa-file me-1"></i>
                      Save As Draft
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={speakers.length === 0}
                      onClick={handleStep2Next}
                    >
                      Next Step <i className="fa-solid fa-angle-right ms-2"></i>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Template */}
            {step === 3 && (
              <form id="templateForm" ref={templateFormRef} noValidate onSubmit={(e) => e.preventDefault()}>
                <input
                  type="hidden"
                  id="template_id"
                  name="template_id"
                  value={activeTemplate?.id ? String(activeTemplate.id) : ''}
                />
                {isLite ? (
                  <div className="row g-3">
                    <div className="col-lg-3 col-md-4 col-sm-4 col-12">
                      <h2 className="main_title m-0">
                        <i className="fa-regular fa-image me-2" style={{ verticalAlign: 'baseline' }}></i> Select Templates
                      </h2>
                      <hr />
                      <div className="select_poster_rs" style={{ maxHeight: 540, overflowY: 'auto' }}>
                        <ul className="tabs">
                          {templates.map((tpl) => {
                            const active = Number(activeTemplate?.id) === Number(tpl.id)
                            return (
                              <li
                                key={String(tpl.id)}
                                className={`tab-link ${active ? 'current' : ''}`}
                                onClick={() => setSelectedTemplateId(Number(tpl.id))}
                              >
                                <div className="rs_poster">
                                  <img
                                    src={`/storage/webinar_template/${tpl.template_name}`}
                                    alt={`Template ${tpl.id}`}
                                  />
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    </div>

                    <div className="col-lg-9 col-md-8 col-sm-8 col-12">
                      <h2 className="main_title m-0">
                        <i className="fa-regular fa-images me-2" style={{ verticalAlign: 'baseline' }}></i> Templates View
                      </h2>
                      <hr />
                      <LiteTemplateCanvas
                        template={activeTemplate}
                        topic={resolvedTopicLabel}
                        dateLabel={formatLongDate(meetingDate)}
                        timeLabel={formatTime12(meetingTime)}
                        speakers={canvasSpeakers}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="row g-3">
                    <div className="col-lg-6 col-md-6 col-12">
                      <div className="mb-3">
                        <label className="form-label">
                          Design Requirements <span className="text-danger">*</span>
                        </label>
                        <textarea
                          id="design_requirements"
                          name="design_requirements"
                          className="form-control"
                          rows={4}
                          maxLength={550}
                          placeholder="Please Enter Additional Design Requirements"
                          value={designRequirements}
                          onChange={(e) => setDesignRequirements(e.target.value)}
                        />
                        <small
                          className={`d-block text-end mt-1 ${
                            designRequirements.length >= 530 ? 'text-danger' : 'text-muted'
                          }`}
                        >
                          {designRequirements.length} / 550 characters
                        </small>
                      </div>
                    </div>

                    <div className="col-lg-6 col-md-6 col-12">
                      <div className="mb-0">
                        <label className="form-label">
                          Upload Design Reference <span className="text-danger">*</span>
                        </label>
                        <div className="multiselect-error">
                          <div className="rs_upload_img">
                            <input
                              type="file"
                              id="design_reference_file"
                              name="design_reference_file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null
                                setDesignRefFile(file)
                                if (file) {
                                  const url = URL.createObjectURL(file)
                                  setDesignPreviewUrl(url)
                                }
                              }}
                            />
                            <i className="fa-solid fa-cloud-arrow-up fs-7"></i>
                            <h5>File Upload Design Reference</h5>
                            {designPreviewUrl && (
                              <div className="mt-3">
                                <img
                                  src={designPreviewUrl}
                                  alt="Design Preview"
                                  className="img-fluid"
                                  style={{
                                    width: 'auto',
                                    maxHeight: 220,
                                    borderRadius: 12,
                                    boxShadow: '0 6px 15px rgba(0,0,0,0.15)',
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="step_rs_buttons mt-3">
                  <div className="step_rs_btn">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={saving}
                      onClick={() => setStep(2)}
                    >
                      <i className="fa-solid fa-angle-left me-2"></i>
                      Back Step
                    </button>
                    <button
                      type="button"
                      className="btn btn-yellow save_as_draft"
                      disabled={saving}
                      onClick={() => finalizeWebinar(true)}
                    >
                      <i className="fa-regular fa-file me-1"></i>
                      Save As Draft
                    </button>
                    <button
                      type="button"
                      className="btn btn-success"
                      disabled={saving}
                      onClick={() => {
                        step3SubmittedRef.current = true
                        if (templateValidatorRef.current && !templateValidatorRef.current.form()) {
                          return
                        }
                        setShowConfirmModal(true)
                      }}
                    >
                      <i className="fa-solid fa-circle-check me-1"></i>
                      Submit
                    </button>
                  </div>
                </div>
              </form>
            )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Select Webinar Type Modal */}
      {showTypeModal && (
        <div
          className="modal fade show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
          tabIndex={-1}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h1 className="modal-title fs-5">Select Webinar Type</h1>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => router.push('/ecme/webinars')}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>
              <div className="modal-body">
                {typeError && (
                  <div className="text-danger text-center small mb-2">{typeError}</div>
                )}
                <div className="plan_wrapper">
                  {types.map((t) => {
                    const isPrime = t.type_name.toLowerCase() === 'prime'
                    const isLitePlan = t.type_name.toLowerCase() === 'lite'
                    const isActive = Number(selectedTypeId) === Number(t.id)
                    return (
                      <div
                        key={t.id}
                        className={`plan_box ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedTypeId(Number(t.id))
                          setTypeError('')
                        }}
                      >
                        <div className="plan_icon">
                          {isPrime ? (
                            <i className="fa-regular fa-chess-queen" style={{ color: '#5b6bff', fontSize: 26 }}></i>
                          ) : isLitePlan ? (
                            <i className="fa-brands fa-confluence" style={{ color: '#ffb100', fontSize: 26 }}></i>
                          ) : (
                            <i className="fa-solid fa-calendar-days" style={{ color: '#28a745', fontSize: 26 }}></i>
                          )}
                        </div>
                        <h3>{t.type_name}</h3>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="modal-footer justify-content-center">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (!selectedTypeId) {
                      setTypeError('Please select a webinar type.')
                      return
                    }
                    setShowTypeModal(false)
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Speaker Modal */}
      {editingSpeaker && (
        <div
          className="modal fade show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
          tabIndex={-1}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h1 className="modal-title fs-5">Edit Speakers</h1>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setEditingSpeaker(null)}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </div>
              <div className="modal-body">
                <form id="editSpeakerForm" ref={editSpeakerFormRef} noValidate onSubmit={(e) => e.preventDefault()}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">WhatsApp No</label>
                    <input
                      type="text"
                      id="whatsappNo"
                      name="whatsappNo"
                      className="form-control"
                      value={editContact}
                      onChange={(e) => setEditContact(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Email ID</label>
                    <input
                      type="email"
                      id="emailId"
                      name="emailId"
                      className="form-control"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Qualification</label>
                    <input
                      type="text"
                      id="qualification"
                      name="qualification"
                      className="form-control"
                      value={editQual}
                      onChange={(e) => setEditQual(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Speciality</label>
                    <input
                      type="text"
                      id="speciality"
                      name="speciality"
                      className="form-control"
                      value={editSpec}
                      onChange={(e) => setEditSpec(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Upload Photo</label>
                    <input
                      type="file"
                      id="imageProfile_edit"
                      name="imageProfile"
                      className="form-control"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) handlePhotoUpload(f, 'edit')
                      }}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label d-block">Honorarium to be paid</label>
                    <div className="d-flex gap-3 mt-1">
                      <label className="form-check-label d-flex align-items-center gap-1">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          name="honorarium"
                          value="1"
                          checked={editPaid === '1'}
                          onChange={() => setEditPaid('1')}
                        />
                        Yes
                      </label>
                      <label className="form-check-label d-flex align-items-center gap-1">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          name="honorarium"
                          value="0"
                          checked={editPaid === '0'}
                          onChange={() => setEditPaid('0')}
                        />
                        No
                      </label>
                    </div>
                    <div className="honorarium-error"></div>
                  </div>
                </div>
                </form>
              </div>
              <div className="modal-footer justify-content-center">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setEditingSpeaker(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving}
                  onClick={handleUpdateSpeaker}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compliance Code Modal */}
      {showComplianceModal && (
        <div
          className="modal fade show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
          tabIndex={-1}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form id="complianceForm" ref={complianceFormRef} noValidate onSubmit={saveComplianceAndProceed}>
                <div className="modal-header">
                  <h1 className="modal-title fs-5">Compliance Code</h1>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={() => setShowComplianceModal(false)}
                  >
                    <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                  </button>
                </div>
                <div className="modal-body">
                  <label className="form-label mb-0">
                    Enter Compliance Code <span className="text-danger">*</span>
                  </label>
                  <small className="d-block mb-2 text-danger">
                    Note : Compliance code is mandatory if an honorarium is to be paid to any doctor.
                  </small>
                  <input
                    type="text"
                    id="enter_compliance_code"
                    name="enter_compliance_code"
                    className="form-control"
                    placeholder="Enter here"
                    value={complianceInput}
                    onChange={(e) => setComplianceInput(e.target.value)}
                  />
                </div>
                <div className="modal-footer justify-content-center">
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setShowComplianceModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Final Submission Confirm Modal */}
      {showConfirmModal && (
        <div
          className="modal fade show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
          tabIndex={-1}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Final Submission</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setShowConfirmModal(false)}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </div>
              <div className="modal-body text-center py-4">
                Are you sure you want to submit this webinar for approval?
              </div>
              <div className="modal-footer justify-content-center">
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={saving}
                  onClick={() => finalizeWebinar(false)}
                >
                  {saving ? 'Submitting...' : 'Yes'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={saving}
                  onClick={() => setShowConfirmModal(false)}
                >
                  No
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function CreateWebinarPage() {
  return (
    <Suspense
      fallback={
        <div className="rs_white_shadow py-5">
          <GlenmarkLoader size="lg" />
        </div>
      }
    >
      <CreateWebinarWizard />
    </Suspense>
  )
}
