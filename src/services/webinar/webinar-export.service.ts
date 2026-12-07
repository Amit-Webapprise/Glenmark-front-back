import * as XLSX from 'xlsx'
import { formatSpeakerNamesList } from '@/services/webinar/webinar-helpers.service'
import type { WebinarManagementItem } from '@/types/webinar'

export type ExportVariant = 'default' | 'support'

export function buildWebinarExportWorkbook(
  items: WebinarManagementItem[],
  variant: ExportVariant,
  origin: string
): { buffer: Uint8Array; fileName: string } {
  const rows =
    variant === 'support'
      ? items.map((row, idx) => {
          const attPct =
            row.registrationsCount > 0
              ? `${((row.attendeesCount / row.registrationsCount) * 100).toFixed(2)}%`
              : '-'
          return {
            'Sr No': idx + 1,
            'Webinar Type': row.webinarTypeName,
            'Division Name': row.divisionName,
            'Brand Name': row.brandNames.join(', ') || '-',
            'Created By': row.creatorName,
            'Approval By': row.approvedByName,
            ID: row.webinar_id,
            'Date / Time': `${row.dateParts.dmyDate} ${row.dateParts.time24}`,
            'Speaker Name': formatSpeakerNamesList(row) || '-',
            Topic: row.topicName,
            Reg: row.registrationsCount || '-',
            Att: row.attendeesCount || '-',
            '% Att': attPct,
            'Webinar Status': row.statusDisplay,
            'Report Link': row.reportUrl
              ? row.reportUrl.startsWith('http')
                ? row.reportUrl
                : `${origin}${row.reportUrl}`
              : '-',
            'Admin Link': row.moderatorLink || `${origin}/ecme/webinars/${row.id}`,
          }
        })
      : items.map((row, idx) => {
          const uids = row.speakers.map((s) => s.uid || '-').join(', ')
          const sbuCodes = row.speakers.map((s) => s.sbu_code || '-').join(', ')
          return {
            'Sr No': idx + 1,
            'Scheduled Date': row.dateParts.dmyDate,
            'Scheduled Time': row.dateParts.timeLabel,
            'Webinar ID': row.webinar_id,
            'Webinar Name': row.topicName,
            Cluster: row.clusterName,
            Division: row.divisionName,
            'Webinar Type': row.webinarTypeName,
            'Meeting Type': row.meetingTypeName,
            'Compliance Code': row.complianceCode,
            Brand: row.brandNames.join(', ') || '-',
            Speciality: row.specialityNames.join(', ') || '-',
            Zone: row.zoneNames,
            Territory: row.territoryNames,
            UID: uids || '-',
            Speakers: formatSpeakerNamesList(row) || '-',
            'SBU Code / Pcode': sbuCodes || '-',
            'Registration Count': row.registrationsCount || '-',
            'Attendees Count': row.attendeesCount || '-',
            'Created By': row.creatorName,
            HQ: row.creatorHq,
            State: row.creatorState,
            'Emp Code': row.creatorEmpCode,
            Status: row.statusDisplay,
            'Created At': `${row.createdDateLabel} ${row.createdTimeLabel}`.trim(),
            Month: row.createdMonthName,
            'Approval Date':
              row.approvalDateLabel !== '-'
                ? `${row.approvalDateLabel} ${row.approvalTimeLabel}`.trim()
                : '-',
          }
        })

  const sheet = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheet, 'Webinars')
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  const fileName =
    variant === 'support'
      ? `webinar_support_report_${Date.now()}.xlsx`
      : `webinar_report_${Date.now()}.xlsx`

  return { buffer: new Uint8Array(buffer), fileName }
}
