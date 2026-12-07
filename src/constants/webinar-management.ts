import type { WebinarTabCounts, WebinarTabKey } from '@/types/webinar'

export const DEFAULT_WEBINAR_TAB_COUNTS: WebinarTabCounts = {
  all: 0,
  pending_for_approval: 0,
  under_design: 0,
  under_process: 0,
  schedule: 0,
  live: 0,
  report_pending: 0,
  completed: 0,
  noshow: 0,
  cancelled: 0,
}

export interface WebinarTabDefinition {
  key: WebinarTabKey
  label: string
  iconClass: string
  iconColor?: string
  isVisible: (ctx: { isSupport: boolean; isAdmin: boolean }) => boolean
}

export const WEBINAR_MANAGEMENT_TABS: WebinarTabDefinition[] = [
  {
    key: 'all',
    label: 'All',
    iconClass: 'fa-solid fa-list',
    iconColor: '#ed1c24',
    isVisible: () => true,
  },
  {
    key: 'pending_for_approval',
    label: 'Pending For Approval',
    iconClass: 'fa-solid fa-clock-rotate-left',
    iconColor: '#4f9901',
    isVisible: ({ isSupport }) => !isSupport,
  },
  {
    key: 'under_design',
    label: 'Under Design',
    iconClass: 'fa-solid fa-compass-drafting',
    iconColor: '#000b88',
    isVisible: ({ isSupport, isAdmin }) => isSupport || isAdmin,
  },
  {
    key: 'under_process',
    label: 'Under Process',
    iconClass: 'fa-solid fa-hourglass-half',
    iconColor: '#f49b06',
    isVisible: () => true,
  },
  {
    key: 'schedule',
    label: 'Scheduled',
    iconClass: 'fa-solid fa-calendar-days',
    iconColor: '#2196f3',
    isVisible: () => true,
  },
  {
    key: 'live',
    label: 'Live',
    iconClass: 'fa-solid fa-circle fa-beat',
    iconColor: 'red',
    isVisible: () => true,
  },
  {
    key: 'report_pending',
    label: 'Report Pending',
    iconClass: 'fa-solid fa-file-circle-exclamation',
    iconColor: 'orange',
    isVisible: () => true,
  },
  {
    key: 'completed',
    label: 'Completed',
    iconClass: 'fa-solid fa-circle-check',
    iconColor: '#00a336',
    isVisible: () => true,
  },
  {
    key: 'noshow',
    label: 'No Show',
    iconClass: 'fa-solid fa-shop-slash',
    iconColor: '#333333',
    isVisible: () => true,
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    iconClass: 'fa-solid fa-circle-xmark',
    iconColor: '#ed1c24',
    isVisible: () => true,
  },
]

export const VALID_WEBINAR_TABS = new Set<WebinarTabKey>(
  WEBINAR_MANAGEMENT_TABS.map((t) => t.key)
)

export interface StatusBadgeAppearance {
  className: string
  iconClass?: string
  label: string
  color?: string
  background?: string
}

export const WEBINAR_STATUS_BADGE_CONFIG: Record<string, StatusBadgeAppearance> = {
  ReportPending: {
    className: 'timer new_pending',
    label: 'Report Pending',
  },
  ApprovalPending: {
    className: 'timer new_pending',
    label: 'Pending For Approval',
    color: '#4f9901',
    background: 'rgb(79 153 1 / 10%)',
  },
  UnderDesign: {
    className: 'timer new_pending',
    label: 'Under Design',
  },
  UnderProcess: {
    className: 'timer new_pending',
    label: 'Webinar Under Process',
  },
  Scheduled: {
    className: 'timer new_pending',
    label: 'Scheduled',
    color: '#4285f4',
    background: 'rgb(66 133 244 / 20%)',
  },
  Live: {
    className: 'timer new_pendings',
    label: 'Live',
  },
  Completed: {
    className: 'complted_rs',
    label: 'Completed',
  },
  NoShow: {
    className: 'new_inprocess',
    label: 'No Show',
  },
  Cancelled: {
    className: 'new_rejected',
    label: 'Cancelled',
  },
  Rejected: {
    className: 'new_rejected',
    label: 'Rejected',
  },
}

export const ATTACH_ELIGIBLE_TABS = new Set<WebinarTabKey>([
  'all',
  'pending_for_approval',
  'under_design',
  'under_process',
  'schedule',
  'live',
])

export const MODIFIABLE_WEBINAR_STEPS = new Set<string>([
  'ApprovalPending',
  'UnderDesign',
  'UnderProcess',
  'Scheduled',
])

export const ATTENDEE_LINK_STEPS = new Set<string>([
  'UnderDesign',
  'UnderProcess',
  'Scheduled',
  'Live',
  'Completed',
])

export const MODERATOR_LINK_STEPS = new Set<string>(['UnderProcess', 'Scheduled', 'Live'])

export const TIMELINE_PRESENTATION_MAP: Record<
  string,
  { heading: string; statusColor: string; icon: string }
> = {
  Initiated: { heading: 'Webinar Initiated', statusColor: 'primary', icon: 'fa-solid fa-play' },
  Approved: { heading: 'Webinar Approved', statusColor: 'success', icon: 'fa-solid fa-check' },
  DesignAdded: { heading: 'Design Uploaded', statusColor: 'info', icon: 'fa-solid fa-palette' },
  Processed: { heading: 'Webinar Link Updated', statusColor: 'info', icon: 'fa-solid fa-link' },
  Scheduled: {
    heading: 'Webinar Scheduled',
    statusColor: 'primary',
    icon: 'fa-solid fa-calendar-check',
  },
  Live: { heading: 'Webinar Marked Live', statusColor: 'danger', icon: 'fa-solid fa-video' },
  Completed: {
    heading: 'Webinar Completed',
    statusColor: 'success',
    icon: 'fa-solid fa-circle-check',
  },
  Cancelled: { heading: 'Webinar Cancelled', statusColor: 'danger', icon: 'fa-solid fa-ban' },
  Rejected: { heading: 'Webinar Rejected', statusColor: 'danger', icon: 'fa-solid fa-xmark' },
  NoShow: { heading: 'Marked No Show', statusColor: 'warning', icon: 'fa-solid fa-shop-slash' },
  WebinarDetailsUpdate: {
    heading: 'Webinar Schedule Updated (Override)',
    statusColor: 'warning',
    icon: 'fa-solid fa-pen-to-square',
  },
  ContentAdd: {
    heading: 'Content Attached to Webinar',
    statusColor: 'info',
    icon: 'fa-solid fa-paperclip',
  },
}

export function formatBadgeCount(count: number): string {
  if (count >= 10_000_000) return `${Number((count / 10_000_000).toFixed(1))}Cr`
  if (count >= 100_000) return `${Number((count / 100_000).toFixed(1))}L`
  if (count >= 1_000) return `${Number((count / 1_000).toFixed(1))}K`
  return String(count)
}
