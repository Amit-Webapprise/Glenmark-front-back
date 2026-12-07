import type { NextRequest } from 'next/server'
import { WebinarManagementController } from '@/http/controllers/WebinarManagementController'

export async function GET(req: NextRequest) {
  return WebinarManagementController.index(req)
}
