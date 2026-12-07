'use client'

import React from 'react'

type LoaderSize = 'sm' | 'md' | 'lg'

const SIZE_MAP: Record<LoaderSize, { width: number; height: number }> = {
  sm: { width: 130, height: 36 },
  md: { width: 170, height: 46 },
  lg: { width: 200, height: 54 },
}

export default function GlenmarkLoader({
  size = 'lg',
  label,
  className = '',
}: {
  size?: LoaderSize
  label?: string
  className?: string
}) {
  const { width, height } = SIZE_MAP[size]

  return (
    <div
      className={`d-flex flex-column align-items-center justify-content-center ${className}`.trim()}
      role="status"
      aria-label={label || 'Loading...'}
    >
      <img
        src="/assets/images/Glenmark.gif"
        alt={label || 'Glenmark Loading'}
        style={{
          width,
          height,
          objectFit: 'cover',
          objectPosition: 'center',
          display: 'block',
        }}
      />
      {label ? <div className="mt-2 text-muted small">{label}</div> : null}
    </div>
  )
}
