export type WebinarTabKey =
  | 'all'
  | 'pending_for_approval'
  | 'under_design'
  | 'under_process'
  | 'schedule'
  | 'live'
  | 'report_pending'
  | 'completed'
  | 'noshow'
  | 'cancelled'

export type WebinarModalState =
  | { type: 'none' }
  | { type: 'fso'; userId: number; title: string }
  | { type: 'brands'; webinar: WebinarManagementItem }
  | { type: 'specialities'; webinar: WebinarManagementItem }
  | { type: 'reject'; webinar: WebinarManagementItem }
  | { type: 'approve'; webinar: WebinarManagementItem }
  | { type: 'cancel'; webinar: WebinarManagementItem }
  | { type: 'update-link'; webinar: WebinarManagementItem }
  | { type: 'update-design'; webinar: WebinarManagementItem }
  | { type: 'go-live'; webinar: WebinarManagementItem }
  | { type: 'update-status'; webinar: WebinarManagementItem }
  | { type: 'upload-report'; webinar: WebinarManagementItem }
  | { type: 'edit-override'; webinar: WebinarManagementItem }
  | { type: 'timeline'; webinar: WebinarManagementItem }
  | { type: 'content'; webinar: WebinarManagementItem }
  | { type: 'campaign'; campaignId: number; webinar: WebinarManagementItem }

export interface WebinarSpeakerSummary {
  id: number
  doctor_id: number | null
  name: string
  alias: string
  specialty: string
  uid: string
  sbu_code: string
  concent_status: number
}

export interface WebinarDateParts {
  day: string
  monthYear: string
  timeLabel: string
  isoDate: string
  time24: string
  dmyDate: string
}

export interface WebinarManagementItem {
  id: number
  webinar_id: string
  division_id: number
  divisionName: string
  clusterName: string
  webinar_type_id: number
  webinarTypeName: string
  meeting_type_id: number | null
  meetingTypeName: string
  topic_id: number | null
  topicName: string
  topicDescription: string
  complianceCode: string
  zoneNames: string
  territoryNames: string
  webinar_date: string | null
  webinar_time: string | null
  dateParts: WebinarDateParts
  webinar_step_status: string
  webinar_comment: string | null
  statusDisplay: string
  brandNames: string[]
  specialityNames: string[]
  creatorId: number
  creatorName: string
  creatorEmpCode: string
  creatorHq: string
  creatorState: string
  speakers: WebinarSpeakerSummary[]
  registrationsCount: number
  attendeesCount: number
  pollCount: number
  surveyCount: number
  ratingsCount: number
  ratingsAvgRate: number
  campaignId: number | null
  webinarContentCount: number
  zoom_meet_link: string | null
  zoom_owner_name: string | null
  upcoming_video: string | null
  live_video_link: string | null
  speaker_link: string | null
  moderatorLink: string | null
  channel_id: number | null
  liteWebinarPdf: string | null
  primeWebinarDesign: string | null
  brandingImage: string | null
  registrationDesktop: string | null
  registrationMobile: string | null
  pdfInviteFile: string | null
  referenceTemplateImage: string | null
  designDescription: string | null
  hasReport: boolean
  reportImage: string | null
  reportUrl: string | null
  firstProofImage: string | null
  secondProofImage: string | null
  finalReportComment: string | null
  rejectRemarks: string | null
  editRemarks: string | null
  createdDateLabel: string
  createdTimeLabel: string
  createdMonthName: string
  approvalDateLabel: string
  approvalTimeLabel: string
  approvedByName: string
}

export type WebinarTabCounts = Record<WebinarTabKey, number>

export interface SelectOptionItem {
  id: number
  name: string
}

export interface WebinarMetaOptions {
  divisions: SelectOptionItem[]
  brands: SelectOptionItem[]
  channels: SelectOptionItem[]
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface WebinarManagementResponse {
  items: WebinarManagementItem[]
  counts: WebinarTabCounts
  pagination: PaginationMeta
  meta?: WebinarMetaOptions
}

export interface FsoDetailsData {
  name: string
  employee_id: string
  email: string
  mobile: string
  division: string
  territory_code: string
  zone: string
}

export interface TimelineEntryData {
  id: number
  type: string
  heading: string
  statusColor: string
  icon: string
  remarks: string | null
  userName: string
  userRole: string
  timeLabel: string
}

export interface RepositoryContentItem {
  id: number
  content_title: string
  content_id: string
  pyc_code: string
  brandName: string
  contentTypeName: string
  content_type_id: number
  publishedDate: string
  fileUrl: string
  checked: boolean
}

export interface ManualContentItem {
  id: number
  title: string
  pyc_code: string
  fileName: string
  fileUrl: string
  addedAt: string
}

export interface CampaignDetailsData {
  id: number
  name: string
  status: string
  scheduledAt: string
  sourcePhone: string
  audienceCount: number
  sentCount: number
  deliveredCount: number
  readCount: number
  failedCount: number
  repliedCount: number
  clickedCount: number
  templateName: string
  templateText: string
}
