import { NextRequest } from 'next/server'
import { getDashboardData } from '@/http/controllers/DashboardController'

export async function GET(req: NextRequest) {
  return getDashboardData(req)
}
