'use client'

import { CampaignTrackerDrawer } from '@/components/webinar/management/drawers/CampaignTrackerDrawer'
import { FsoDetailsDrawer } from '@/components/webinar/management/drawers/FsoDetailsDrawer'
import { ConfirmActionModal } from '@/components/webinar/management/modals/ConfirmActionModal'
import { EditOverrideModal } from '@/components/webinar/management/modals/EditOverrideModal'
import { GoLiveModal } from '@/components/webinar/management/modals/GoLiveModal'
import { ManageContentModal } from '@/components/webinar/management/modals/ManageContentModal'
import { PillsListModal } from '@/components/webinar/management/modals/PillsListModal'
import { RejectModal } from '@/components/webinar/management/modals/RejectModal'
import { UpdateDesignModal } from '@/components/webinar/management/modals/UpdateDesignModal'
import { UpdateLinkModal } from '@/components/webinar/management/modals/UpdateLinkModal'
import { UpdateStatusModal } from '@/components/webinar/management/modals/UpdateStatusModal'
import { UploadReportModal } from '@/components/webinar/management/modals/UploadReportModal'
import { WebinarTimelineModal } from '@/components/webinar/management/modals/WebinarTimelineModal'
import type { SelectOptionItem, WebinarModalState } from '@/types/webinar'

interface WebinarModalRendererProps {
  modal: WebinarModalState
  channels: SelectOptionItem[]
  canApprove: boolean
  onClose: () => void
  onRefresh: () => void
}

export function WebinarModalRenderer({
  modal,
  channels,
  canApprove,
  onClose,
  onRefresh,
}: WebinarModalRendererProps) {
  const handleSuccess = () => {
    onClose()
    onRefresh()
  }

  switch (modal.type) {
    case 'fso':
      return <FsoDetailsDrawer userId={modal.userId} title={modal.title} onClose={onClose} />
    case 'brands':
      return (
        <PillsListModal
          title={`Brands - #${modal.webinar.webinar_id}`}
          items={modal.webinar.brandNames}
          variant="brand"
          onClose={onClose}
        />
      )
    case 'specialities':
      return (
        <PillsListModal
          title={`Specialities - #${modal.webinar.webinar_id}`}
          items={modal.webinar.specialityNames}
          variant="speciality"
          onClose={onClose}
        />
      )
    case 'approve':
      return (
        <ConfirmActionModal
          webinar={modal.webinar}
          action="approve"
          title="Approve Webinar"
          promptText="Approve webinar"
          confirmLabel="Yes, Approve"
          confirmBtnClass="btn-success"
          onClose={onClose}
          onSuccess={handleSuccess}
        />
      )
    case 'cancel':
      return (
        <ConfirmActionModal
          webinar={modal.webinar}
          action="cancel"
          title="Cancel Webinar"
          promptText="Are you sure you want to cancel webinar"
          confirmLabel="Yes, Cancel Webinar"
          confirmBtnClass="btn-danger"
          onClose={onClose}
          onSuccess={handleSuccess}
        />
      )
    case 'reject':
      return <RejectModal webinar={modal.webinar} onClose={onClose} onSuccess={handleSuccess} />
    case 'update-link':
      return <UpdateLinkModal webinar={modal.webinar} onClose={onClose} onSuccess={handleSuccess} />
    case 'update-design':
      return (
        <UpdateDesignModal webinar={modal.webinar} onClose={onClose} onSuccess={handleSuccess} />
      )
    case 'go-live':
      return (
        <GoLiveModal
          webinar={modal.webinar}
          channels={channels}
          onClose={onClose}
          onSuccess={handleSuccess}
        />
      )
    case 'update-status':
      return (
        <UpdateStatusModal webinar={modal.webinar} onClose={onClose} onSuccess={handleSuccess} />
      )
    case 'upload-report':
      return (
        <UploadReportModal webinar={modal.webinar} onClose={onClose} onSuccess={handleSuccess} />
      )
    case 'edit-override':
      return (
        <EditOverrideModal
          webinar={modal.webinar}
          canApprove={canApprove}
          onClose={onClose}
          onSuccess={handleSuccess}
        />
      )
    case 'timeline':
      return <WebinarTimelineModal webinar={modal.webinar} onClose={onClose} />
    case 'content':
      return <ManageContentModal webinar={modal.webinar} onClose={onClose} onSuccess={onRefresh} />
    case 'campaign':
      return (
        <CampaignTrackerDrawer
          campaignId={modal.campaignId}
          webinar={modal.webinar}
          onClose={onClose}
        />
      )
    default:
      return null
  }
}
