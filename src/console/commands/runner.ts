export interface JobRunResult {
  job: string
  status: 'success' | 'skipped' | 'failed'
  durationMs: number
  summary: string
  details?: unknown
  error?: string
  ranAt: string
}

export interface JobDefinition {
  name: string
  cron: string
  category: 'Email' | 'WhatsApp' | 'Meta / Social' | 'Marketing' | 'Reports & QR' | 'System & Sync'
  description: string
  run: () => Promise<{ summary: string; details?: unknown }>
}

const activeLocks = new Set<string>()
const lastResults = new Map<string, JobRunResult>()

export async function executeJobWithLock(def: JobDefinition): Promise<JobRunResult> {
  const started = Date.now()
  if (activeLocks.has(def.name)) {
    const skipped: JobRunResult = {
      job: def.name,
      status: 'skipped',
      durationMs: 0,
      summary: 'Skipped (previous execution still running — withoutOverlapping)',
      ranAt: new Date().toISOString(),
    }
    return skipped
  }

  activeLocks.add(def.name)
  try {
    const out = await def.run()
    const result: JobRunResult = {
      job: def.name,
      status: 'success',
      durationMs: Date.now() - started,
      summary: out.summary,
      details: out.details,
      ranAt: new Date().toISOString(),
    }
    lastResults.set(def.name, result)
    return result
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const result: JobRunResult = {
      job: def.name,
      status: 'failed',
      durationMs: Date.now() - started,
      summary: `Failed: ${msg}`,
      error: msg,
      ranAt: new Date().toISOString(),
    }
    lastResults.set(def.name, result)
    return result
  } finally {
    activeLocks.delete(def.name)
  }
}

export function getLastJobResults(): Record<string, JobRunResult> {
  return Object.fromEntries(lastResults.entries())
}
