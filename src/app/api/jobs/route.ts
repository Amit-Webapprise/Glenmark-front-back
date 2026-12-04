import { NextRequest } from 'next/server'
import { JobsController } from '@/http/controllers/JobsController'

export async function GET() {
  return JobsController.index()
}

export async function POST(req: NextRequest) {
  return JobsController.run(req)
}
