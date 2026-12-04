import { NextRequest } from 'next/server'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk } from '@/lib/api-utils'
import { JOB_REGISTRY, runJobByName } from '@/lib/jobs'

function isCronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const header = req.headers.get('x-cron-secret') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  return Boolean(header && header === secret)
}

export async function POST(req: NextRequest) {
  let authorized = isCronAuthorized(req)
  if (!authorized) {
    const { error } = await requireApiAuth(['Admin'])
    if (error) return error
    authorized = true
  }

  const body = await req.json().catch(() => ({}))
  const jobName = body.job ? String(body.job) : null
  const category = body.category ? String(body.category) : null

  if (jobName) {
    const result = await runJobByName(jobName)
    return jsonOk({ result })
  }

  const targets = category
    ? JOB_REGISTRY.filter((j) => j.category === category)
    : JOB_REGISTRY.filter((j) => j.cron === '* * * * *')

  if (targets.length === 0) {
    return jsonErr('No matching jobs to run', 404)
  }

  const results = []
  for (const job of targets) {
    results.push(await runJobByName(job.name))
  }

  return jsonOk({ ran: results.length, results })
}
