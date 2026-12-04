'use client'

import { useEffect, useRef } from 'react'

export interface TemplateRecord {
  id: number | string
  template_name: string
  template_canvas_data: Record<string, unknown> | null
}

export interface CanvasSpeakerInput {
  name: string
  qualification: string
  speciality: string
  photo: string
}

interface CanvasField {
  key?: string
  fieldType?: string
  width?: number
  height?: number
  fontSize?: number
  fontColor?: string
  fontStyle?: string
  xPosition?: number
  yPosition?: number
  xAlignment?: CanvasTextAlign
  defaultValue?: string
  photo?: { x?: number; y?: number; width?: number; height?: number }
  name?: TextSubConfig
  qualification?: TextSubConfig
  speciality?: TextSubConfig
}

interface TextSubConfig {
  x?: number
  y?: number
  fontSize?: number
  fontColor?: string
  fontStyle?: string
  xAlignment?: CanvasTextAlign
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let current = words[0] || ''
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`
    if (ctx.measureText(test).width < maxWidth) {
      current = test
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  if (current) lines.push(current)
  return lines
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

function getFieldsForTemplate(template: TemplateRecord, speakerCount: number): CanvasField[] {
  const raw = (template.template_canvas_data || {}) as Record<string, unknown>
  const flat: CanvasField[] = []
  if (Array.isArray(raw.fields)) {
    flat.push(...(raw.fields as CanvasField[]))
  }
  for (let i = speakerCount; i > 0; i--) {
    const blockMap = raw[`speakers${i}`]
    if (blockMap && typeof blockMap === 'object' && !Array.isArray(blockMap)) {
      for (const block of Object.values(blockMap as Record<string, CanvasField>)) {
        if (block?.fieldType === 'speaker_block') {
          flat.push(block)
        }
      }
      break
    }
  }
  return flat
}

function drawTextField(
  ctx: CanvasRenderingContext2D,
  field: CanvasField,
  values: Record<string, string>
) {
  const value = (field.key ? values[field.key] : '')?.trim() || field.defaultValue?.trim() || ''
  if (!value) return
  const paragraphs = value.split(/\r?\n/)
  const weight = field.fontStyle?.toLowerCase().includes('bold') ? 'bold' : 'normal'
  const size = field.fontSize || 24
  const family = field.fontStyle?.replace(/bold|regular/gi, '').trim() || 'Arial'
  const maxWidth = field.width || 600
  const lineHeight = Math.round(size * 1.2)

  ctx.font = `${weight} ${size}px ${family}`
  ctx.fillStyle = field.fontColor || '#000000'
  ctx.textAlign = field.xAlignment || 'center'
  ctx.textBaseline = 'middle'

  const baseX = field.xPosition || 0
  let currentY = field.yPosition || 0
  const totalLines = paragraphs.reduce((sum, p) => sum + wrapText(ctx, p, maxWidth).length, 0)
  currentY -= (totalLines * lineHeight) / 2
  currentY += lineHeight / 2

  for (const p of paragraphs) {
    if (!p.trim()) {
      currentY += lineHeight
      continue
    }
    const lines = wrapText(ctx, p, maxWidth)
    for (const line of lines) {
      let x = baseX
      if (ctx.textAlign === 'left') x = baseX - maxWidth / 2
      else if (ctx.textAlign === 'right') x = baseX + maxWidth / 2
      ctx.fillText(line, x, currentY)
      currentY += lineHeight
    }
    currentY += lineHeight * 0.4
  }
}

function drawSubText(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  cfg: TextSubConfig,
  text: string
) {
  if (!text) return
  const weight = cfg.fontStyle?.toLowerCase().includes('bold') ? 'bold' : 'normal'
  const size = cfg.fontSize || 16
  const family = cfg.fontStyle?.replace(/bold|regular/gi, '').trim() || 'Arial'
  ctx.font = `${weight} ${size}px ${family}`
  ctx.fillStyle = cfg.fontColor || '#ffffff'
  ctx.textAlign = cfg.xAlignment || 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text.trim(), baseX + (cfg.x || 0), baseY + (cfg.y || 0))
}

export async function renderLiteTemplateToBlob(
  template: TemplateRecord,
  topic: string,
  dateLabel: string,
  timeLabel: string,
  speakers: CanvasSpeakerInput[],
  includeBackground: boolean
): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 869
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  if (includeBackground) {
    try {
      const bg = await loadImg(`/storage/webinar_template/${template.template_name}`)
      ctx.drawImage(bg, 0, 0, 1440, 869)
    } catch {
      ctx.fillStyle = '#f8f9fa'
      ctx.fillRect(0, 0, 1440, 869)
    }
  }

  const fields = getFieldsForTemplate(template, speakers.length)
  const textValues: Record<string, string> = { topic, date: dateLabel, time: timeLabel }

  for (const field of fields) {
    if (field.fieldType === 'text') {
      drawTextField(ctx, field, textValues)
    } else if (field.fieldType === 'speaker_block' && field.key?.startsWith('speaker')) {
      const idx = Number(field.key.replace('speaker', '')) - 1
      const spk = speakers[idx]
      if (!spk) continue
      const baseX = field.xPosition || 0
      const baseY = field.yPosition || 0

      if (field.photo) {
        const px = baseX + (field.photo.x || 0)
        const py = baseY + (field.photo.y || 0)
        const pw = field.photo.width || 140
        const ph = field.photo.height || 140
        ctx.fillStyle = '#e9ecef'
        ctx.fillRect(px, py, pw, ph)
        if (spk.photo) {
          try {
            const img = await loadImg(spk.photo)
            ctx.drawImage(img, px, py, pw, ph)
          } catch {
            // keep placeholder
          }
        }
      }
      if (field.name) drawSubText(ctx, baseX, baseY, field.name, spk.name)
      if (field.qualification) drawSubText(ctx, baseX, baseY, field.qualification, spk.qualification)
      if (field.speciality) drawSubText(ctx, baseX, baseY, field.speciality, spk.speciality)
    }
  }

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0))
}

export default function LiteTemplateCanvas({
  template,
  topic,
  dateLabel,
  timeLabel,
  speakers,
}: {
  template: TemplateRecord | null
  topic: string
  dateLabel: string
  timeLabel: string
  speakers: CanvasSpeakerInput[]
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !template) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let cancelled = false
    const draw = async () => {
      canvas.width = 1440
      canvas.height = 869
      ctx.clearRect(0, 0, 1440, 869)

      try {
        const bg = await loadImg(`/storage/webinar_template/${template.template_name}`)
        if (cancelled) return
        ctx.drawImage(bg, 0, 0, 1440, 869)
      } catch {
        ctx.fillStyle = '#f0f0f0'
        ctx.fillRect(0, 0, 1440, 869)
      }

      const fields = getFieldsForTemplate(template, speakers.length)
      const textValues: Record<string, string> = { topic, date: dateLabel, time: timeLabel }

      for (const field of fields) {
        if (cancelled) return
        if (field.fieldType === 'text') {
          drawTextField(ctx, field, textValues)
        } else if (field.fieldType === 'speaker_block' && field.key?.startsWith('speaker')) {
          const idx = Number(field.key.replace('speaker', '')) - 1
          const spk = speakers[idx]
          if (!spk) continue
          const baseX = field.xPosition || 0
          const baseY = field.yPosition || 0

          if (field.photo) {
            const px = baseX + (field.photo.x || 0)
            const py = baseY + (field.photo.y || 0)
            const pw = field.photo.width || 140
            const ph = field.photo.height || 140
            ctx.fillStyle = '#e9ecef'
            ctx.fillRect(px, py, pw, ph)
            ctx.strokeStyle = '#ced4da'
            ctx.lineWidth = 2
            ctx.strokeRect(px, py, pw, ph)

            if (spk.photo) {
              try {
                const img = await loadImg(spk.photo)
                if (!cancelled) ctx.drawImage(img, px, py, pw, ph)
              } catch {
                ctx.fillStyle = '#6c757d'
                ctx.font = 'bold 14px Arial'
                ctx.textAlign = 'center'
                ctx.textBaseline = 'middle'
                ctx.fillText('NO PHOTO', px + pw / 2, py + ph / 2)
              }
            } else {
              ctx.fillStyle = '#6c757d'
              ctx.font = 'bold 14px Arial'
              ctx.textAlign = 'center'
              ctx.textBaseline = 'middle'
              ctx.fillText('NO PHOTO', px + pw / 2, py + ph / 2)
            }
          }
          if (field.name) drawSubText(ctx, baseX, baseY, field.name, spk.name)
          if (field.qualification) drawSubText(ctx, baseX, baseY, field.qualification, spk.qualification)
          if (field.speciality) drawSubText(ctx, baseX, baseY, field.speciality, spk.speciality)
        }
      }
    }

    draw()
    return () => {
      cancelled = true
    }
  }, [template, topic, dateLabel, timeLabel, speakers])

  return (
    <div className="rs_poster_view position-relative">
      <canvas
        ref={canvasRef}
        className="w-100 h-auto"
        style={{
          padding: 10,
          borderRadius: 18,
          background: '#ffffff',
          boxShadow: '0 6px 15px rgba(0,0,0,0.08), 0 10px 25px rgba(0,0,0,0.12)',
        }}
      />
    </div>
  )
}
