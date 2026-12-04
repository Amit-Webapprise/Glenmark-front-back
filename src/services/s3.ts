import fs from 'node:fs/promises'
import path from 'node:path'
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let s3ClientInstance: S3Client | null = null

function getS3Config() {
  const bucket = process.env.AWS_BUCKET || ''
  const region = process.env.AWS_DEFAULT_REGION || 'ap-south-1'
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || ''
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || ''
  return {
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    enabled: Boolean(bucket && accessKeyId && secretAccessKey),
  }
}

export function getS3Client(): S3Client | null {
  const cfg = getS3Config()
  if (!cfg.enabled) return null
  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: cfg.region,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    })
  }
  return s3ClientInstance
}

function normalizeLocalPath(key: string): string {
  const clean = key.replace(/^\/+/, '').replace(/\.\./g, '')
  return path.join(process.cwd(), 'public', 'storage', clean)
}

export async function saveLocalStorageFile(key: string, data: Buffer | Uint8Array | string): Promise<string> {
  const fullPath = normalizeLocalPath(key)
  await fs.mkdir(path.dirname(fullPath), { recursive: true })
  await fs.writeFile(fullPath, data)
  return `/storage/${key.replace(/^\/+/, '')}`
}

export async function localFileExists(key: string): Promise<boolean> {
  try {
    const stat = await fs.stat(normalizeLocalPath(key))
    return stat.isFile()
  } catch {
    return false
  }
}

export async function uploadStorageFile(
  key: string,
  body: Buffer | Uint8Array | string,
  contentType = 'application/octet-stream'
): Promise<{ storage: 's3' | 'local'; key: string; url: string }> {
  const cleanKey = key.replace(/^\/+/, '')
  const cfg = getS3Config()
  const client = getS3Client()

  if (client && cfg.enabled) {
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: cfg.bucket,
          Key: cleanKey,
          Body: typeof body === 'string' ? Buffer.from(body) : body,
          ContentType: contentType,
        })
      )
      const signed = await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: cfg.bucket, Key: cleanKey }),
        { expiresIn: 3600 }
      )
      return { storage: 's3', key: cleanKey, url: signed }
    } catch (err) {
      console.warn('S3 upload failed, falling back to local storage:', err)
    }
  }

  const localUrl = await saveLocalStorageFile(cleanKey, body)
  return { storage: 'local', key: cleanKey, url: localUrl }
}

export async function s3KeyExists(key: string): Promise<boolean> {
  const cfg = getS3Config()
  const client = getS3Client()
  if (!client || !cfg.enabled) return false
  try {
    await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key.replace(/^\/+/, '') }))
    return true
  } catch {
    return false
  }
}

export async function resolveStorageDownloadUrl(
  fileNameOrKey: string,
  candidatePrefixes = ['download_report/', 'export-report/', ''],
  expiresInSeconds = 3600
): Promise<{ found: boolean; storage?: 's3' | 'local'; url?: string; key?: string }> {
  const clean = fileNameOrKey.replace(/^\/+/, '')
  const cfg = getS3Config()
  const client = getS3Client()

  if (client && cfg.enabled) {
    for (const prefix of candidatePrefixes) {
      const candidateKey = `${prefix}${clean}`
      if (await s3KeyExists(candidateKey)) {
        const baseName = path.basename(clean)
        const url = await getSignedUrl(
          client,
          new GetObjectCommand({
            Bucket: cfg.bucket,
            Key: candidateKey,
            ResponseContentDisposition: `attachment; filename="${baseName}"`,
          }),
          { expiresIn: expiresInSeconds }
        )
        return { found: true, storage: 's3', url, key: candidateKey }
      }
    }
  }

  for (const prefix of ['export-report/', 'download_report/', 'qr_codes/', '']) {
    const candidateKey = `${prefix}${clean}`
    if (await localFileExists(candidateKey)) {
      return {
        found: true,
        storage: 'local',
        url: `/storage/${candidateKey}`,
        key: candidateKey,
      }
    }
  }

  return { found: false }
}
