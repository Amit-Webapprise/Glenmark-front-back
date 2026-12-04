import cron, { ScheduledTask } from 'node-cron'
import { JOB_REGISTRY } from '@/console/commands'
import { executeJobWithLock } from '@/console/commands/runner'

const startedTasks: ScheduledTask[] = []

export function startScheduler(options?: { timezone?: string; verbose?: boolean }) {
  if (startedTasks.length > 0) {
    return startedTasks
  }

  const timezone = options?.timezone || 'Asia/Kolkata'
  const verbose = options?.verbose ?? true

  for (const job of JOB_REGISTRY) {
    if (!cron.validate(job.cron)) {
      console.warn(`[Scheduler] Invalid cron expression for ${job.name}: ${job.cron}`)
      continue
    }

    const task = cron.schedule(
      job.cron,
      async () => {
        const res = await executeJobWithLock(job)
        if (verbose && res.status !== 'skipped') {
          console.log(`[Scheduler][${res.ranAt}] ${job.name} (${res.status}, ${res.durationMs}ms): ${res.summary}`)
        }
      },
      { timezone }
    )
    startedTasks.push(task)
  }

  if (verbose) {
    console.log(`[Scheduler] Registered ${startedTasks.length} scheduled jobs (timezone: ${timezone}).`)
  }
  return startedTasks
}

export function stopScheduler() {
  while (startedTasks.length > 0) {
    const t = startedTasks.pop()
    t?.stop()
  }
}
