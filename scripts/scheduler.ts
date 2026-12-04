import { startScheduler } from '@/console/scheduler'

console.log('[Glenmark Live] Starting TypeScript background job scheduler...')
startScheduler({ timezone: 'Asia/Kolkata', verbose: true })

process.on('SIGINT', () => {
  console.log('\n[Glenmark Live] Scheduler shutting down...')
  process.exit(0)
})
