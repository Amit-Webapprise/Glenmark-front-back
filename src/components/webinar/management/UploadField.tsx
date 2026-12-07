'use client'

interface UploadFieldProps {
  label: string
  name: string
  accept: string
  placeholder: string
  file: File | null
  previewSrc?: string
  required?: boolean
  onChange: (file: File | null) => void
}

export function UploadField({
  label,
  name,
  accept,
  placeholder,
  file,
  previewSrc = '/assets/images/ho/cover_gallery.png',
  required = false,
  onChange,
}: UploadFieldProps) {
  return (
    <div>
      <label className="form-label">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <div className="rs__new_upload_img">
        <div className="left">
          <span>{file ? file.name : placeholder}</span>
          <input
            type="file"
            name={name}
            accept={accept}
            onChange={(e) => onChange(e.target.files?.[0] || null)}
          />
        </div>
        <div className="right">
          <img src={previewSrc} alt="" />
        </div>
      </div>
    </div>
  )
}
