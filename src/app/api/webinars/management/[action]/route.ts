import type { NextRequest } from 'next/server'
import { WebinarManagementController } from '@/http/controllers/WebinarManagementController'

interface RouteContext {
  params: Promise<{ action: string }>
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  const { action } = await params
  return WebinarManagementController.handleGetAction(req, action)
}

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { action } = await params
  return WebinarManagementController.handlePostAction(req, action)
}
