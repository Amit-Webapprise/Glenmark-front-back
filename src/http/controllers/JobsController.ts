import { NextRequest } from 'next/server'
import { requireApiAuth } from '@/http/middleware/authMiddleware'
import { jsonErr, jsonOk } from '@/config/api-utils'
import { listJobsWithStatus, runJobByName } from '@/console/commands'

export class JobsController {
  static async index() {
    const { error } = await requireApiAuth(['Admin', 'Division'])
    if (error) return error
    return jsonOk({ jobs: listJobsWithStatus() })
  }

  static async run(req: NextRequest) {
    const { error } = await requireApiAuth(['Admin'])
    if (error) return error

    const body = await req.json().catch(() => ({}))
    const jobName = String(body.job || '').trim()
    if (!jobName) return jsonErr('job name is required')

    const result = await runJobByName(jobName)
    return jsonOk({ result, jobs: listJobsWithStatus() })
  }
}
