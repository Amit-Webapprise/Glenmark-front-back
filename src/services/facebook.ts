import prisma from '@/models/prisma'

export interface FacebookConfig {
  graphApiUrl: string
  baseUrl: string
  igBaseUrl: string
  appId: string
  appSecret: string
  defaultPageToken: string
  apiVersion: string
}

export async function loadFacebookConfig(): Promise<FacebookConfig> {
  const [urls, settings] = await Promise.all([
    prisma.portal_url_masters.findMany({
      where: { key: { in: ['facebook_graph_api', 'facebook_base_url', 'instagram_base_url'] } },
    }),
    prisma.facebook_account_setting_tbl.findMany({
      where: {
        key: {
          in: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET', 'FACEBOOK_PAGE_ACCESS_TOKEN', 'FACEBOOK_API_VERSION'],
        },
      },
    }),
  ])

  const urlMap = new Map(urls.map((u) => [u.key, u.url]))
  const setMap = new Map(settings.map((s) => [s.key, s.value || '']))
  const apiVersion = setMap.get('FACEBOOK_API_VERSION') || process.env.FACEBOOK_API_VERSION || 'v25.0'

  return {
    graphApiUrl: (urlMap.get('facebook_graph_api') || `https://graph.facebook.com/${apiVersion}`).replace(/\/+$/, ''),
    baseUrl: (urlMap.get('facebook_base_url') || 'https://www.facebook.com').replace(/\/+$/, ''),
    igBaseUrl: (urlMap.get('instagram_base_url') || 'https://www.instagram.com').replace(/\/+$/, ''),
    appId: setMap.get('FACEBOOK_APP_ID') || process.env.FACEBOOK_APP_ID || '',
    appSecret: setMap.get('FACEBOOK_APP_SECRET') || process.env.FACEBOOK_APP_SECRET || '',
    defaultPageToken: setMap.get('FACEBOOK_PAGE_ACCESS_TOKEN') || process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '',
    apiVersion,
  }
}

export async function getPageCredentials(pageMasterId: number, platform: 'fb' | 'ig' = 'fb') {
  const page = await prisma.page_master.findFirst({
    where: { id: pageMasterId, deleted_at: null },
  })
  if (!page || !page.facebook_page_id) {
    return { success: false as const, error: 'Page not found or missing facebook_page_id.' }
  }

  const activeAccountTokens = await prisma.facebook_account_token_master.findMany({
    where: { deleted_at: null, post_status: 1 },
    select: { id: true },
  })
  const accountTokenIds = activeAccountTokens.map((a) => a.id)

  const now = new Date()
  const rateCol = platform === 'ig' ? 'ig_rate_limited_until' : 'fb_rate_limited_until'

  const pageToken = await prisma.facebook_account_page_token_master.findFirst({
    where: {
      page_id: page.facebook_page_id,
      status: 1,
      deleted_at: null,
      ...(accountTokenIds.length > 0 ? { facebook_account_token_id: { in: accountTokenIds } } : {}),
      OR: [{ [rateCol]: null }, { [rateCol]: { lte: now } }],
    },
    orderBy: { last_used_at: 'asc' },
  })

  if (!pageToken) {
    return {
      success: false as const,
      error: 'No active non-rate-limited token found in facebook_account_page_token_master.',
    }
  }

  await prisma.facebook_account_page_token_master.update({
    where: { id: pageToken.id },
    data: { last_used_at: now, updated_at: now },
  })

  return {
    success: true as const,
    data: {
      fbPageId: page.facebook_page_id,
      igBusinessId: page.instagram_business_id,
      accessToken: pageToken.page_token,
      caption: page.caption,
      pageModel: page,
      tokenModel: pageToken,
    },
  }
}

export async function logMediaCall(params: {
  userId?: number
  fbRequestId?: string
  endpoint: string
  apiUrl: string
  payload?: Record<string, unknown>
}) {
  await prisma.media_call_logs
    .create({
      data: {
        user_id: params.userId ?? null,
        fb_request_id: params.fbRequestId ?? null,
        endpoint: params.endpoint,
        api_url: params.apiUrl,
        params: (params.payload || {}) as object,
        hit_at: new Date(),
        created_at: new Date(),
      },
    })
    .catch(() => {})
}

export async function logAutoPost(fbVideoRequestId: number, status: string, message: string) {
  await prisma.auto_post_logs
    .create({
      data: {
        fb_video_request_id: fbVideoRequestId,
        status,
        message,
        created_at: new Date(),
      },
    })
    .catch(() => {})
}

export async function postVideoToFacebook(params: {
  pageMasterId: number
  videoUrl: string
  description: string
  title?: string
  videoRequestId?: number
  fbRequestCode?: string
}): Promise<{ success: boolean; postId?: string; permalinkUrl?: string; error?: string }> {
  const cfg = await loadFacebookConfig()
  const creds = await getPageCredentials(params.pageMasterId, 'fb')
  if (!creds.success) return { success: false, error: creds.error }

  const endpoint = `${cfg.graphApiUrl}/${creds.data.fbPageId}/videos`
  await logMediaCall({
    fbRequestId: params.fbRequestCode,
    endpoint: 'facebook_post_video',
    apiUrl: endpoint,
    payload: { title: params.title, videoUrl: params.videoUrl },
  })

  try {
    const form = new URLSearchParams()
    form.set('file_url', params.videoUrl)
    form.set('description', params.description)
    if (params.title) form.set('title', params.title)
    form.set('access_token', creds.data.accessToken)

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(120000),
    })

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok || json.error) {
      const errObj = (json.error || {}) as Record<string, unknown>
      const errMsg = String(errObj.message || `Facebook Graph HTTP ${res.status}`)
      if (params.videoRequestId) await logAutoPost(params.videoRequestId, 'failed', errMsg)
      return { success: false, error: errMsg }
    }

    const postId = String(json.id || '')
    const permalinkUrl = postId ? `${cfg.baseUrl}/${creds.data.fbPageId}/videos/${postId}` : undefined
    if (params.videoRequestId) {
      await logAutoPost(params.videoRequestId, 'success', `Posted to Facebook: ${postId}`)
    }
    return { success: true, postId, permalinkUrl }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Facebook upload failed'
    if (params.videoRequestId) await logAutoPost(params.videoRequestId, 'failed', msg)
    return { success: false, error: msg }
  }
}

export async function postReelToInstagram(params: {
  pageMasterId: number
  videoUrl: string
  caption: string
  coverUrl?: string
  videoRequestId?: number
  fbRequestCode?: string
}): Promise<{ success: boolean; mediaId?: string; permalink?: string; error?: string }> {
  const cfg = await loadFacebookConfig()
  const creds = await getPageCredentials(params.pageMasterId, 'ig')
  if (!creds.success) return { success: false, error: creds.error }
  if (!creds.data.igBusinessId) {
    return { success: false, error: 'Page is missing instagram_business_id.' }
  }

  const igId = creds.data.igBusinessId
  const token = creds.data.accessToken

  try {
    const createEndpoint = `${cfg.graphApiUrl}/${igId}/media`
    const createForm = new URLSearchParams()
    createForm.set('media_type', 'REELS')
    createForm.set('video_url', params.videoUrl)
    createForm.set('caption', params.caption)
    if (params.coverUrl) createForm.set('cover_url', params.coverUrl)
    createForm.set('access_token', token)

    const createRes = await fetch(createEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: createForm.toString(),
      signal: AbortSignal.timeout(60000),
    })
    const createJson = (await createRes.json().catch(() => ({}))) as Record<string, unknown>
    const creationId = String(createJson.id || '')
    if (!createRes.ok || !creationId) {
      const errMsg = String((createJson.error as Record<string, unknown>)?.message || 'IG container creation failed')
      return { success: false, error: errMsg }
    }

    // Publish container
    const publishEndpoint = `${cfg.graphApiUrl}/${igId}/media_publish`
    const pubForm = new URLSearchParams()
    pubForm.set('creation_id', creationId)
    pubForm.set('access_token', token)

    const pubRes = await fetch(publishEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: pubForm.toString(),
      signal: AbortSignal.timeout(60000),
    })
    const pubJson = (await pubRes.json().catch(() => ({}))) as Record<string, unknown>
    if (!pubRes.ok || !pubJson.id) {
      const errMsg = String((pubJson.error as Record<string, unknown>)?.message || 'IG media publish failed')
      return { success: false, error: errMsg }
    }

    const mediaId = String(pubJson.id)
    if (params.videoRequestId) {
      await logAutoPost(params.videoRequestId, 'ig_success', `Published Instagram Reel: ${mediaId}`)
    }
    return { success: true, mediaId }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Instagram upload failed' }
  }
}

export async function fetchFacebookVideoViews(fbPostOrVideoId: string, accessToken?: string): Promise<number | null> {
  const cfg = await loadFacebookConfig()
  const token = accessToken || cfg.defaultPageToken
  if (!token || !fbPostOrVideoId) return null

  try {
    const url = `${cfg.graphApiUrl}/${fbPostOrVideoId}?fields=views,video_insights.metric(total_video_views)&access_token=${encodeURIComponent(token)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (typeof json.views === 'number') return json.views
    const insights = json.video_insights as { data?: Array<{ values?: Array<{ value?: number }> }> } | undefined
    const v = insights?.data?.[0]?.values?.[0]?.value
    return typeof v === 'number' ? v : null
  } catch {
    return null
  }
}

export async function refreshFacebookTokens(): Promise<{ refreshed: number; errors: string[] }> {
  const cfg = await loadFacebookConfig()
  const tokens = await prisma.fb_tokens.findMany()
  let refreshed = 0
  const errors: string[] = []

  for (const t of tokens) {
    if (!cfg.appId || !cfg.appSecret) {
      errors.push('FACEBOOK_APP_ID / FACEBOOK_APP_SECRET missing')
      break
    }
    try {
      const url = new URL(`https://graph.facebook.com/v19.0/oauth/access_token`)
      url.searchParams.set('grant_type', 'fb_exchange_token')
      url.searchParams.set('client_id', cfg.appId)
      url.searchParams.set('client_secret', cfg.appSecret)
      url.searchParams.set('fb_exchange_token', t.access_token)

      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20000) })
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (res.ok && json.access_token) {
        const expiresIn = Number(json.expires_in || 5184000)
        await prisma.fb_tokens.update({
          where: { id: t.id },
          data: {
            access_token: String(json.access_token),
            expires_at: new Date(Date.now() + expiresIn * 1000),
            updated_at: new Date(),
          },
        })
        refreshed++
      } else {
        errors.push(`Token #${t.id}: ${String((json.error as Record<string, unknown>)?.message || 'refresh failed')}`)
      }
    } catch (err) {
      errors.push(`Token #${t.id}: ${err instanceof Error ? err.message : 'unknown error'}`)
    }
  }

  return { refreshed, errors }
}
