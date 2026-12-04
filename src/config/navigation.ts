import type { UserRole } from '@/config/auth'

export interface NavChild {
  label: string
  path?: string
  roles?: UserRole[]
  children?: NavChild[]
}

export interface NavItem {
  label: string
  icon: string
  path?: string
  roles?: UserRole[]
  children?: NavChild[]
}

/**
 * Role-based menu tree matching Laravel resources/views/layout/header.blade.php
 */
const DIVISION_MENU: NavItem[] = [
  { label: 'Dashboard', icon: 'fa-solid fa-gauge', path: '/' },
  {
    label: 'eCME',
    icon: 'fa-solid fa-arrows-to-dot',
    children: [
      { label: 'Create Webinar', path: '/ecme/create' },
      { label: 'Draft Webinar', path: '/ecme/drafts' },
      { label: 'Webinar Management', path: '/ecme/webinars' },
      { label: 'Speaker Management', path: '/ecme/speakers' },
      { label: 'Participant Management', path: '/ecme/participants' },
      { label: 'Ratings', path: '/ecme/ratings' },
      { label: 'Survey & Poll', path: '/ecme/surveys' },
      { label: 'Webinar Topic', path: '/ecme/topics' },
    ],
  },
  {
    label: 'Marketing Activity',
    icon: 'fa-solid fa-arrows-to-eye',
    children: [
      { label: 'Activity List', path: '/marketing/library' },
      { label: 'My Pending Tasks', path: '/marketing/my-tasks' },
      { label: 'All Activities', path: '/marketing/activities' },
      { label: 'OMA Analytics', path: '/marketing/analytics' },
      { label: 'Marketing Activity Mail Logs', path: '/mail/logs' },
    ],
  },
  {
    label: 'Meta Live',
    icon: 'fa-brands fa-meta',
    children: [
      { label: 'Meta Live Report', path: '/metalive/fblive' },
      { label: 'Rejected Videos', path: '/metalive/reversals' },
      { label: 'Manage Topic', path: '/metalive/topics' },
    ],
  },
  {
    label: 'Manage Poster Activity',
    icon: 'fa-solid fa-list-check',
    children: [
      { label: 'Manage Poster', path: '/poster/list' },
      { label: 'All Poster Activities', path: '/poster/fso-templates' },
    ],
  },
  {
    label: 'WhatsApp',
    icon: 'fa-brands fa-whatsapp',
    children: [
      { label: 'Create Campaign', path: '/whatsapp/campaigns?mode=create' },
      { label: 'View All Campaign', path: '/whatsapp/campaigns' },
      { label: 'View Clicks & Reply', path: '/whatsapp/engagement' },
    ],
  },
  {
    label: 'Mail',
    icon: 'fa-regular fa-envelope',
    children: [
      { label: 'Create Template', path: '/mail/templates?mode=create' },
      { label: 'Manage Template', path: '/mail/templates' },
      { label: 'Create Campaign', path: '/mail/campaigns?mode=create' },
      { label: 'Manage Campaign', path: '/mail/campaigns' },
    ],
  },
  { label: 'Registered FSO', icon: 'fa-regular fa-registered', path: '/doctor/registered-fso' },
  { label: 'Doctor Landing Page', icon: 'fa-solid fa-notes-medical', path: '/doctor/landing-pages' },
  { label: 'Manage User', icon: 'fa-solid fa-users', path: '/users/ho' },
  { label: 'Manage Field User', icon: 'fa-solid fa-user-tie', path: '/users/field' },
  { label: 'Manage Doctor', icon: 'fa-solid fa-user-doctor', path: '/doctor/list' },
  { label: 'Brand Management', icon: 'fa-brands fa-gg-circle', path: '/masters/brands' },
  { label: 'Manage Marketing Activity', icon: 'fa-solid fa-gears', path: '/marketing/configurations' },
  { label: 'Content Repository', icon: 'fa-solid fa-align-center', path: '/content-repo' },
  { label: 'Manage Repository', icon: 'fa-solid fa-align-left', path: '/content-repo/manage' },
  {
    label: 'QMS & Support',
    icon: 'fa-solid fa-headset',
    children: [
      { label: 'Manage Queries', path: '/qms/queries' },
      { label: 'QMS Categories', path: '/qms/categories' },
      { label: 'QMS Chatboard', path: '/qms/chat' },
    ],
  },
  { label: 'Insights & FireAI', icon: 'fa-solid fa-chart-line', path: '/insights' },
  { label: 'Download Report', icon: 'fa-solid fa-download', path: '/reports' },
]

const ADMIN_MENU: NavItem[] = [
  { label: 'Dashboard', icon: 'fa-solid fa-gauge', path: '/' },
  { label: 'Manage User', icon: 'fa-solid fa-users', path: '/users/ho' },
  { label: 'Manage Support User', icon: 'fa-solid fa-user-shield', path: '/users/staff' },
  { label: 'Import Views', icon: 'fa-solid fa-file-import', path: '/metalive/views' },
  { label: 'Manage Field User', icon: 'fa-solid fa-user-tie', path: '/users/field' },
  { label: 'Manage Doctor', icon: 'fa-solid fa-user-doctor', path: '/doctor/list' },
  { label: 'Manage OMA Approval', icon: 'fa-solid fa-check-double', path: '/marketing/oma-approval' },
  { label: 'Hashtag Management', icon: 'fa-solid fa-hashtag', path: '/masters/brands?tab=hashtags' },
  { label: 'Master Variable', icon: 'fa-solid fa-code-branch', path: '/masters/brands?tab=variables' },
  {
    label: 'Meta Account Token Master',
    icon: 'fa-brands fa-meta',
    children: [
      { label: 'Meta Account Token', path: '/masters/social?tab=tokens' },
      { label: 'Meta Page Token', path: '/masters/social?tab=page-tokens' },
    ],
  },
  { label: 'Stuck Job Notifications', icon: 'fa-solid fa-bell', path: '/masters/jobs' },
  {
    label: 'Setting',
    icon: 'fa-solid fa-gears',
    children: [
      { label: 'Cluster Management', path: '/masters/territory?tab=clusters' },
      { label: 'Division Management', path: '/masters/territory' },
      { label: 'Field Level Management', path: '/masters/territory?tab=levels' },
      { label: 'Designation Master', path: '/masters/territory?tab=designations' },
      { label: 'Roles', path: '/users/roles' },
      { label: 'Meta Account', path: '/masters/social' },
      { label: 'Marketing Activity Category', path: '/marketing/configurations' },
      { label: 'Brand Management', path: '/masters/brands' },
      { label: 'Meta Page Master', path: '/masters/social?tab=pages' },
      { label: 'Youtube Channel Management', path: '/masters/social?tab=youtube' },
      { label: 'Speciality Master', path: '/masters/specialities' },
      { label: 'MCI Webinar Master', path: '/masters/specialities?tab=mci' },
      { label: 'State City Master', path: '/masters/geography' },
      { label: 'PMT MM Users', path: '/users/pmt-mm' },
      { label: 'Ads disable logs', path: '/masters/logs?tab=ads' },
      { label: 'Consent Logs', path: '/masters/logs?tab=consent' },
      {
        label: 'Content Repository',
        children: [{ label: 'Vendor Management', path: '/content-repo/vendors' }],
      },
      { label: 'Manage 2FA', path: '/masters/logs?tab=2fa' },
      { label: 'Mail and WhatsApp Log', path: '/masters/logs' },
      { label: 'Webinar Date Restriction', path: '/masters/specialities?tab=date-restriction' },
    ],
  },
  { label: 'QMS & Support', icon: 'fa-solid fa-headset', path: '/qms/queries' },
  { label: 'Download Report', icon: 'fa-solid fa-download', path: '/reports' },
]

const SUPPORT_MENU: NavItem[] = [
  { label: 'Dashboard', icon: 'fa-solid fa-gauge', path: '/' },
  {
    label: 'eCME',
    icon: 'fa-solid fa-arrows-to-dot',
    children: [{ label: 'Webinar Management', path: '/ecme/webinars' }],
  },
  {
    label: 'Meta Live',
    icon: 'fa-brands fa-meta',
    children: [
      { label: 'All Video', path: '/metalive/fblive' },
      {
        label: 'Video Request',
        children: [
          { label: 'View All Videos', path: '/metalive/support?stage=video-request' },
          { label: 'Assigned Videos', path: '/metalive/support?stage=video-request&assigned=1' },
        ],
      },
      {
        label: 'Meta Process',
        children: [
          { label: 'View All Videos', path: '/metalive/support?stage=meta-process' },
          { label: 'Assigned Videos', path: '/metalive/support?stage=meta-process&assigned=1' },
          { label: 'In Progress Videos', path: '/metalive/support?stage=in-progress' },
          { label: 'Failed Videos', path: '/metalive/support?stage=failed' },
          { label: 'Auto Post Log', path: '/metalive/support?stage=auto-post-log' },
        ],
      },
      {
        label: 'Meta Boosting',
        children: [
          { label: 'View All Videos', path: '/metalive/support?stage=meta-boosting' },
          { label: 'Assigned Videos', path: '/metalive/support?stage=meta-boosting&assigned=1' },
        ],
      },
      {
        label: 'Manage Report',
        children: [
          { label: 'View All Videos', path: '/metalive/support?stage=manage-report' },
          { label: 'Assigned Videos', path: '/metalive/support?stage=manage-report&assigned=1' },
        ],
      },
      {
        label: 'Report',
        children: [
          { label: 'Closed Videos', path: '/metalive/support?stage=closed' },
          { label: 'Rejected Videos', path: '/metalive/reversals' },
        ],
      },
      { label: 'Rejected Video Request', path: '/metalive/reversals?stage=rejected-request' },
    ],
  },
  {
    label: 'QMS & Support',
    icon: 'fa-solid fa-headset',
    children: [{ label: 'Manage Queries', path: '/qms/queries' }],
  },
  { label: 'Download Report', icon: 'fa-solid fa-download', path: '/reports' },
]

const FIELD_MENU: NavItem[] = [
  { label: 'Dashboard', icon: 'fa-solid fa-gauge', path: '/' },
  {
    label: 'eCME',
    icon: 'fa-solid fa-arrows-to-dot',
    children: [
      { label: 'Create Webinar', path: '/ecme/create' },
      { label: 'Draft Webinar', path: '/ecme/drafts' },
      { label: 'Webinar Management', path: '/ecme/webinars' },
    ],
  },
  {
    label: 'Marketing Activity',
    icon: 'fa-solid fa-arrows-to-eye',
    children: [
      { label: 'My Pending Tasks', path: '/marketing/my-tasks' },
      { label: 'All Activities', path: '/marketing/activities' },
      { label: 'OMA Analytics', path: '/marketing/analytics' },
    ],
  },
  {
    label: 'Meta Live',
    icon: 'fa-brands fa-meta',
    children: [
      { label: 'Add New Video', path: '/metalive/fblive?mode=create' },
      { label: 'Video List', path: '/metalive/fblive' },
    ],
  },
  {
    label: 'Manage Poster Activity',
    icon: 'fa-solid fa-list-check',
    children: [
      { label: 'Create Poster', path: '/poster/create' },
      { label: 'All Poster Activities', path: '/poster/fso-templates' },
    ],
  },
  {
    label: 'QMS & Support',
    icon: 'fa-solid fa-headset',
    children: [{ label: 'Manage Queries', path: '/qms/queries' }],
  },
  { label: 'Download Report', icon: 'fa-solid fa-download', path: '/reports' },
]

const VENDOR_MENU: NavItem[] = [
  { label: 'Content Repository', icon: 'fa-solid fa-align-center', path: '/content-repo' },
  { label: 'Manage Repository', icon: 'fa-solid fa-align-left', path: '/content-repo/manage' },
  { label: 'QMS & Support', icon: 'fa-solid fa-headset', path: '/qms/queries' },
]

export const SIDEBAR_MENU: NavItem[] = DIVISION_MENU

export function filterMenuByRole(role: UserRole): NavItem[] {
  if (role === 'Admin') return ADMIN_MENU
  if (role === 'Support') return SUPPORT_MENU
  if (role === 'Field') return FIELD_MENU
  if (role === 'Vendor') return VENDOR_MENU
  return DIVISION_MENU
}
