import { NextResponse } from 'next/server'
import { getSessionWithPermissions } from '@/lib/auth'
import { serializeData } from '@/lib/serialize'

export async function GET() {
  const ctx = await getSessionWithPermissions()
  if (!ctx) {
    return NextResponse.json({ status: 0, message: 'Unauthorized' }, { status: 401 })
  }
  return NextResponse.json(serializeData({ status: 1, ...ctx }))
}
