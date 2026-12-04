import { NextRequest } from 'next/server'
import { downloadReport, queueReport } from '@/http/controllers/DownloadReportController'

export async function GET(req: NextRequest) {
  return downloadReport(req)
}

export async function POST(req: NextRequest) {
  return queueReport(req)
}
