'use client'

import { Toaster } from 'react-hot-toast'

export default function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      reverseOrder={false}
      containerStyle={{ zIndex: 99999 }}
      toastOptions={{
        duration: 3500,
        style: {
          background: '#1c252e',
          color: '#ffffff',
          border: '1px solid #ed1c24',
          borderLeft: '4px solid #ed1c24',
          fontSize: '13px',
          fontWeight: 500,
          borderRadius: '6px',
          padding: '10px 14px',
          boxShadow: '0 8px 24px rgba(237, 28, 36, 0.18)',
        },
        success: {
          style: {
            background: '#ffffff',
            color: '#1c252e',
            border: '1px solid #f7c6c8',
            borderLeft: '4px solid #ed1c24',
          },
          iconTheme: {
            primary: '#ed1c24',
            secondary: '#ffffff',
          },
        },
        error: {
          style: {
            background: '#ed1c24',
            color: '#ffffff',
            border: '1px solid #c8141b',
            borderLeft: '4px solid #1c252e',
          },
          iconTheme: {
            primary: '#ffffff',
            secondary: '#ed1c24',
          },
        },
      }}
    />
  )
}
