import QRCode from 'qrcode'
import { uploadStorageFile } from '@/services/s3'

export async function generateQrCodePng(url: string, fileName: string) {
  const buffer = await QRCode.toBuffer(url, {
    type: 'png',
    width: 300,
    errorCorrectionLevel: 'H',
    margin: 2,
  })
  const stored = await uploadStorageFile(`qr_codes/${fileName}`, buffer, 'image/png')
  return { buffer, ...stored }
}
