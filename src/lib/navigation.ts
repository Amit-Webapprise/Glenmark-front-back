import type { UserRole } from '@/lib/auth'

export interface NavChild {
  label: string
  path: string
  roles?: UserRole[]
}

export interface NavItem {
  label: string
  icon: string
  path?: string
  roles?: UserRole[]
  children?: NavChild[]
}

export const SIDEBAR_MENU: NavItem[] = [
  {
    label: 'Dashboard',
    icon: 'bi-speedometer2',
    path: '/',
  },
  {
    label: 'eCME',
    icon: 'bi-camera-video',
    roles: ['Admin', 'Division', 'Field', 'Support'],
    children: [
      { label: 'Webinars', path: '/ecme/webinars' },
      { label: 'Create Webinar', path: '/ecme/create' },
      { label: 'Draft Webinars', path: '/ecme/drafts' },
      { label: 'Speaker Management', path: '/ecme/speakers' },
      { label: 'Participant Management', path: '/ecme/participants' },
      { label: 'Survey & Poll', path: '/ecme/surveys' },
      { label: 'Ratings', path: '/ecme/ratings' },
      { label: 'Webinar Topics', path: '/ecme/topics' },
    ],
  },
  {
    label: 'Marketing Activity',
    icon: 'bi-megaphone',
    roles: ['Admin', 'Division', 'Field'],
    children: [
      { label: 'All Activities', path: '/marketing/activities' },
      { label: 'My Tasks', path: '/marketing/my-tasks' },
      { label: 'My Team Tasks', path: '/marketing/my-team' },
      { label: 'Activity Library', path: '/marketing/library' },
      { label: 'OMA Approval', path: '/marketing/oma-approval' },
      { label: 'Categories & Config', path: '/marketing/configurations' },
      { label: 'Analytics', path: '/marketing/analytics' },
    ],
  },
  {
    label: 'Meta Live',
    icon: 'bi-broadcast',
    roles: ['Admin', 'Division', 'Field', 'Support'],
    children: [
      { label: 'FB Live Videos', path: '/metalive/fblive' },
      { label: 'Support Queue', path: '/metalive/support' },
      { label: 'Rejection Reversal', path: '/metalive/reversals' },
      { label: 'FB Topics', path: '/metalive/topics' },
      { label: 'Views & Imports', path: '/metalive/views' },
    ],
  },
  {
    label: 'Manage Poster Activity',
    icon: 'bi-image',
    roles: ['Admin', 'Division', 'Field'],
    children: [
      { label: 'Posters & Media', path: '/poster/list' },
      { label: 'Create Poster (Field)', path: '/poster/create' },
      { label: 'FSO Templates', path: '/poster/fso-templates' },
    ],
  },
  {
    label: 'WhatsApp',
    icon: 'bi-whatsapp',
    roles: ['Admin', 'Division'],
    children: [
      { label: 'WA Campaigns', path: '/whatsapp/campaigns' },
      { label: 'WA Templates', path: '/whatsapp/templates' },
      { label: 'Clicks & Replies', path: '/whatsapp/engagement' },
    ],
  },
  {
    label: 'Mail',
    icon: 'bi-envelope',
    roles: ['Admin', 'Division'],
    children: [
      { label: 'Email Campaigns', path: '/mail/campaigns' },
      { label: 'Mail Templates', path: '/mail/templates' },
      { label: 'Mail Logs', path: '/mail/logs' },
    ],
  },
  {
    label: 'Manage Doctor',
    icon: 'bi-person-plus',
    roles: ['Admin', 'Division'],
    children: [
      { label: 'Doctor List', path: '/doctor/list' },
      { label: 'Doctor Imports & Logs', path: '/doctor/imports' },
      { label: 'Doctor Landing Page', path: '/doctor/landing-pages' },
      { label: 'Registered FSO', path: '/doctor/registered-fso' },
    ],
  },
  {
    label: 'Content Repository',
    icon: 'bi-folder2-open',
    roles: ['Admin', 'Division', 'Vendor'],
    children: [
      { label: 'Published Content', path: '/content-repo' },
      { label: 'Review & Approvals', path: '/content-repo/manage' },
      { label: 'Vendors', path: '/content-repo/vendors' },
    ],
  },
  {
    label: 'QMS & Support',
    icon: 'bi-headset',
    children: [
      { label: 'Manage Queries', path: '/qms/queries' },
      { label: 'QMS Categories', path: '/qms/categories' },
      { label: 'QMS Chatboard', path: '/qms/chat' },
    ],
  },
  {
    label: 'Insights & FireAI',
    icon: 'bi-graph-up-arrow',
    path: '/insights',
    roles: ['Admin', 'Division'],
  },
  {
    label: 'User Management',
    icon: 'bi-people',
    roles: ['Admin', 'Division'],
    children: [
      { label: 'HO / Division Users', path: '/users/ho' },
      { label: 'Field Users', path: '/users/field' },
      { label: 'Staff / Support Users', path: '/users/staff' },
      { label: 'PMT / MM Users', path: '/users/pmt-mm' },
      { label: 'Roles & Permissions', path: '/users/roles' },
    ],
  },
  {
    label: 'Masters & Admin',
    icon: 'bi-sliders',
    roles: ['Admin', 'Division'],
    children: [
      { label: 'Brand Management', path: '/masters/brands' },
      { label: 'Territory & Divisions', path: '/masters/territory' },
      { label: 'States & Cities', path: '/masters/geography' },
      { label: 'Specialities & MCI', path: '/masters/specialities' },
      { label: 'Facebook & YouTube', path: '/masters/social' },
      { label: 'System & Security Logs', path: '/masters/logs' },
    ],
  },
  {
    label: 'Download Report',
    icon: 'bi-download',
    path: '/reports',
  },
]

export function filterMenuByRole(role: UserRole): NavItem[] {
  return SIDEBAR_MENU.filter((item) => !item.roles || item.roles.includes(role)).map((item) => ({
    ...item,
    children: item.children?.filter((child) => !child.roles || child.roles.includes(role)),
  }))
}
